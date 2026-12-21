export type SandboxErrorPhase = 'syntax' | 'transpile' | 'security' | 'runtime' | 'timeout';

export class SandboxError extends Error {
  readonly phase: SandboxErrorPhase;
  readonly line?: number;
  readonly column?: number;

  constructor(
    message: string,
    phase: SandboxErrorPhase = 'runtime',
    line?: number,
    column?: number
  ) {
    super(message);
    this.name = 'SandboxError';
    this.phase = phase;
    this.line = line;
    this.column = column;
  }
}

export function formatSandboxError(err: unknown): string {
  if (err instanceof SandboxError) {
    if (err.line !== undefined) {
      return `${err.phase === 'syntax' ? 'Syntax error' : 'Error'} on line ${err.line}: ${err.message}`;
    }
    return err.message;
  }
  return err instanceof Error ? err.message : String(err);
}

export function extractErrorLine(
  err: unknown,
  fallbackMessage?: string,
  lastActiveLine?: number
): number | undefined {
  if (err instanceof SandboxError && err.line !== undefined) {
    return err.line;
  }
  const msg = fallbackMessage ?? formatSandboxError(err);
  const m = msg.match(/\bon line (\d+)\b/i);
  if (m) {
    const parsed = Number(m[1]);
    if (Number.isInteger(parsed) && parsed > 0) return parsed;
  }
  if (lastActiveLine && lastActiveLine > 0) return lastActiveLine;
  return undefined;
}
