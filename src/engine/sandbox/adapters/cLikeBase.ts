import { SandboxError } from '../errors';
import { sanitizeStrictIdentifiers } from '../jsSyntax';
import {
  countDelimitersOutsideStrings,
  replaceMathBuiltins,
  splitTopLevelCommaList,
  stripCBlockCommentsLineAligned,
  stripLineComment,
  validateDelimitersAndQuotes,
} from '../utils/lexerUtils';

export { validateDelimitersAndQuotes };

/**
 * Balanced angle-bracket pattern supporting up to 3 levels of nested generics
 * (e.g. `vector<vector<string> >`, `unordered_map<string, vector<pair<int, int>>>`).
 */
export const NESTED_ANGLES = '<(?:[^<>]|<(?:[^<>]|<[^<>]*>)*>)*>';

const PRIMITIVE_TYPES =
  'size_t|ssize_t|int64_t|uint64_t|int32_t|uint32_t|unsigned\\s+long(?:\\s+long)?|unsigned\\s+int|unsigned|long(?:\\s+long)?|int|short|char|byte|double|float|bool|boolean|void|string|String|StringBuilder|auto|TreeNode|ListNode|TrieNode|AVLNode|Node|Point';

const GENERIC_TYPES = `(?:vector|List|ArrayList|LinkedList|unordered_map|unordered_set|map|set|stack|queue|deque|priority_queue|pair|Map|HashMap|TreeMap|LinkedHashMap|Set|HashSet|TreeSet|Stack|Queue|Deque|ArrayDeque|PriorityQueue)\\s*${NESTED_ANGLES}`;

export const C_LIKE_TYPE = `(?:${PRIMITIVE_TYPES}|${GENERIC_TYPES})(?:\\s*(?:\\[\\]|[*&]))*`;

const PASS_BY_VAL_CONTAINER_RE =
  /^(?:const\s+)?(?:vector|unordered_map|unordered_set|map|set|stack|queue|deque|List|ArrayList|Map|HashMap|Set|HashSet)\s*</;

const FLOAT_TYPE_RE = /^\s*(?:const\s+|static\s+)?(?:double|float)(?:\s*[&*])?\s*$/;
const STRING_TYPE_RE = /^\s*(?:const\s+|static\s+)?(?:string|String)(?:\s*[&*])?\s*$/;

const CLIKE_STRICT_WORDS = new Set(['package', 'interface', 'implements', 'yield']);

