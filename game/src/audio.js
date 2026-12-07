// Tiny WebAudio bleeps: a kick thump, a goal cheer swell and the referee's
// whistle. Everything is synthesised — no audio files, no network — and it
// stays silent until the first user gesture unlocks the AudioContext.

export function createAudio() {
  let context = null;

  function ensure() {
    if (context) return context;
    try {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) return null;
      context = new AudioContextClass();
    } catch {
      return null;
    }
    return context;
  }

  function tone(freq, seconds, type, gainValue, when = 0) {
    const ctx = ensure();
    if (!ctx) return;
    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.value = freq;
      const start = ctx.currentTime + when;
      gain.gain.setValueAtTime(gainValue, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + seconds);
      osc.connect(gain).connect(ctx.destination);
      osc.start(start);
      osc.stop(start + seconds);
    } catch {
      // Sound is garnish; a failure here must never break the game.
    }
  }

  return {
    unlock() {
      const ctx = ensure();
      if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
    },
    kick() {
      tone(140, 0.08, 'triangle', 0.25);
    },
    goal() {
      tone(523, 0.18, 'sine', 0.22);
      tone(659, 0.18, 'sine', 0.22, 0.12);
      tone(784, 0.35, 'sine', 0.25, 0.24);
    },
    whistle(times = 1) {
      for (let i = 0; i < times; i += 1) {
        tone(2350, 0.22, 'square', 0.08, i * 0.3);
      }
    },
  };
}
