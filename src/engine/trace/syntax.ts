export interface SyntaxToken {
  text: string;
  kind: 'keyword' | 'fn' | 'num' | 'str' | 'op' | 'comment' | 'var';
}

const KEYWORDS = new Set([
  // JS / TS
  'function',
  'const',
  'let',
  'var',
  'return',
  'if',
  'else',
  'for',
  'of',
  'in',
  'while',
  'continue',
  'break',
  'new',
  'true',
  'false',
  'null',
  'number',
  'string',
  'boolean',
  'Math',
  'Array',
  'Infinity',
  // Python
  'def',
  'elif',
  'and',
  'or',
  'not',
  'True',
  'False',
  'None',
  'len',
  'range',
  'abs',
  'min',
  'max',
  'list',
  'int',
  'str',
  'inf',
  'deque',
  // C++ & Java
  'void',
  'auto',
  'bool',
  'double',
  'public',
  'private',
  'static',
  'class',
  'final',
  'vector',
  'unordered_map',
  'map',
  'set',
  'stack',
  'queue',
  'std',
  'List',
  'ArrayList',
  'Map',
  'HashMap',
  'Set',
  'HashSet',
  'Queue',
  'ArrayDeque',
  'Stack',
  'Integer',
  'Arrays',
  'Collections',
  'Node',
  // Pseudo
  'fn',
  'then',
  'to',
  'call',
  'each',
  'end',
]);

const TOKEN_REGEX =
  /(\/\/.*|#.*|'(?:\\.|[^'\\])*'|"(?:\\.|[^"\\])*"|\b\d+(?:\.\d+)?\b|\b[A-Za-z_][A-Za-z0-9_]*\b(?=\s*\()|\b[A-Za-z_][A-Za-z0-9_]*\b|<=|>=|===|!==|==|!=|=>|->|::|&&|\|\||[+\-*/%<>=!&|^~]+|\s+|.)/g;

export function tokenizeCodeLine(line: string): SyntaxToken[] {
  const tokens: SyntaxToken[] = [];
  if (!line) return [{ text: ' ', kind: 'var' }];

  let match: RegExpExecArray | null;
  TOKEN_REGEX.lastIndex = 0;

  while ((match = TOKEN_REGEX.exec(line)) !== null) {
    const text = match[0];
    if (text.startsWith('//') || text.startsWith('#')) {
      tokens.push({ text, kind: 'comment' });
    } else if (text.startsWith("'") || text.startsWith('"')) {
      tokens.push({ text, kind: 'str' });
    } else if (/^\d/.test(text)) {
      tokens.push({ text, kind: 'num' });
    } else if (KEYWORDS.has(text)) {
      tokens.push({ text, kind: 'keyword' });
    } else if (/^[A-Za-z_][A-Za-z0-9_]*$/.test(text)) {
      const nextChar = line[match.index + text.length];
      tokens.push({ text, kind: nextChar === '(' ? 'fn' : 'var' });
    } else if (/^[<=!>&|+\-*/%^~.:]+$/.test(text)) {
      tokens.push({ text, kind: 'op' });
    } else {
      tokens.push({ text, kind: 'var' });
    }
  }
  return tokens;
}
