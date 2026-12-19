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