function buildTypePattern(extraClassNames: Set<string>): string {
  if (extraClassNames.size === 0) return C_LIKE_TYPE;
  const escaped = Array.from(extraClassNames)
    .map((c) => c.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
    .join('|');
  return `(?:${PRIMITIVE_TYPES}|${GENERIC_TYPES}|${escaped})(?:\\s*(?:\\[\\]|[*&]))*`;
}

/**
 * Transforms string-outside code fragments safely using a string/char scanner
 * so literals like `"a / b"` or `"100L"` are never corrupted.
 */
export function mapOutsideStrings(
  line: string,
  fn: (segment: string) => string
): string {
  let out = '';
  let buf = '';
  let i = 0;

  while (i < line.length) {
    const ch = line[i];
    if (ch === '"' || ch === "'" || ch === '`') {
      if (buf) {
        out += fn(buf);
        buf = '';
      }
      const q = ch;
      let lit = q;
      i++;
      while (i < line.length) {
        const c = line[i];
        lit += c;
        if (c === '\\' && i + 1 < line.length) {
          lit += line[i + 1];
          i += 2;
          continue;
        }
        i++;
        if (c === q) break;
      }
      out += lit;
      continue;
    }
    buf += ch;
    i++;
  }
  if (buf) out += fn(buf);
  return out;
}

/**
 * Rewrites balanced `(!)?receiver.methodName(arg1, arg2, ...)` calls anywhere on a line,
 * safely respecting strings and nested parentheses inside both receiver and arguments.
 */
export function rewriteBalancedMethodCalls(
  line: string,
  methodName: string,
  replacer: (receiver: string, args: string[], negated: boolean) => string | null
): string {
  const token = `.${methodName}(`;
  let current = line;
  let searchFrom = 0;

  while (searchFrom < current.length) {
    // Locate next `.methodName(` outside string literals
    let dotIdx = -1;
    let inStr: string | null = null;
    for (let i = 0; i < current.length; i++) {
      const ch = current[i];
      if (inStr) {
        if (ch === '\\') {
          i++;
          continue;
        }
        if (ch === inStr) inStr = null;
        continue;
      }
      if (ch === '"' || ch === "'" || ch === '`') {
        inStr = ch;
        continue;
      }
      if (i >= searchFrom && current.startsWith(token, i)) {
        dotIdx = i;
        break;
      }
    }

    if (dotIdx === -1) break;

    // Scan balanced receiver expression backwards from dotIdx
    let rStart = dotIdx - 1;
    let rParen = 0;
    let rBrk = 0;
    while (rStart >= 0) {
      const c = current[rStart];
      if (c === ')') rParen++;
      else if (c === '(') {
        if (rParen === 0) break;
        rParen--;
      } else if (c === ']') rBrk++;
      else if (c === '[') {
        if (rBrk === 0) break;
        rBrk--;
      } else if (rParen === 0 && rBrk === 0 && !/[A-Za-z0-9_.]/.test(c)) {
        break;
      }
      rStart--;
    }
    rStart++;
    const receiver = current.slice(rStart, dotIdx).trim();

    let replaceStart = rStart;
    let negated = false;
    let pre = rStart - 1;
    while (pre >= 0 && /\s/.test(current[pre])) pre--;
    if (pre >= 0 && current[pre] === '!' && current[pre - 1] !== '!' && current[pre - 1] !== '=') {
      negated = true;
      replaceStart = pre;
    }

    // Scan balanced argument list forward from `(`
    const argsOpen = dotIdx + token.length;
    let cursor = argsOpen;
    let depth = 1;
    let argStr: string | null = null;
    while (cursor < current.length && depth > 0) {
      const c = current[cursor];
      if (argStr) {
        if (c === '\\') {
          cursor += 2;
          continue;
        }
        if (c === argStr) argStr = null;
        cursor++;
        continue;
      }
      if (c === '"' || c === "'" || c === '`') {
        argStr = c;
        cursor++;
        continue;
      }
      if (c === '(') depth++;
      else if (c === ')') depth--;
      cursor++;
    }

    if (depth !== 0 || !receiver) {
      searchFrom = dotIdx + 1;
      continue;
    }

    const argsRaw = current.slice(argsOpen, cursor - 1);
    const args = splitTopLevelCommaList(argsRaw).map((a) =>
      rewriteBalancedMethodCalls(a, methodName, replacer)
    );
    const cleanReceiver = rewriteBalancedMethodCalls(receiver, methodName, replacer);
    const rep = replacer(cleanReceiver, args, negated);
    if (rep === null) {
      searchFrom = dotIdx + 1;
      continue;
    }

    current = current.slice(0, replaceStart) + rep + current.slice(cursor);
    searchFrom = replaceStart + rep.length;
  }

  return current;
}

/**
 * Converts nested C++/Java 2D brace initializers (`{{1, 2}, {3, 4}}`) outside strings into `[[1, 2], [3, 4]]`.
 */
export function convertBraceInitArrays(line: string): string {
  return line.replace(/(\{\s*\{[^{};]+\}(?:\s*,\s*\{[^{};]+\})*\s*\})/g, (m) =>
    m.replace(/\{/g, '[').replace(/\}/g, ']')
  );
}

/**
 * Rewrites C++/Java char arithmetic (`s[i] - 'a'`, `'a' + offset`, `s.charAt(i) - '0'`)
 * without altering char equality comparisons (`s[i] == 'a'`).
 */
export function rewriteCharArithmetic(line: string): string {
  let out = line;
  // `<lhs> - 'a'`
  out = out.replace(
    /([A-Za-z_]\w*(?:\[[^\]]+\]|\.[A-Za-z_]\w*\([^)]*\))?|\([^)]+\)|'(?:\\.|[^'])')\s*([+-])\s*'(?:(\\.)|([^']))'/g,
    (_m, lhs, op, esc: string, ch: string) => {
      const lit = esc ? `'${esc}'` : `'${ch}'`;
      return op === '-'
        ? `(__cl.code(${lhs}) - ${lit}.charCodeAt(0))`
        : `(__cl.code(${lhs}) + ${lit}.charCodeAt(0))`;
    }
  );
  // `'z' - <rhs>`
  out = out.replace(
    /'(?:(\\.)|([^']))'\s*([+-])\s*([A-Za-z_]\w*(?:\[[^\]]+\]|\.[A-Za-z_]\w*\([^)]*\))?|\([^)]+\))/g,
    (_m, esc: string, ch: string, op, rhs) => {
      const lit = esc ? `'${esc}'` : `'${ch}'`;
      return op === '-'
        ? `(${lit}.charCodeAt(0) - __cl.code(${rhs}))`
        : `(${lit}.charCodeAt(0) + __cl.code(${rhs}))`;
    }
  );
  return out;
}

/**
 * Finds integer `/` division operators outside strings and rewrites them to `__cl.div(a, b)`
 * when neither direct operand is a float literal (`2.0`) or declared float/double variable.
 */
