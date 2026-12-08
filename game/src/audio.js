// audio.js — every sound is synthesised with WebAudio: no audio files are
// loaded, and nothing is created until the first key or click, so the game
// stays silent (and error-free) in a headless screenshot run.

let context = null;

/** Create the audio context on the first user gesture; never throws. */
export function ensureAudio() {
  if (context) return context;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    context = new AC();
  } catch {
    context = null;
  }
  return context;
}

/** A short tone: frequency, length, shape and loudness. */
function tone(freq, seconds, type, gainValue, when = 0) {
  const ctx = ensureAudio();
  if (!ctx) return;
  try {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    const start = ctx.currentTime + when;
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(gainValue, start + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + seconds + 0.05);
  } catch {
    // Sound is garnish: a failure must never stop the game.
  }
}

/** Filtered noise for the crowd, swelling then fading. The noise itself is a
 * fixed-seed xorshift stream, so the sound is identical on every run. */
function noise(seconds, gainValue) {
  const ctx = ensureAudio();
  if (!ctx) return;
  try {
    const length = Math.floor(ctx.sampleRate * seconds);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let state = 0x9e3779b9;
    let last = 0;
    for (let i = 0; i < length; i++) {
      state ^= state << 13;
      state ^= state >>> 17;
      state ^= state << 5;
      const white = ((state >>> 0) / 4294967296) * 2 - 1;
      last = (last + 0.02 * white) / 1.02;
      data[i] = last * 3.2;
    }
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 900;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, ctx.currentTime);
    gain.gain.linearRampToValueAtTime(gainValue, ctx.currentTime + 0.15);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + seconds);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    source.start();
  } catch {
    // Sound is garnish: a failure must never stop the game.
  }
}

/** The thump of a boot on the ball, louder for a harder shot. */
export function playKick(power) {
  tone(150 + power * 60, 0.09, 'sine', 0.25 + power * 0.35);
}

/** A pass is a softer knock. */
export function playPass() {
  tone(210, 0.07, 'sine', 0.18);
}

/** The referee's whistle: one blast to start, three to end. */
export function playWhistle(kind) {
  if (kind === 'start') {
    tone(2350, 0.35, 'square', 0.12);
  } else if (kind === 'fulltime') {
    tone(2350, 0.25, 'square', 0.12);
    tone(2350, 0.25, 'square', 0.12, 0.3);
    tone(2350, 0.55, 'square', 0.12, 0.6);
  } else {
    tone(2350, 0.5, 'square', 0.12);
  }
}

/** The crowd erupts when the ball crosses the line. */
export function playCheer() {
  noise(1.6, 0.3);
  tone(660, 0.4, 'triangle', 0.08);
}
