// Synthesized sound only: short WebAudio oscillator bleeps, no audio files and no network.
// The audio context starts on the first user gesture, as browsers require.
export function createAudio() {
  let context = null;

  function ensure() {
    if (context) return context;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return null;
      context = new AudioContext();
    } catch {
      return null;
    }
    return context;
  }

  function blip(frequency, seconds, type, gainValue, slideTo) {
    const ctx = ensure();
    if (!ctx || ctx.state === 'suspended') return;
    const oscillator = ctx.createOscillator();
    const gain = ctx.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, ctx.currentTime);
    if (slideTo) oscillator.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + seconds);
    gain.gain.setValueAtTime(gainValue, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + seconds);
    oscillator.connect(gain);
    gain.connect(ctx.destination);
    oscillator.start();
    oscillator.stop(ctx.currentTime + seconds);
  }

  return {
    /** Call from a user gesture so the browser lets audio start. */
    unlock() {
      const ctx = ensure();
      if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
    },
    scan() { blip(880, 0.35, 'sine', 0.12, 1320); },
    mine() { blip(220, 0.08, 'square', 0.05, 180); },
    pickup() { blip(660, 0.18, 'triangle', 0.12, 990); },
    fuel() { blip(520, 0.22, 'triangle', 0.12, 780); },
    hit() { blip(140, 0.3, 'sawtooth', 0.16, 60); },
    win() {
      blip(523, 0.22, 'sine', 0.14);
      setTimeout(() => blip(659, 0.22, 'sine', 0.14), 180);
      setTimeout(() => blip(784, 0.4, 'sine', 0.14), 360);
    },
    over() { blip(330, 0.7, 'sawtooth', 0.12, 90); },
  };
}