export function rewriteIntegerDivision(
  line: string,
  floatVars: Set<string>
): string {
  let current = line;
  let searchFrom = 0;

  while (searchFrom < current.length) {
    let slashIdx = -1;
    let inStr: string | null = null;
    for (let i = searchFrom; i < current.length; i++) {
      const ch = current[i];
      if (inStr) {
        if (ch === '\\') {
          i++;
          continue;
        }
        if (ch === inStr) inStr = null;
        continue;
      }
      if (ch === '"' || ch === "'" || ch === '`') {
        inStr = ch;
        continue;
      }
      if (ch === '/' && current[i + 1] === '/') {
        return current;
      }
      if (
        ch === '/' &&
        current[i + 1] !== '/' &&
        current[i + 1] !== '*' &&
        current[i + 1] !== '=' &&
        current[i - 1] !== '*' &&
        current[i - 1] !== '/'
      ) {
        slashIdx = i;
        break;
      }
    }

    if (slashIdx === -1) break;

    // Scan left multiplicative operand
    let lEnd = slashIdx - 1;
    while (lEnd >= 0 && /\s/.test(current[lEnd])) lEnd--;
    let lStart = lEnd;
    if (lEnd >= 0) {
      let p = 0;
      let b = 0;
      while (lStart >= 0) {
        const c = current[lStart];
        if (c === ')') p++;
        else if (c === '(') {
          if (p === 0) break;
          p--;
        } else if (c === ']') b++;
        else if (c === '[') {
          if (b === 0) break;
          b--;
        } else if (p === 0 && b === 0 && !/[A-Za-z0-9_.]/.test(c)) {
          break;
        }
        lStart--;
      }
      lStart++;
    }

    // Scan right multiplicative operand
    let rStart = slashIdx + 1;
    while (rStart < current.length && /\s/.test(current[rStart])) rStart++;
    let rEnd = rStart;
    if (rStart < current.length) {
      if (current[rStart] === '-' || current[rStart] === '+') rEnd++;
      let p = 0;
      let b = 0;
      while (rEnd < current.length) {
        const c = current[rEnd];
        if (c === '(') p++;
        else if (c === ')') {
          if (p === 0) break;
          p--;
        } else if (c === '[') b++;
        else if (c === ']') {
          if (b === 0) break;
          b--;
        } else if (p === 0 && b === 0 && !/[A-Za-z0-9_.]/.test(c)) {
          break;
        }
        rEnd++;
      }
    }

    const lhs = current.slice(lStart, lEnd + 1).trim();
    const rhs = current.slice(rStart, rEnd).trim();
    if (!lhs || !rhs) {
      searchFrom = slashIdx + 1;
      continue;
    }

    const lhsIsFloat =
      /\d+\.\d/.test(lhs) ||
      floatVars.has(lhs) ||
      lhs.startsWith('Math.') ||
      lhs.includes('(double)') ||
      lhs.includes('(float)');
    const rhsIsFloat =
      /\d+\.\d/.test(rhs) ||
      floatVars.has(rhs) ||
      rhs.startsWith('Math.') ||
      rhs.includes('(double)') ||
      rhs.includes('(float)');

    if (lhsIsFloat || rhsIsFloat) {
      searchFrom = slashIdx + 1;
      continue;
    }

    const replacement = `__cl.div(${lhs}, ${rhs})`;
    current =
      current.slice(0, lStart) + replacement + current.slice(rEnd);
    searchFrom = lStart + replacement.length;
  }

  return current;
}

/**
 * Folds multi-line parenthesized signatures/headers and Allman `{` opening braces
 * onto the first line while leaving empty placeholders so line numbers stay 1:1.
 */
function foldMultilineHeaders(lines: string[]): string[] {
  const out = [...lines];
  let i = 0;

  while (i < out.length) {
    const first = stripLineComment(out[i], '//');
    const trimmed = first.trim();
    if (!trimmed || trimmed.startsWith('#')) {
      i++;
      continue;
    }

    let paren = countDelimitersOutsideStrings(first).paren;
    let combined = first;
    let j = i;

    while (paren > 0 && j + 1 < out.length) {
      j++;
      const nextRaw = stripLineComment(out[j], '//');
      const nextTrim = nextRaw.trim();
      combined += nextTrim ? ' ' + nextTrim : '';
      paren += countDelimitersOutsideStrings(nextRaw).paren;
      out[j] = '';
    }

    const combTrim = combined.trim();
    if (
      j + 1 < out.length &&
      !combTrim.endsWith(';') &&
      !combTrim.endsWith('{') &&
      (combTrim.endsWith(')') ||
        /^(?:public\s+|private\s+|final\s+)?(?:class|struct)\s+[A-Za-z_]\w*/.test(combTrim) ||
        /^do$/.test(combTrim) ||
        /^else$/.test(combTrim))
    ) {
      const nextTrim = stripLineComment(out[j + 1], '//').trim();
      if (nextTrim === '{') {
        combined = `${combined.trimEnd()} {`;
        out[j + 1] = '';
        j++;
      }
    }

    if (j > i) {
      out[i] = combined;
      i = j + 1;
    } else {
      i++;
    }
  }

  return out;
}

