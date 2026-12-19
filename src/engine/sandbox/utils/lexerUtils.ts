/**
 * Shared string-, comment-, and bracket-aware lexical helpers for all sandbox adapters.
 */

export function stripLineComment(line: string, prefix: '//' | '#' = '//'): string {
  let inStr: string | null = null;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inStr) {
      if (ch === inStr && line[i - 1] !== '\\') inStr = null;
      continue;
    }
    if (ch === '"' || ch === "'" || ch === '`') {
      inStr = ch;
      continue;
    }
    if (prefix === '//' && ch === '/' && line[i + 1] === '/') {
      return line.slice(0, i).trimEnd();
    }
    if (prefix === '#' && ch === '#') {
      return line.slice(0, i).trimEnd();
    }
  }
  return line;
}

/**
 * Strips C-style `/* ... *\/` block comments across lines while preserving
 * exact line count (1:1 line numbers).
 */
export function stripCBlockCommentsLineAligned(source: string): string {
  const lines = source.split(/\r?\n/);
  const out: string[] = [];
  let inBlock = false;

  for (const line of lines) {
    let res = '';
    let inStr: string | null = null;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      const next = line[i + 1];

      if (inBlock) {
        if (ch === '*' && next === '/') {
          inBlock = false;
          i++;
        }
        continue;
      }

      if (inStr) {
        res += ch;
        if (ch === inStr && line[i - 1] !== '\\') inStr = null;
        continue;
      }

      if (ch === '"' || ch === "'" || ch === '`') {
        inStr = ch;
        res += ch;
      } else if (ch === '/' && next === '/') {
        res += line.slice(i);
        break;
      } else if (ch === '/' && next === '*') {
        inBlock = true;
        i++;
      } else {
        res += ch;
      }
    }
    out.push(res);
  }
  return out.join('\n');
}

export interface BracketDeltas {
  brace: number;
  paren: number;
  bracket: number;
}

export function countDelimitersOutsideStrings(line: string): BracketDeltas {
  let brace = 0;
  let paren = 0;
  let bracket = 0;
  let inStr: string | null = null;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inStr) {
      if (ch === inStr && line[i - 1] !== '\\') inStr = null;
      continue;
    }
    if (ch === '"' || ch === "'" || ch === '`') {
      inStr = ch;
    } else if (ch === '/' && line[i + 1] === '/') {
      break;
    } else if (ch === '{') brace++;
    else if (ch === '}') brace--;
    else if (ch === '(') paren++;
    else if (ch === ')') paren--;
    else if (ch === '[') bracket++;
    else if (ch === ']') bracket--;
  }
  return { brace, paren, bracket };
}

export function countBracesOutsideStrings(line: string): number {
  return countDelimitersOutsideStrings(line).brace;
}

/**
 * Validates balanced delimiters (`()`, `[]`, `{}`) and closed single/double quotes
 * per line, returning a clear line-numbered syntax error message if invalid.
 */
export function validateDelimitersAndQuotes(
  source: string,
  commentPrefix: '//' | '#'
): string | null {
  const lines =
    commentPrefix === '//'
      ? stripCBlockCommentsLineAligned(source).split(/\r?\n/)
      : source.split(/\r?\n/);

  const stack: Array<{ ch: string; line: number }> = [];
  const matchOpen: Record<string, string> = { ')': '(', ']': '[', '}': '{' };

  for (let idx = 0; idx < lines.length; idx++) {
    const lineNo = idx + 1;
    const raw = stripLineComment(lines[idx], commentPrefix);
    let inStr: string | null = null;

    for (let i = 0; i < raw.length; i++) {
      const ch = raw[i];
      if (inStr) {
        if (ch === inStr && raw[i - 1] !== '\\') {
          inStr = null;
        }
        continue;
      }
      if (ch === '"' || ch === "'" || (commentPrefix === '//' && ch === '`')) {
        inStr = ch;
      } else if (ch === '(' || ch === '[' || ch === '{') {
        stack.push({ ch, line: lineNo });
      } else if (ch === ')' || ch === ']' || ch === '}') {
        const top = stack[stack.length - 1];
        if (!top || top.ch !== matchOpen[ch]) {
          return `Syntax error on line ${lineNo}: unexpected '${ch}'`;
        }
        stack.pop();
      }
    }

    if (inStr) {
      return `Syntax error on line ${lineNo}: unterminated string literal`;
    }
  }

  if (stack.length > 0) {
    const unclosed = stack[stack.length - 1];
    return `Syntax error on line ${unclosed.line}: unclosed '${unclosed.ch}'`;
  }
  return null;
}

/**
 * Splits a parameter or argument list by top-level commas,
 * ignoring commas inside `(...)`, `<...>`, `[...]`, `{...}`, or strings.
 */
export function splitTopLevelCommaList(text: string): string[] {
  const parts: string[] = [];
  let current = '';
  let paren = 0;
  let angle = 0;
  let bracket = 0;
  let brace = 0;
  let inStr: string | null = null;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inStr) {
      current += ch;
      if (ch === inStr && text[i - 1] !== '\\') inStr = null;
      continue;
    }
    if (ch === '"' || ch === "'" || ch === '`') {
      inStr = ch;
      current += ch;
      continue;
    }
    if (ch === '(') paren++;
    else if (ch === ')') paren = Math.max(0, paren - 1);
    else if (ch === '<') angle++;
    else if (ch === '>') angle = Math.max(0, angle - 1);
    else if (ch === '[') bracket++;
    else if (ch === ']') bracket = Math.max(0, bracket - 1);
    else if (ch === '{') brace++;
    else if (ch === '}') brace = Math.max(0, brace - 1);

    if (ch === ',' && paren === 0 && angle === 0 && bracket === 0 && brace === 0) {
      if (current.trim()) parts.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  if (current.trim()) parts.push(current.trim());
  return parts;
}

export function replaceMathBuiltins(expr: string): string {
  return expr.replace(/(?<!\.)\b(min|max|abs|floor|ceil|sqrt|pow)\(/g, 'Math.$1(');
}
