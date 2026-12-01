// STARFORGE — synthesised sound effects.
// No audio files: every sound is an oscillator (or a burst of filtered
// noise) built in WebAudio at the moment it is needed. Mute is a master
// gain of zero; nothing is scheduled while muted, so silence costs nothing.

export function makeSound() {
  let ctx = null;
  let master = null;
  let muted = false;

  function ensure() {
    if (ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : 0.32;
      master.connect(ctx.destination);
    } catch {
      return false;
    }
    return true;
  }

  // One short tone: frequency slides from f0 to f1 over `dur` seconds.
  function blip(f0, f1, dur, type, vol, when = 0) {
    if (!ensure() || muted) return;
    const t0 = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(1, f0), t0);
    osc.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t0 + dur);
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g);
    g.connect(master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  // A wash of noise through a low-pass filter — explosions, hits.
  function noise(dur, cutoff, vol, when = 0) {
    if (!ensure() || muted) return;
    const t0 = ctx.currentTime + when;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filt = ctx.createBiquadFilter();
    filt.type = 'lowpass';
    filt.frequency.value = cutoff;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filt);
    filt.connect(g);
    g.connect(master);
    src.start(t0);
  }

  return {
    get muted() {
      return muted;
    },
    toggleMute() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.32;
      return muted;
    },
    // Called on the first user gesture so the context is allowed to run.
    unlock() {
      if (ensure() && ctx.state === 'suspended') void ctx.resume();
    },
    shoot() {
      blip(880, 320, 0.07, 'square', 0.10);
    },
    hit() {
      noise(0.06, 2400, 0.12);
    },
    boom(big = false) {
      noise(big ? 0.5 : 0.28, big ? 900 : 1600, big ? 0.5 : 0.28);
      blip(big ? 160 : 220, 40, big ? 0.45 : 0.22, 'sine', 0.35);
    },
    graze() {
      blip(1400, 1900, 0.05, 'sine', 0.08);
    },
    pickup() {
      blip(660, 660, 0.06, 'sine', 0.14);
      blip(990, 990, 0.09, 'sine', 0.14, 0.06);
    },
    heart() {
      blip(523, 523, 0.1, 'triangle', 0.16);
      blip(784, 784, 0.14, 'triangle', 0.16, 0.1);
    },
    alarm() {
      blip(220, 220, 0.16, 'sawtooth', 0.2);
      blip(220, 220, 0.16, 'sawtooth', 0.2, 0.2);
      blip(330, 330, 0.28, 'sawtooth', 0.2, 0.4);
    },
    fever() {
      blip(440, 880, 0.18, 'triangle', 0.18);
      blip(660, 1320, 0.18, 'triangle', 0.14, 0.1);
    },
    waveClear() {
      [523, 659, 784, 1047].forEach((f, i) => blip(f, f, 0.12, 'triangle', 0.15, i * 0.09));
    },
    gameOver() {
      [392, 311, 233, 175].forEach((f, i) => blip(f, f * 0.94, 0.3, 'sawtooth', 0.16, i * 0.22));
    },
  };
}
