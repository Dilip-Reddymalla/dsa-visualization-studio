import { SandboxError } from '../errors';

export interface PyToken {
  type: 'num' | 'str' | 'fstr' | 'id' | 'op' | 'eof';
  value: string;
  line: number;
}

const PY_BUILTINS = new Set([
  'len',
  'range',
  'enumerate',
  'zip',
  'sum',
  'min',
  'max',
  'sorted',
  'reversed',
  'any',
  'all',
  'abs',
  'pow',
  'round',
  'int',
  'float',
  'str',
  'bool',
  'list',
  'set',
  'dict',
  'tuple',
  'ord',
  'chr',
  'print',
  'deque',
  'OrderedDict',
  'defaultdict',
  'Counter',
  'heapify',
  'heappush',
  'heappop',
]);

const TWO_CHAR_OPS = new Set([
  '//',
  '**',
  '==',
  '!=',
  '<=',
  '>=',
  '<<',
  '>>',
  ':=',
]);

export function tokenizePy(input: string, baseLine = 1): PyToken[] {
  const tokens: PyToken[] = [];
  let i = 0;
  let line = baseLine;

  while (i < input.length) {
    const ch = input[i];
    if (ch === '\n') {
      line++;
      i++;
      continue;
    }
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    if (ch === '#') {
      while (i < input.length && input[i] !== '\n') i++;
      continue;
    }

    // String / f-string / raw-string prefixes
    const prefixMatch = input.slice(i).match(/^([rRuUbBfF]{1,2})(['"])/);
    if (prefixMatch || ch === '"' || ch === "'") {
      const prefix = prefixMatch ? prefixMatch[1].toLowerCase() : '';
      const q = prefixMatch ? prefixMatch[2] : ch;
      const startLine = line;
      i += prefixMatch ? prefix.length + 1 : 1;
      const isRaw = prefix.includes('r');
      const isF = prefix.includes('f');
      let body = '';

      while (i < input.length) {
        const c = input[i];
        if (c === '\n') line++;
        if (!isRaw && c === '\\' && i + 1 < input.length) {
          body += c + input[i + 1];
          i += 2;
          continue;
        }
        if (isRaw && c === '\\' && i + 1 < input.length) {
          body += '\\\\' + input[i + 1];
          i += 2;
          continue;
        }
        if (c === q) {
          i++;
          break;
        }
        body += c;
        i++;
      }

      if (isF) {
        tokens.push({ type: 'fstr', value: body, line: startLine });
      } else if (q === '"') {
        tokens.push({
          type: 'str',
          value: `"${body.replace(/\r/g, '').replace(/\n/g, '\\n')}"`,
          line: startLine,
        });
      } else {
        let escaped = '';
        for (let k = 0; k < body.length; k++) {
          const ch2 = body[k];
          if (ch2 === '\\' && k + 1 < body.length) {
            const nxt = body[k + 1];
            escaped += nxt === "'" ? "'" : '\\' + nxt;
            k++;
          } else if (ch2 === '"') {
            escaped += '\\"';
          } else if (ch2 === '\n') {
            escaped += '\\n';
          } else if (ch2 !== '\r') {
            escaped += ch2;
          }
        }
        tokens.push({ type: 'str', value: `"${escaped}"`, line: startLine });
      }
      continue;
    }

    // Numeric literals (supporting underscores and hex/bin/oct/sci)
    if (/[0-9]/.test(ch) || (ch === '.' && /[0-9]/.test(input[i + 1] ?? ''))) {
      const m = input
        .slice(i)
        .match(/^(?:0[xX][0-9a-fA-F_]+|0[bB][01_]+|0[oO][0-7_]+|(?:\d[\d_]*\.?[\d_]*|\.\d[\d_]*)(?:[eE][+-]?\d[\d_]*)?)/);
      if (m) {
        tokens.push({ type: 'num', value: m[0].replace(/_/g, ''), line });
        i += m[0].length;
        continue;
      }
    }

    // Identifiers / keywords
    if (/[A-Za-z_]/.test(ch)) {
      const m = input.slice(i).match(/^[A-Za-z_][A-Za-z0-9_]*/)!;
      tokens.push({ type: 'id', value: m[0], line });
      i += m[0].length;
      continue;
    }

    // Two-char operators
    const two = input.slice(i, i + 2);
    if (TWO_CHAR_OPS.has(two)) {
      tokens.push({ type: 'op', value: two, line });
      i += 2;
      continue;
    }

    // Single-char operator/punctuator
    if ('+-*/%<>=!&|^~()[]{},:.@'.includes(ch)) {
      tokens.push({ type: 'op', value: ch, line });
      i++;
      continue;
    }

    throw new SandboxError(`Unexpected character '${ch}'`, 'syntax', line);
  }

  tokens.push({ type: 'eof', value: '', line });
  return tokens;
}

function convertFStringBody(body: string, lineNo: number, classCtx: boolean): string {
  let out = '';
  let i = 0;

  while (i < body.length) {
    const c = body[i];
    if (c === '\\' && i + 1 < body.length) {
      out += c + body[i + 1];
      i += 2;
      continue;
    }
    if (c === '{') {
      if (body[i + 1] === '{') {
        out += '{';
        i += 2;
        continue;
      }
      i++;
      let depth = 1;
      let expr = '';
      let inStr: string | null = null;
      while (i < body.length && depth > 0) {
        const ec = body[i];
        if (inStr) {
          expr += ec;
          if (ec === '\\' && i + 1 < body.length) {
            expr += body[i + 1];
            i += 2;
            continue;
          }
          if (ec === inStr) inStr = null;
          i++;
          continue;
        }
        if (ec === '"' || ec === "'") {
          inStr = ec;
          expr += ec;
          i++;
          continue;
        }
        if (ec === '{') depth++;
        else if (ec === '}') {
          depth--;
          if (depth === 0) {
            i++;
            break;
          }
        }
        expr += ec;
        i++;
      }

      // Strip top-level Python format specifier (`:spec`) inside f-string interpolation
      let colonIdx = -1;
      let p = 0;
      let b = 0;
      let br = 0;
      let qs: string | null = null;
      for (let k = 0; k < expr.length; k++) {
        const ec = expr[k];
        if (qs) {
          if (ec === '\\') {
            k++;
            continue;
          }
          if (ec === qs) qs = null;
          continue;
        }
        if (ec === '"' || ec === "'") qs = ec;
        else if (ec === '(') p++;
        else if (ec === ')') p = Math.max(0, p - 1);
        else if (ec === '[') b++;
        else if (ec === ']') b = Math.max(0, b - 1);
        else if (ec === '{') br++;
        else if (ec === '}') br = Math.max(0, br - 1);
        else if (ec === ':' && p === 0 && b === 0 && br === 0) {
          colonIdx = k;
          break;
        }
      }
      const rawExpr = (colonIdx === -1 ? expr : expr.slice(0, colonIdx)).trim();
      out += `\${${compilePyExpr(rawExpr, lineNo, classCtx)}}`;
      continue;
    }
    if (c === '}' && body[i + 1] === '}') {
      out += '}';
      i += 2;
      continue;
    }
    if (c === '`' || (c === '$' && body[i + 1] === '{')) {
      out += '\\' + c;
      i++;
      continue;
    }
    out += c;
    i++;
  }
  return `\`${out}\``;
}

class PyParser {
  private pos = 0;
  private readonly tokens: PyToken[];
  private readonly lineNo: number;
  private readonly classCtx: boolean;
  private readonly knownClasses: Set<string>;

  constructor(
    tokens: PyToken[],
    lineNo: number,
    classCtx: boolean,
    knownClasses: Set<string>
  ) {
    this.tokens = tokens;
    this.lineNo = lineNo;
    this.classCtx = classCtx;
    this.knownClasses = knownClasses;
  }

  peek(offset = 0): PyToken {
    return this.tokens[this.pos + offset] ?? this.tokens[this.tokens.length - 1];
  }

  consume(): PyToken {
    const t = this.peek();
    if (this.pos < this.tokens.length - 1) this.pos++;
    return t;
  }

  match(type: PyToken['type'], value?: string): boolean {
    const t = this.peek();
    if (t.type !== type) return false;
    if (value !== undefined && t.value !== value) return false;
    this.consume();
    return true;
  }

  expect(type: PyToken['type'], value?: string): PyToken {
    const t = this.peek();
    if (t.type !== type || (value !== undefined && t.value !== value)) {
      throw new SandboxError(
        `Expected '${value ?? type}' near '${t.value || 'end of expression'}'`,
        'syntax',
        this.lineNo
      );
    }
    return this.consume();
  }

  isAtEnd(): boolean {
    return this.peek().type === 'eof';
  }

  parseExpr(): string {
    const tok = this.peek();
    if (tok.type === 'id' && tok.value === 'lambda') {
      return this.parseLambda();
    }
    const base = this.parseOr();
    // Conditional ternary: `thenVal if cond else elseVal`
    if (this.peek().type === 'id' && this.peek().value === 'if') {
      this.consume();
      const cond = this.parseOr();
      this.expect('id', 'else');
      const alt = this.parseExpr();
      return `(__py.isTruthy(${cond}) ? (${base}) : (${alt}))`;
    }
    return base;
  }

  private parseLambda(): string {
    this.expect('id', 'lambda');
    const params: string[] = [];
    while (!(this.peek().type === 'op' && this.peek().value === ':')) {
      const p = this.expect('id').value;
      if (this.match('op', '=')) {
        const def = this.parseExpr();
        params.push(`${p} = ${def}`);
      } else {
        params.push(p);
      }
      if (!this.match('op', ',')) break;
    }
    this.expect('op', ':');
    const body = this.parseExpr();
    return `((${params.join(', ')}) => (${body}))`;
  }

  parseOr(): string {
    let left = this.parseAnd();
    while (this.peek().type === 'id' && this.peek().value === 'or') {
      this.consume();
      const right = this.parseAnd();
      left = `((__pyt => (__py.isTruthy(__pyt) ? __pyt : (${right})))(${left}))`;
    }
    return left;
  }

  parseAnd(): string {
    let left = this.parseNot();
    while (this.peek().type === 'id' && this.peek().value === 'and') {
      this.consume();
      const right = this.parseNot();
      left = `((__pyt => (__py.isTruthy(__pyt) ? (${right}) : __pyt))(${left}))`;
    }
    return left;
  }

  parseNot(): string {
    if (this.peek().type === 'id' && this.peek().value === 'not') {
      // Distinguish `not x` vs `x not in y` (which is parsed in comparison)
      this.consume();
      const inner = this.parseNot();
      return `(!__py.isTruthy(${inner}))`;
    }
    return this.parseComparison();
  }

  private readComparisonOp(): string | null {
    const t = this.peek();
    if (t.type === 'op' && ['==', '!=', '<', '<=', '>', '>='].includes(t.value)) {
      this.consume();
      return t.value;
    }
    if (t.type === 'id' && t.value === 'in') {
      this.consume();
      return 'in';
    }
    if (
      t.type === 'id' &&
      t.value === 'not' &&
      this.peek(1).type === 'id' &&
      this.peek(1).value === 'in'
    ) {
      this.consume();
      this.consume();
      return 'not in';
    }
    if (t.type === 'id' && t.value === 'is') {
      this.consume();
      if (this.peek().type === 'id' && this.peek().value === 'not') {
        this.consume();
        return 'is not';
      }
      return 'is';
    }
    return null;
  }

  private emitCmp(op: string, a: string, b: string): string {
    switch (op) {
      case '==':
        return `__py.eq(${a}, ${b})`;
      case '!=':
        return `__py.neq(${a}, ${b})`;
      case 'is':
        return `((${a}) === (${b}))`;
      case 'is not':
        return `((${a}) !== (${b}))`;
      case 'in':
        return `__py.in(${a}, ${b})`;
      case 'not in':
        return `__py.notIn(${a}, ${b})`;
      default:
        return `((${a}) ${op} (${b}))`;
    }
  }

  parseComparison(): string {
    const first = this.parseBitOr();
    const ops: string[] = [];
    const operands: string[] = [first];

    while (true) {
      const op = this.readComparisonOp();
      if (!op) break;
      ops.push(op);
      operands.push(this.parseBitOr());
    }

    if (ops.length === 0) return first;
    if (ops.length === 1) return this.emitCmp(ops[0], operands[0], operands[1]);

    // Chained comparison `a < b < c` without duplicating side effects on middle terms
    const parts: string[] = [];
    const params: string[] = [];
    const args: string[] = [];
    let prev = operands[0];

    for (let i = 0; i < ops.length; i++) {
      let rhs = operands[i + 1];
      if (i < ops.length - 1) {
        const tmp = `__cmp${i}`;
        params.push(tmp);
        args.push(rhs);
        rhs = tmp;
      }
      parts.push(this.emitCmp(ops[i], prev, rhs));
      prev = rhs;
    }

    return `(((${params.join(', ')}) => (${parts.join(' && ')}))(${args.join(', ')}))`;
  }

  parseBitOr(): string {
    let left = this.parseBitXor();
    while (this.match('op', '|')) {
      left = `(${left} | ${this.parseBitXor()})`;
    }
    return left;
  }

  parseBitXor(): string {
    let left = this.parseBitAnd();
    while (this.match('op', '^')) {
      left = `(${left} ^ ${this.parseBitAnd()})`;
    }
    return left;
  }

  parseBitAnd(): string {
    let left = this.parseShift();
    while (this.match('op', '&')) {
      left = `(${left} & ${this.parseShift()})`;
    }
    return left;
  }

  parseShift(): string {
    let left = this.parseAdd();
    while (
      this.peek().type === 'op' &&
      (this.peek().value === '<<' || this.peek().value === '>>')
    ) {
      const op = this.consume().value;
      left = `(${left} ${op} ${this.parseAdd()})`;
    }
    return left;
  }

  parseAdd(): string {
    let left = this.parseMul();
    while (
      this.peek().type === 'op' &&
      (this.peek().value === '+' || this.peek().value === '-')
    ) {
      const op = this.consume().value;
      left = `(${left} ${op} ${this.parseMul()})`;
    }
    return left;
  }

  parseMul(): string {
    let left = this.parseUnary();
    while (
      this.peek().type === 'op' &&
      (this.peek().value === '*' ||
        this.peek().value === '//' ||
        this.peek().value === '/' ||
        this.peek().value === '%')
    ) {
      const op = this.consume().value;
      const right = this.parseUnary();
      if (op === '*') left = `__py.mul(${left}, ${right})`;
      else if (op === '//') left = `__py.floordiv(${left}, ${right})`;
      else if (op === '%') left = `__py.mod(${left}, ${right})`;
      else left = `(${left} / ${right})`;
    }
    return left;
  }

  parseUnary(): string {
    if (this.peek().type === 'op' && ['-', '+', '~'].includes(this.peek().value)) {
      const op = this.consume().value;
      return `(${op}${this.parseUnary()})`;
    }
    return this.parsePower();
  }

  parsePower(): string {
    const base = this.parsePostfix();
    if (this.match('op', '**')) {
      const exp = this.parseUnary();
      return `(${base} ** ${exp})`;
    }
    return base;
  }

  parseCallArgs(): { pos: string[]; kw: Record<string, string> } {
    this.expect('op', '(');
    const pos: string[] = [];
    const kw: Record<string, string> = {};

    while (!(this.peek().type === 'op' && this.peek().value === ')') && !this.isAtEnd()) {
      if (
        this.peek().type === 'id' &&
        this.peek(1).type === 'op' &&
        this.peek(1).value === '='
      ) {
        const k = this.consume().value;
        this.consume(); // =
        kw[k] = this.parseExpr();
      } else if (this.match('op', '*')) {
        pos.push(`...${this.parseExpr()}`);
      } else {
        pos.push(this.parseExpr());
      }
      if (!this.match('op', ',')) break;
    }
    this.expect('op', ')');
    return { pos, kw };
  }

  parsePostfix(): string {
    let expr = this.parsePrimary();

    while (true) {
      if (this.peek().type === 'op' && this.peek().value === '.') {
        this.consume();
        const attr = this.expect('id').value;
        if (this.peek().type === 'op' && this.peek().value === '(') {
          const { pos, kw } = this.parseCallArgs();
          const kwEntries = Object.entries(kw).map(
            ([k, v]) => `${JSON.stringify(k)}: ${v}`
          );
          if (kwEntries.length > 0) {
            pos.push(`{ __pyKw: true, ${kwEntries.join(', ')} }`);
          }
          if (expr === 'this' || expr === '__py.math' || expr === '__py.heapq') {
            expr = `${expr}.${attr}(${pos.join(', ')})`;
          } else {
            expr = `__py.methodCall(${expr}, ${JSON.stringify(attr)}, [${pos.join(', ')}])`;
          }
        } else {
          expr = `${expr}.${attr}`;
        }
        continue;
      }

      if (this.peek().type === 'op' && this.peek().value === '(') {
        const { pos, kw } = this.parseCallArgs();
        const kwEntries = Object.entries(kw).map(
          ([k, v]) => `${JSON.stringify(k)}: ${v}`
        );
        if (kwEntries.length > 0) {
          pos.push(`{ __pyKw: true, ${kwEntries.join(', ')} }`);
        }
        if (PY_BUILTINS.has(expr)) {
          expr = `__py.builtins.${expr}(${pos.join(', ')})`;
        } else if (this.knownClasses.has(expr)) {
          expr = `new ${expr}(${pos.join(', ')})`;
        } else {
          expr = `${expr}(${pos.join(', ')})`;
        }
        continue;
      }

      if (this.peek().type === 'op' && this.peek().value === '[') {
        this.consume();
        // Check slice vs index (`arr[a:b:c]` vs `arr[i]`)
        let part1: string | null = null;
        if (!(this.peek().type === 'op' && this.peek().value === ':')) {
          part1 = this.parseExpr();
        }
        if (this.match('op', ':')) {
          let part2: string | null = null;
          if (
            !(
              this.peek().type === 'op' &&
              (this.peek().value === ':' || this.peek().value === ']')
            )
          ) {
            part2 = this.parseExpr();
          }
          let part3: string | null = null;
          if (this.match('op', ':')) {
            if (!(this.peek().type === 'op' && this.peek().value === ']')) {
              part3 = this.parseExpr();
            }
          }
          this.expect('op', ']');
          expr = `__py.slice(${expr}, ${part1 ?? 'null'}, ${part2 ?? 'null'}, ${part3 ?? 'null'})`;
        } else {
          this.expect('op', ']');
          expr = `__py.idx(${expr}, ${part1 ?? '0'})`;
        }
        continue;
      }

      break;
    }

    return expr;
  }

  private parseCompClauses(bodyPushCode: string): string {
    const loops: string[] = [];
    while (this.peek().type === 'id' && this.peek().value === 'for') {
      this.consume();
      const targetNames: string[] = [];
      targetNames.push(this.expect('id').value);
      while (this.match('op', ',')) {
        if (this.peek().type === 'id') {
          targetNames.push(this.consume().value);
        }
      }
      this.expect('id', 'in');
      const iter = this.parseOr();
      const conds: string[] = [];
      while (this.peek().type === 'id' && this.peek().value === 'if') {
        this.consume();
        conds.push(this.parseOr());
      }
      const targetPat =
        targetNames.length > 1 ? `[${targetNames.join(', ')}]` : targetNames[0];
      const condWrap = conds
        .map((c) => `if (!__py.isTruthy(${c})) continue;`)
        .join(' ');
      loops.push(`for (const ${targetPat} of __py.iterOf(${iter})) { ${condWrap}`);
    }
    const closes = ' }'.repeat(loops.length);
    return `${loops.join(' ')} ${bodyPushCode}${closes}`;
  }

  parsePrimary(): string {
    const t = this.peek();

    if (t.type === 'num') {
      this.consume();
      return t.value;
    }
    if (t.type === 'str') {
      this.consume();
      return t.value;
    }
    if (t.type === 'fstr') {
      this.consume();
      return convertFStringBody(t.value, t.line, this.classCtx);
    }

    if (t.type === 'id') {
      this.consume();
      if (t.value === 'True') return 'true';
      if (t.value === 'False') return 'false';
      if (t.value === 'None') return 'null';
      if (t.value === 'self' && this.classCtx) return 'this';
      if (t.value === 'math') return '__py.math';
      if (t.value === 'heapq') return '__py.heapq';
      if (t.value === 'inf') return 'Infinity';
      return t.value;
    }

    if (t.type === 'op' && t.value === '(') {
      this.consume();
      if (this.match('op', ')')) return '[]';
      const first = this.parseExpr();
      // Generator / tuple
      if (this.peek().type === 'id' && this.peek().value === 'for') {
        const compBody = this.parseCompClauses(`__cr.push(${first});`);
        this.expect('op', ')');
        return `(() => { const __cr = []; ${compBody} return __cr; })()`;
      }
      if (this.match('op', ',')) {
        const items = [first];
        while (!(this.peek().type === 'op' && this.peek().value === ')') && !this.isAtEnd()) {
          items.push(this.parseExpr());
          if (!this.match('op', ',')) break;
        }
        this.expect('op', ')');
        return `[${items.join(', ')}]`;
      }
      this.expect('op', ')');
      return `(${first})`;
    }

    if (t.type === 'op' && t.value === '[') {
      this.consume();
      if (this.match('op', ']')) return '[]';
      const first = this.parseExpr();
      // List comprehension `[expr for x in iter if cond]`
      if (this.peek().type === 'id' && this.peek().value === 'for') {
        const compBody = this.parseCompClauses(`__cr.push(${first});`);
        this.expect('op', ']');
        return `(() => { const __cr = []; ${compBody} return __cr; })()`;
      }
      const items = [first];
      while (this.match('op', ',')) {
        if (this.peek().type === 'op' && this.peek().value === ']') break;
        items.push(this.parseExpr());
      }
      this.expect('op', ']');
      return `[${items.join(', ')}]`;
    }

    if (t.type === 'op' && t.value === '{') {
      this.consume();
      if (this.match('op', '}')) return '{}';
      const first = this.parseExpr();
      if (this.match('op', ':')) {
        const val = this.parseExpr();
        // Dict comprehension `{k: v for ...}`
        if (this.peek().type === 'id' && this.peek().value === 'for') {
          const compBody = this.parseCompClauses(`__cd[${first}] = ${val};`);
          this.expect('op', '}');
          return `(() => { const __cd = {}; ${compBody} return __cd; })()`;
        }
        const pairs = [`[${first}]: ${val}`];
        while (this.match('op', ',')) {
          if (this.peek().type === 'op' && this.peek().value === '}') break;
          const k = this.parseExpr();
          this.expect('op', ':');
          const v = this.parseExpr();
          pairs.push(`[${k}]: ${v}`);
        }
        this.expect('op', '}');
        return `{ ${pairs.join(', ')} }`;
      }

      // Set comprehension `{x for x in iter}` or set literal `{a, b}`
      if (this.peek().type === 'id' && this.peek().value === 'for') {
        const compBody = this.parseCompClauses(`__cs.add(${first});`);
        this.expect('op', '}');
        return `(() => { const __cs = new Set(); ${compBody} return __cs; })()`;
      }
      const elems = [first];
      while (this.match('op', ',')) {
        if (this.peek().type === 'op' && this.peek().value === '}') break;
        elems.push(this.parseExpr());
      }
      this.expect('op', '}');
      return `new Set([${elems.join(', ')}])`;
    }

    throw new SandboxError(
      `Unexpected token '${t.value || 'end of line'}'`,
      'syntax',
      t.line
    );
  }
}

export function compilePyExpr(
  expr: string,
  lineNo = 1,
  classCtx = false,
  knownClasses: Set<string> = new Set()
): string {
  const trimmed = expr.trim();
  if (!trimmed) return '';
  const tokens = tokenizePy(trimmed, lineNo);
  const parser = new PyParser(tokens, lineNo, classCtx, knownClasses);
  const res = parser.parseExpr();
  // Also support bare tuple expressions like `a, b` when caller expects comma expressions (return, etc.)
  if (parser.peek().type === 'op' && parser.peek().value === ',') {
    const parts = [res];
    while (parser.match('op', ',')) {
      if (parser.isAtEnd()) break;
      parts.push(parser.parseExpr());
    }
    return `[${parts.join(', ')}]`;
  }
  return res;
}

/**
 * Splits a Python LHS target expression (e.g. `a[j], a[j + 1]`) and compiles assignment writes
 * so negative indices and multi-target tuple swaps (`a[j], a[j + 1] = a[j + 1], a[j]`) work cleanly.
 */
export function compilePyTargetWrite(
  targetExpr: string,
  rhsVarExpr: string,
  lineNo: number,
  classCtx: boolean
): { declName?: string; writeCode: string } {
  const t = targetExpr.trim();
  if (/^[A-Za-z_]\w*$/.test(t)) {
    return { declName: t, writeCode: `${t} = ${rhsVarExpr};` };
  }
  const tokens = tokenizePy(t, lineNo);
  let paren = 0;
  let bracket = 0;
  let openIdx = -1;
  for (let i = 0; i < tokens.length - 1; i++) {
    const tk = tokens[i];
    if (tk.type === 'op' && tk.value === '(') paren++;
    else if (tk.type === 'op' && tk.value === ')') paren--;
    else if (tk.type === 'op' && tk.value === '[') {
      if (paren === 0 && bracket === 0) openIdx = i;
      bracket++;
    } else if (tk.type === 'op' && tk.value === ']') {
      bracket--;
    }
  }
  if (openIdx > 0 && tokens[tokens.length - 2]?.value === ']') {
    const objParser = new PyParser([...tokens.slice(0, openIdx), { type: 'eof', value: '', line: lineNo }], lineNo, classCtx, new Set());
    const idxParser = new PyParser([...tokens.slice(openIdx + 1, -2), { type: 'eof', value: '', line: lineNo }], lineNo, classCtx, new Set());
    const objCode = objParser.parseExpr();
    const idxCode = idxParser.parseExpr();
    return { writeCode: `__py.setIdx(${objCode}, ${idxCode}, ${rhsVarExpr});` };
  }
  return { writeCode: `${compilePyExpr(t, lineNo, classCtx)} = ${rhsVarExpr};` };
}
