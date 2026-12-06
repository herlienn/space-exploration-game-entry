// Starlight Survey — sound, made from nothing: a few WebAudio oscillator
// bleeps (scan ping, discovery chime, warning, click). No sound files, no
// network, and everything is wrapped so a silent browser never breaks play.

/** A fresh audio state: not started until the first gesture. */
export function createAudio() {
  return { ctx: null, muted: false, hum: null, humGain: null };
}

/** Start the audio context (call from a user gesture). Safe to call twice. */
export function ensureAudio(audio) {
  if (audio.ctx || audio.muted) return;
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    audio.ctx = new Ctx();
  } catch {
    audio.ctx = null;
  }
}

/** Resume a suspended context (browsers suspend until a gesture). */
export function resumeAudio(audio) {
  if (audio.ctx && audio.ctx.state === 'suspended') {
    audio.ctx.resume().catch(() => {});
  }
}

/** One short tone: frequency slide, a little envelope, then silence. */
function blip(audio, freqFrom, freqTo, seconds, type, volume) {
  if (!audio.ctx || audio.muted) return;
  try {
    const t = audio.ctx.currentTime;
    const osc = audio.ctx.createOscillator();
    const gain = audio.ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freqFrom, t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(1, freqTo), t + seconds);
    gain.gain.setValueAtTime(volume || 0.12, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + seconds);
    osc.connect(gain);
    gain.connect(audio.ctx.destination);
    osc.start(t);
    osc.stop(t + seconds + 0.02);
  } catch {
    // Sound never breaks the game.
  }
}

/** The scanner's answer: a falling ping. */
export function playScan(audio) {
  blip(audio, 880, 220, 0.5, 'sine', 0.1);
}

/** A discovery landing: two rising notes. */
export function playDiscovery(audio) {
  blip(audio, 523, 523, 0.18, 'triangle', 0.12);
  setTimeout(() => blip(audio, 784, 784, 0.35, 'triangle', 0.12), 140);
}

/** A warning: a low buzz. */
export function playWarning(audio) {
  blip(audio, 180, 120, 0.35, 'square', 0.07);
}

/** A click: the shortest tick. */
export function playClick(audio) {
  blip(audio, 660, 660, 0.06, 'sine', 0.06);
}

/** The engine hum, tied to thrust (0 = silent). Starts on first use. */
export function setHum(audio, level) {
  if (!audio.ctx || audio.muted) return;
  try {
    if (!audio.hum) {
      const osc = audio.ctx.createOscillator();
      const gain = audio.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.value = 55;
      gain.gain.value = 0;
      osc.connect(gain);
      gain.connect(audio.ctx.destination);
      osc.start();
      audio.hum = osc;
      audio.humGain = gain;
    }
    audio.humGain.gain.setTargetAtTime(level * 0.05, audio.ctx.currentTime, 0.1);
  } catch {
    // Sound never breaks the game.
  }
}

/** Mute everything (and stop the hum). */
export function setMuted(audio, muted) {
  audio.muted = muted;
  if (muted && audio.humGain) {
    try {
      audio.humGain.gain.value = 0;
    } catch {
      // Ignore.
    }
  }
}