export interface CLikeOptions {
  stripStdPrefix?: boolean;
  unwrapOuterClass?: boolean;
  cloneValueParams?: boolean;
  extraTransform?: (
    line: string,
    ctx: { stringVars: Set<string>; floatVars: Set<string>; customClasses: Set<string> }
  ) => string;
}

interface CLikePass1Info {
  classesToUnwrap: Set<string>;
  typeAliases: Map<string, string>;
  templateTypeParams: Set<string>;
}

function expandTypeAliases(line: string, aliases: Map<string, string>): string {
  if (aliases.size === 0) return line;
  return mapOutsideStrings(line, (seg) => {
    let out = seg;
    for (const [alias, target] of aliases) {
      const re = new RegExp(`\\b${alias.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'g');
      out = out.replace(re, target);
    }
    return out;
  });
}

function analyzeCLikePass1(lines: string[], opts: CLikeOptions): CLikePass1Info {
  const classesToUnwrap = new Set<string>(opts.unwrapOuterClass ? ['Solution', 'Main'] : []);
  const typeAliases = new Map<string, string>();
  const templateTypeParams = new Set<string>();
  const classStack: Array<{ name: string; depth: number }> = [];
  let braceDepth = 0;

  for (let idx = 0; idx < lines.length; idx++) {
    const lineNo = idx + 1;
    const stripped = stripLineComment(lines[idx], '//');
    const trimmed = stripped.trim();
    if (!trimmed) continue;

    // Early line-numbered unsupported construct checks
    if (/^#define\s+[A-Za-z_]\w*\(/.test(trimmed)) {
      throw new SandboxError(
        `Function-like macro '${trimmed.split(')')[0]})' is not supported; write a regular helper function instead.`,
        'transpile',
        lineNo
      );
    }

    const codeOnly = mapOutsideStrings(trimmed, (s) => s);
    if (/(?:\bstd::)?\bcin\s*>>/.test(trimmed)) {
      // Only trigger outside strings
      let foundOutside = false;
      mapOutsideStrings(trimmed, (seg) => {
        if (/\b(?:std::)?cin\s*>>/.test(seg)) foundOutside = true;
        return seg;
      });
      if (foundOutside) {
        throw new SandboxError(
          "Interactive 'cin >>' input is not supported in browser sandbox; pass inputs via Custom Input (JSON) using global 'input'.",
          'transpile',
          lineNo
        );
      }
    }

    let scannerFound = false;
    mapOutsideStrings(codeOnly, (seg) => {
      if (/\bnew\s+Scanner\s*\(/.test(seg)) scannerFound = true;
      return seg;
    });
    if (scannerFound) {
      throw new SandboxError(
        "Java 'Scanner' interactive input is not supported in browser sandbox; pass inputs via Custom Input (JSON) using global 'input'.",
        'transpile',
        lineNo
      );
    }

    // Collect template type parameter names (`template<typename T, class U>`)
    const tplMatch = trimmed.match(/\btemplate\s*<([^>]+)>/);
    if (tplMatch) {
      for (const m of tplMatch[1].matchAll(/\b(?:typename|class)\s+([A-Za-z_]\w*)/g)) {
        templateTypeParams.add(m[1]);
      }
    }

    // Collect `using Alias = Type;` and simple `typedef Existing Alias;`
    const usingMatch = trimmed.match(/^using\s+([A-Za-z_]\w*)\s*=\s*(.+?)\s*;$/);
    if (usingMatch && usingMatch[1] !== 'namespace') {
      typeAliases.set(usingMatch[1], expandTypeAliases(usingMatch[2].trim(), typeAliases));
    }
    const typedefMatch = trimmed.match(/^typedef\s+(.+?)\s+([A-Za-z_]\w*)\s*;$/);
    if (typedefMatch) {
      typeAliases.set(typedefMatch[2], expandTypeAliases(typedefMatch[1].trim(), typeAliases));
    }

    const classStartMatch = trimmed.match(
      /^(?:(?:public|private|final)\s+)*(?:class|struct)\s+([A-Za-z_]\w*)(?:\s*:\s*[^{]+)?\s*\{/
    );
    if (classStartMatch) {
      braceDepth += 1;
      classStack.push({ name: classStartMatch[1], depth: braceDepth });
      continue;
    }

    const active = classStack[classStack.length - 1];
    if (active && /^\};?$/.test(trimmed) && braceDepth === active.depth) {
      braceDepth -= 1;
      classStack.pop();
      continue;
    }

    if (
      opts.unwrapOuterClass &&
      active &&
      /^(?:public\s+static\s+void|int|void)\s+main\s*\([^)]*\)\s*\{/.test(trimmed)
    ) {
      classesToUnwrap.add(active.name);
    }

    braceDepth += countDelimitersOutsideStrings(trimmed).brace;
  }

  return { classesToUnwrap, typeAliases, templateTypeParams };
}

export function transpileCLikeSource(source: string, opts: CLikeOptions): string {
  const rawLines = stripCBlockCommentsLineAligned(source).split(/\r?\n/);
  const lines = foldMultilineHeaders(rawLines);
  const { classesToUnwrap, typeAliases, templateTypeParams } = analyzeCLikePass1(lines, opts);

  interface ClassFrame {
    name: string;
    depth: number;
    unwrap: boolean;
  }
  const classStack: ClassFrame[] = [];
  const customClasses = new Set<string>(templateTypeParams);
  const floatVars = new Set<string>();
  const stringVars = new Set<string>();
  const containerVars = new Set<string>();
  const forwardDefaults = new Map<string, string[]>();
  let braceDepth = 0;

  return lines
    .map((rawLine) => {
      const stripped = stripLineComment(rawLine, '//');
      const trimmed = stripped.trim();
      if (!trimmed) return '';

      // `#define NAME VALUE` (object-like macro constants)
      const defineConstMatch = trimmed.match(/^#define\s+([A-Za-z_]\w*)\s+(.+)$/);
      if (defineConstMatch && !defineConstMatch[1].includes('(')) {
        const val = defineConstMatch[2].trim();
        return `const ${defineConstMatch[1]} = ${val};`;
      }

      // Neutralize other preprocessor directives, namespaces, imports, packages, typedefs, standalone template<>
      if (
        trimmed.startsWith('#') ||
        /^using\s+namespace\s+\w+\s*;/.test(trimmed) ||
        /^using\s+[A-Za-z_]\w*\s*=.*;/.test(trimmed) ||
        /^typedef\s+.*;/.test(trimmed) ||
        /^import\s+[\w.*]+\s*;/.test(trimmed) ||
        /^package\s+[\w.]+\s*;/.test(trimmed) ||
        /^template\s*<[^>]*>\s*$/.test(trimmed)
      ) {
        return `// ${trimmed}`;
      }

      // Detect `class Name {` or `struct Name {`
      const classStartMatch = trimmed.match(
        /^(\s*)(?:(?:public|private|final)\s+)*(class|struct)\s+([A-Za-z_]\w*)(?:\s*:\s*[^{]+)?\s*\{/
      );
      if (classStartMatch) {
        const [, indent, , className] = classStartMatch;
        braceDepth += 1;
        const shouldUnwrap =
          Boolean(opts.unwrapOuterClass) && classesToUnwrap.has(className);
        classStack.push({ name: className, depth: braceDepth, unwrap: shouldUnwrap });
        if (shouldUnwrap) {
          return `// ${trimmed}`;
        }
        customClasses.add(className);
        return `${indent}class ${className} {`;
      }

      let line = opts.stripStdPrefix ? stripped.replace(/\bstd::/g, '') : stripped;
      line = line.replace(/^(\s*)template\s*<[^>]*>\s+/, '$1');
      line = expandTypeAliases(line, typeAliases);

      const activeClass = classStack[classStack.length - 1];
      const delta = countDelimitersOutsideStrings(line).brace;

      // Closing brace of an active class/struct
      if (
        activeClass &&
        /^\};?$/.test(trimmed) &&
        braceDepth === activeClass.depth
      ) {
        braceDepth -= 1;
        classStack.pop();
        return activeClass.unwrap ? '// }' : '}';
      }

      const depthBeforeLine = braceDepth;
      braceDepth += delta;

      // Strip C++ access labels (`public:`, `private:`, `protected:`) inside any class/struct
      if (activeClass && depthBeforeLine === activeClass.depth) {
        if (/^(?:public|private|protected)\s*:\s*$/.test(trimmed)) {
          return `// ${trimmed}`;
        }
        line = line.replace(/^(\s*)(?:public|private|protected)\s*:\s*/, '$1');
      }

      // Common pointer (`->` in C++ only, leaving Java `->` lambdas intact), cast & null normalization
      line = mapOutsideStrings(line, (seg) => {
        const withArrow = opts.stripStdPrefix ? seg.replace(/->/g, '.') : seg;
        return withArrow
          .replace(/\bnullptr\b/g, 'null')
          .replace(/\bNULL\b/g, 'null')
          .replace(/\b(\d+)(?:ULL|LL|UL|L)\b/gi, '$1')
          .replace(
            /\(\s*(?:size_t|ssize_t|int64_t|uint64_t|int32_t|uint32_t|unsigned\s+long(?:\s+long)?|unsigned\s+int|long(?:\s+long)?|int|short|char|byte|double|float)\s*\)\s*/g,
            ''
          );
      });

      // Normalize `main(...)` entry point (do not return early if statements share the same line)
      if (/^(?:public\s+static\s+void|int|void)\s+main\s*\([^)]*\)\s*\{/.test(trimmed)) {
        line = line.replace(
          /^(\s*)(?:public\s+static\s+void|int|void)\s+main\s*\([^)]*\)\s*\{/,
          '$1function main() {'
        );
        if (/^(\s*)function main\(\) \{\s*$/.test(line)) {
          return line;
        }
      }

      const typePat = buildTypePattern(customClasses);

      // Forward function declarations (`int add(int a, int b = 10);`) -> only at top-level depth 0!
      const fwdMatch =
        depthBeforeLine === 0 && !activeClass
          ? trimmed.match(
              new RegExp(
                `^(?:(?:public|private|protected|static|inline|virtual|const)\\s+)*${typePat}\\s+([A-Za-z_]\\w*)\\s*\\(([^)]*)\\)\\s*;\\s*$`
              )
            )
          : null;
      if (fwdMatch) {
        const [, fnName, fwdParams] = fwdMatch;
        const defs = splitTopLevelCommaList(fwdParams).map((p) => {
          const eqIdx = p.indexOf('=');
          return eqIdx !== -1 ? p.slice(eqIdx + 1).trim() : '';
        });
        if (defs.some(Boolean)) forwardDefaults.set(fnName, defs);
        return `// forward decl: ${trimmed}`;
      }

      // Constructors inside non-unwrapped classes/structs (`Node(int v): val(v), next(null) { ... }`)
      if (activeClass && !activeClass.unwrap && depthBeforeLine === activeClass.depth) {
        const ctorRe = new RegExp(
          `^(\\s*)(?:(?:public|private|protected)\\s+)?${activeClass.name}\\s*\\(([^)]*)\\)(?:\\s*:\\s*([^{]+))?\\s*\\{(.*)$`
        );
        const ctorMatch = line.match(ctorRe);
        if (ctorMatch) {
          const [, indent, paramsRaw, initListRaw, rest] = ctorMatch;
          const cleanParams = splitTopLevelCommaList(paramsRaw)
            .map((p) => {
              const eqIdx = p.indexOf('=');
              const lhsPart = eqIdx !== -1 ? p.slice(0, eqIdx) : p;
              const defPart = eqIdx !== -1 ? ` = ${p.slice(eqIdx + 1).trim()}` : '';
              const tokens = lhsPart.replace(/[&*]/g, '').trim().split(/\s+/);
              return (tokens[tokens.length - 1] || '') + defPart;
            })
            .filter(Boolean)
            .join(', ');
          const initStmts = initListRaw
            ? splitTopLevelCommaList(initListRaw)
                .map((item) => {
                  const im = item.trim().match(/^([A-Za-z_]\w*)\s*\((.*)\)$/);
                  return im ? `this.${im[1]} = ${im[2]};` : '';
                })
                .filter(Boolean)
                .join(' ')
            : '';
          return `${indent}constructor(${cleanParams}) {${initStmts ? ' ' + initStmts : ''}${rest}`;
        }
      }

      // Function or class method declarations
      const fnDeclRe = new RegExp(
        `^(\\s*)(?:(?:public|private|protected|static|inline|virtual|const|final)\\s+)*${typePat}\\s+([A-Za-z_]\\w*)\\s*\\(([^)]*)\\)\\s*(?:const\\s*)?(?:override\\s*)?\\{`
      );
      const isDirectCustomMethod =
        Boolean(activeClass && !activeClass.unwrap && depthBeforeLine === activeClass.depth);
      const isStaticClassMethod = /\bstatic\b/.test(line);

      line = line.replace(fnDeclRe, (_m, indent, fnName, paramsRaw: string) => {
        const valueContainers: string[] = [];
        const fwdDefs = forwardDefaults.get(fnName);
        const params = splitTopLevelCommaList(paramsRaw)
          .map((p, pIdx) => {
            const eqIdx = p.indexOf('=');
            const lhsPart = eqIdx !== -1 ? p.slice(0, eqIdx).trim() : p.trim();
            const inlineDef = eqIdx !== -1 ? p.slice(eqIdx + 1).trim() : '';
            const inheritedDef = !inlineDef && fwdDefs?.[pIdx] ? fwdDefs[pIdx] : inlineDef;
            const defPart = inheritedDef ? ` = ${inheritedDef}` : '';
            const hasRef = /&/.test(lhsPart);
            const cleaned = lhsPart.replace(/[&*]/g, '').trim();
            const tokens = cleaned.split(/\s+/);
            const paramName = tokens[tokens.length - 1] || '';
            if (FLOAT_TYPE_RE.test(lhsPart) && paramName) floatVars.add(paramName);
            if (STRING_TYPE_RE.test(lhsPart) && paramName) stringVars.add(paramName);
            if (
              opts.cloneValueParams &&
              paramName &&
              !hasRef &&
              PASS_BY_VAL_CONTAINER_RE.test(lhsPart)
            ) {
              valueContainers.push(paramName);
            }
            return paramName ? paramName + defPart : '';
          })
          .filter(Boolean)
          .join(', ');
        const clonePrefix =
          valueContainers.length > 0
            ? ' ' +
              valueContainers
                .map(
                  (n) =>
                    `${n} = Array.isArray(${n}) || (${n} && typeof ${n} === "object") ? structuredClone(${n}) : ${n};`
                )
                .join(' ')
            : '';
        if (isDirectCustomMethod) {
          return `${indent}${isStaticClassMethod ? 'static ' : ''}${fnName}(${params}) {${clonePrefix}`;
        }
        return `${indent}function ${fnName}(${params}) {${clonePrefix}`;
      });

      // C++ stack-allocated class instance: `Counter c(5);` or `Counter c;`
      for (const clsName of customClasses) {
        const esc = clsName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        line = line.replace(
          new RegExp(`^(\\s*)${esc}\\s+([A-Za-z_]\\w*)\\s*\\(([^)]*)\\)\\s*;\\s*$`),
          `$1let $2 = new ${clsName}($3);`
        );
        line = line.replace(
          new RegExp(`^(\\s*)${esc}\\s+([A-Za-z_]\\w*)\\s*;\\s*$`),
          `$1let $2 = new ${clsName}();`
        );
      }

      // Range-based `for (auto x : arr)` / Java `for (int v : adj.get(u))` (braced or brace-less)
      const rangeIterExpr = '(?:[^()]+|\\((?:[^()]+|\\([^()]*\\))*\\))+';
      const rangeForRe = new RegExp(
        `^(\\s*)for\\s*\\(\\s*(?:(?:const|final)\\s+)?${typePat}(?:\\s*[&*])?\\s+([A-Za-z_]\\w*)\\s*:\\s*(${rangeIterExpr})\\)\\s*\\{`
      );
      const bracelessRangeForRe = new RegExp(
        `^(\\s*)for\\s*\\(\\s*(?:(?:const|final)\\s+)?${typePat}(?:\\s*[&*])?\\s+([A-Za-z_]\\w*)\\s*:\\s*(${rangeIterExpr})\\)\\s*([^\\s{].*)$`
      );
      line = line
        .replace(
          rangeForRe,
          '$1for (let [__ptr_$2, $2] of Array.from($3).map((__v, __k) => [__k, __v])) {'
        )
        .replace(
          bracelessRangeForRe,
          '$1for (let [__ptr_$2, $2] of Array.from($3).map((__v, __k) => [__k, __v])) { $4 }'
        );

      // Track float/double, string & container local variable declarations before stripping types
      const trackDeclMatch = line.match(
        new RegExp(`^\\s*(?:(?:const|final|static)\\s+)?(${typePat})\\s+([A-Za-z_]\\w*)\\b`)
      );
      if (trackDeclMatch) {
        if (FLOAT_TYPE_RE.test(trackDeclMatch[1])) floatVars.add(trackDeclMatch[2]);
        if (STRING_TYPE_RE.test(trackDeclMatch[1])) stringVars.add(trackDeclMatch[2]);
        if (PASS_BY_VAL_CONTAINER_RE.test(trackDeclMatch[1].trim())) {
          containerVars.add(trackDeclMatch[2]);
        }
      }

      // Class field declarations inside non-unwrapped JS class (`int val;` / `static int count = 0;` / `TrieNode* child[26];`)
      if (isDirectCustomMethod && !line.includes('(')) {
        line = line
          .replace(
            new RegExp(`^(\\s*)(static\\s+)?${typePat}\\s+([A-Za-z_]\\w*)\\[([^\\]]+)\\]\\s*;\\s*$`),
            '$1$2$3 = Array($4).fill(null);'
          )
          .replace(
            new RegExp(`^(\\s*)(static\\s+)?${typePat}\\s+([A-Za-z_]\\w*)\\s*=\\s*(.+);\\s*$`),
            '$1$2$3 = $4;'
          )
          .replace(
            new RegExp(`^(\\s*)(static\\s+)?${typePat}\\s+([A-Za-z_]\\w*)\\s*;\\s*$`),
            '$1$2$3;'
          );
      }

      // Language-specific transforms (C++ STL / Java stdlib)
      if (opts.extraTransform) {
        line = opts.extraTransform(line, { stringVars, floatVars, customClasses });
      }

      // Shared balanced method normalization (handles nested parens inside arguments cleanly)
      line = rewriteBalancedMethodCalls(line, 'empty', (recv, args, negated) =>
        args.length === 0 ? (negated ? `((${recv}).length > 0)` : `((${recv}).length === 0)`) : null
      );
      line = rewriteBalancedMethodCalls(line, 'isEmpty', (recv, args, negated) =>
        args.length === 0 ? (negated ? `((${recv}).length > 0)` : `((${recv}).length === 0)`) : null
      );
      line = rewriteBalancedMethodCalls(line, 'count', (recv, args, negated) => {
        if (args.length !== 1) return null;
        const inner = `((${recv} instanceof Set) ? (${recv}.has(${args[0]}) ? 1 : 0) : ((${args[0]}) in ${recv}))`;
        return negated ? `(!(${inner}))` : inner;
      });
      line = rewriteBalancedMethodCalls(line, 'containsKey', (recv, args, negated) => {
        if (args.length !== 1) return null;
        const inner = `((${args[0]}) in ${recv})`;
        return negated ? `(!${inner})` : inner;
      });
      line = rewriteBalancedMethodCalls(line, 'put', (recv, args) =>
        args.length === 2 ? `${recv}[${args[0]}] = ${args[1]}` : null
      );
      line = rewriteBalancedMethodCalls(line, 'get', (recv, args) =>
        args.length === 1 ? `${recv}[${args[0]}]` : null
      );

      line = mapOutsideStrings(line, (seg) =>
        seg
          .replace(/\.size\(\)/g, '.length')
          .replace(/\.length\(\)/g, '.length')
          .replace(/\.pop_back\(\)/g, '.pop()')
          .replace(/\.add\(/g, '.push(')
      );

      // C-style array declarations (skip `let` when inside JS class field position):
      const arrKeyword = isDirectCustomMethod ? '' : 'let ';
      line = line
        .replace(
          new RegExp(`(^|\\{|;|\\s)(?:const\\s+)?${typePat}\\s+([A-Za-z_]\\w*)\\[([^\\]]+)\\]\\[([^\\]]+)\\]\\s*;`, 'g'),
          `$1${arrKeyword}$2 = Array.from({ length: $3 }, () => Array($4).fill(0));`
        )
        .replace(
          new RegExp(`(^|\\{|;|\\s)(?:const\\s+)?${typePat}\\s+([A-Za-z_]\\w*)\\[(?:[^\\]]*)\\]\\s*=\\s*(?:\\{([^}]*)\\}|\\[([^\\]]*)\\])\\s*;`, 'g'),
          (_m, pfx, name, braced, bracketed) => `${pfx}${arrKeyword}${name} = [${braced ?? bracketed ?? ''}];`
        )
        .replace(
          new RegExp(`(^|\\{|;|\\s)(?:const\\s+)?${typePat}\\s+([A-Za-z_]\\w*)\\[([^\\]]+)\\]\\s*;`, 'g'),
          `$1${arrKeyword}$2 = Array($3).fill(0);`
        );

      // C++17 structured bindings `auto [a, b] = ...;`
      line = line.replace(
        /(^|\{|;|\s)(?:const\s+)?auto\s*\[([^\]]+)\]\s*=/g,
        '$1let [$2] ='
      );

      // Variable & standard C-style `for` declarations (including after `{` / `;` on single-line blocks)
      const varDeclRe = new RegExp(
        `(^|\\{|;|\\s)(?:(?:const|final|static)\\s+)?${typePat}\\s+([A-Za-z_]\\w*)\\s*=`,
        'g'
      );
      const uninitVarRe = new RegExp(
        `(^|\\{|;|\\s)(?:(?:const|final|static)\\s+)?${typePat}\\s+([A-Za-z_]\\w*)\\s*;`,
        'g'
      );
      const forTypeRe = new RegExp(
        `\\bfor\\s*\\(\\s*(?:(?:const|final)\\s+)?${typePat}\\s+`,
        'g'
      );
      const declPrefix = isDirectCustomMethod ? '' : 'let ';
      line = line
        .replace(varDeclRe, (m, pfx, name, offset, full) => {
          const before = full.slice(0, offset + pfx.length);
          if (pfx === ' ' || pfx === '\t') {
            if (!/^\s+$/.test(before) && !/[{;]\s*$/.test(before)) return m;
          }
          return `${pfx}${declPrefix}${name} =`;
        })
        .replace(uninitVarRe, (m, pfx, name, offset, full) => {
          const before = full.slice(0, offset + pfx.length);
          if (pfx === ' ' || pfx === '\t') {
            if (!/^\s+$/.test(before) && !/[{;]\s*$/.test(before)) return m;
          }
          return `${pfx}${declPrefix}${name};`;
        })
        .replace(forTypeRe, 'for (let ');

      // C++ value-copy semantics on container variable assignment (`vector<int> b = a;` / `b = a;`)
      if (opts.cloneValueParams && containerVars.size > 0) {
        line = line.replace(
          /^(\s*(?:let\s+)?)([A-Za-z_]\w*)\s*=\s*([A-Za-z_]\w*)\s*;/,
          (m, declPfx, lhs, rhs) =>
            containerVars.has(lhs) && containerVars.has(rhs) && lhs !== rhs
              ? `${declPfx}${lhs} = __cl.cloneVal(${rhs});`
              : m
        );
      }

      // Char arithmetic + integer division + math builtins
      line = rewriteCharArithmetic(line);
      line = rewriteIntegerDivision(line, floatVars);
      line = mapOutsideStrings(line, replaceMathBuiltins);

      return sanitizeStrictIdentifiers(line, CLIKE_STRICT_WORDS);
    })
    .join('\n');
}
