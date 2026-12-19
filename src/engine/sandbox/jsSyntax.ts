import { parse, type Node } from 'acorn';

export interface JsSyntaxError {
  line: number;
  column: number;
  message: string;
}

/**
 * Parses JS with Acorn while prepending `"use strict";` on line 1 (without adding newlines)
 * so reported line numbers match the translated user code 1:1.
 */
export function parseJsStrict(js: string): Node {
  return parse('"use strict";' + js, {
    ecmaVersion: 'latest',
    sourceType: 'script',
    locations: true,
    allowReturnOutsideFunction: true,
  });
}

export function checkJsSyntax(js: string): JsSyntaxError | null {
  try {
    parseJsStrict(js);
    return null;
  } catch (e) {
    const err = e as { message?: string; loc?: { line: number; column: number } };
    return {
      line: err.loc?.line ?? 1,
      column: err.loc?.column ?? 0,
      message: (err.message ?? 'Unexpected token').replace(/\s*\(\d+:\d+\)\s*$/, ''),
    };
  }
}

const BLOCKED_GLOBALS = new Set([
  'fetch',
  'XMLHttpRequest',
  'WebSocket',
  'EventSource',
  'importScripts',
  'indexedDB',
  'BroadcastChannel',
  'eval',
  'Function',
  'globalThis',
  'process',
  'require',
]);

/**
 * Walks an Acorn AST to reject sandbox escape probes (`eval`, `Function`, `import()`,
 * `.constructor` reflective accesses, and blocked network/host globals).
 */
export function checkAstSecurity(ast: Node): JsSyntaxError | null {
  let violation: JsSyntaxError | null = null;

  const visit = (node: unknown) => {
    if (!node || typeof node !== 'object' || violation) return;
    const n = node as Record<string, unknown>;
    const loc = (n.loc as { start?: { line: number; column: number } } | undefined)?.start;

    if (n.type === 'ImportExpression') {
      violation = {
        line: loc?.line ?? 1,
        column: loc?.column ?? 0,
        message: 'Dynamic import() is disabled inside the sandbox.',
      };
      return;
    }

    if (n.type === 'CallExpression' || n.type === 'NewExpression') {
      const callee = n.callee as Record<string, unknown> | undefined;
      if (callee?.type === 'Identifier' && typeof callee.name === 'string') {
        if (callee.name === 'eval' || callee.name === 'Function') {
          violation = {
            line: loc?.line ?? 1,
            column: loc?.column ?? 0,
            message: `${callee.name}() is disabled inside the sandbox.`,
          };
          return;
        }
      }
    }

    if (n.type === 'MemberExpression') {
      const prop = n.property as Record<string, unknown> | undefined;
      const isComputedConstructor =
        Boolean(n.computed) &&
        prop?.type === 'Literal' &&
        prop.value === 'constructor';
      const isDotConstructor =
        !n.computed && prop?.type === 'Identifier' && prop.name === 'constructor';

      if (isComputedConstructor || isDotConstructor) {
        violation = {
          line: loc?.line ?? 1,
          column: loc?.column ?? 0,
          message: 'Accessing .constructor is disabled inside the sandbox.',
        };
        return;
      }
    }

    if (n.type === 'Identifier' && typeof n.name === 'string') {
      if (BLOCKED_GLOBALS.has(n.name)) {
        violation = {
          line: loc?.line ?? 1,
          column: loc?.column ?? 0,
          message: `Global '${n.name}' is not accessible in the sandbox.`,
        };
        return;
      }
    }

    for (const [key, val] of Object.entries(n)) {
      if (key === 'loc' || key === 'start' || key === 'end') continue;
      // Do not trigger blocked-global check on property keys `{ fetch: 1 }` or `obj.process`
      if (
        (n.type === 'MemberExpression' && key === 'property' && !n.computed) ||
        (n.type === 'Property' && key === 'key' && !n.computed) ||
        (n.type === 'MethodDefinition' && key === 'key')
      ) {
        continue;
      }
      if (Array.isArray(val)) {
        for (const item of val) visit(item);
      } else if (val && typeof val === 'object' && 'type' in val) {
        visit(val);
      }
    }
  };

  visit(ast);
  return violation;
}

/**
 * Safely renames non-JS reserved identifiers (e.g. `package`, `yield`, `implements`,
 * `interface`) outside strings, comments, and member property names so Python/C++/Java
 * user variable names never trigger JS strict-mode SyntaxErrors.
 */
export function sanitizeStrictIdentifiers(
  js: string,
  wordsToRename: Set<string>
): string {
  let out = '';
  let i = 0;

  while (i < js.length) {
    const ch = js[i];
    if (ch === '/' && js[i + 1] === '/') {
      const nl = js.indexOf('\n', i);
      const end = nl === -1 ? js.length : nl;
      out += js.slice(i, end);
      i = end;
      continue;
    }
    if (ch === '"' || ch === "'" || ch === '`') {
      const q = ch;
      out += q;
      i++;
      while (i < js.length) {
        const c = js[i];
        out += c;
        if (c === '\\' && i + 1 < js.length) {
          out += js[i + 1];
          i += 2;
          continue;
        }
        i++;
        if (c === q) break;
      }
      continue;
    }
    if (/[A-Za-z_]/.test(ch)) {
      let j = i + 1;
      while (j < js.length && /[A-Za-z0-9_]/.test(js[j])) j++;
      const word = js.slice(i, j);
      // Skip if member access `foo.package` or object key `package:`
      let k = i - 1;
      while (k >= 0 && /\s/.test(js[k])) k--;
      const after = js.slice(j).trimStart();
      const isMember = k >= 0 && js[k] === '.';
      const isObjKey = after.startsWith(':') && (k < 0 || js[k] === '{' || js[k] === ',');
      if (!isMember && !isObjKey && wordsToRename.has(word)) {
        out += `${word}__id`;
      } else {
        out += word;
      }
      i = j;
      continue;
    }
    out += ch;
    i++;
  }
  return out;
}
