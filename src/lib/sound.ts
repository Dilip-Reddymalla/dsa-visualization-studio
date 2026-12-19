// Pentatonic frequencies mapped cleanly to recursion depth or step intensity
let audioCtx: AudioContext | null = null;
const PENTATONIC = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25, 783.99, 880.0];

export function playStepTone(op: string, depth: number, enabled: boolean) {
  if (!enabled || typeof window === 'undefined') return;
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    if (!audioCtx) audioCtx = new AudioCtx();
    if (audioCtx.state === 'suspended') {
      void audioCtx.resume();
    }

    const now = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();

    const idx = Math.max(0, Math.min(PENTATONIC.length - 1, depth));
    let freq = PENTATONIC[idx];
    let type: OscillatorType = 'sine';

    if (op === 'BASE_CASE' || op === 'MEMO_HIT') {
      freq *= 1.25;
      type = 'triangle';
    } else if (op === 'RETURN') {
      freq *= 1.5;
      type = 'sine';
    } else if (op === 'PRUNE') {
      freq = 196;
      type = 'triangle';
    }

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(0.045, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);

    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(now);
    osc.stop(now + 0.12);
  } catch {
    // Ignore audio errors if blocked by browser autoplay policy
  }
}
