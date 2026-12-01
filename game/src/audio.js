// Sound, synthesised with WebAudio — no files, no network. The context is built
// lazily on the first real input, so a silent page load stays silent.

let ctx = null;
let muted = false;

export function setMuted(value) {
  muted = value;
}

export function isMuted() {
  return muted;
}

function ensure() {
  if (ctx || muted) return null;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  } catch {
    ctx = null;
  }
  return ctx;
}

/** One blip: an oscillator swept from `from` to `to` over `seconds`, at `gain`. */
function blip(from, to, seconds, gain, type = 'square') {
  const ac = ensure();
  if (!ac) return;
  try {
    const osc = ac.createOscillator();
    const amp = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(from, ac.currentTime);
    osc.frequency.exponentialRampToValueAtTime(Math.max(1, to), ac.currentTime + seconds);
    amp.gain.setValueAtTime(gain, ac.currentTime);
    amp.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + seconds);
    osc.connect(amp);
    amp.connect(ac.destination);
    osc.start();
    osc.stop(ac.currentTime + seconds + 0.02);
  } catch {
    // Sound is garnish: a failure here must never break the game.
  }
}

export const sfx = {
  shoot() { blip(880, 420, 0.07, 0.05, 'square'); },
  hit() { blip(300, 140, 0.08, 0.08, 'triangle'); },
  boom() { blip(160, 40, 0.35, 0.16, 'sawtooth'); },
  bossBoom() { blip(120, 30, 0.6, 0.22, 'sawtooth'); },
  pickup() { blip(660, 990, 0.12, 0.08, 'sine'); },
  heart() { blip(520, 780, 0.18, 0.1, 'sine'); },
  fever() { blip(440, 1320, 0.4, 0.1, 'sine'); },
  hurt() { blip(220, 55, 0.3, 0.16, 'sawtooth'); },
  wave() { blip(330, 660, 0.25, 0.09, 'triangle'); },
  boss() { blip(90, 45, 0.7, 0.2, 'sawtooth'); },
  upgrade() { blip(523, 1046, 0.3, 0.09, 'sine'); },
  over() { blip(330, 55, 1.0, 0.14, 'triangle'); },
};
