export const EQ_FREQS = [63, 125, 250, 500, 1000, 2000, 4000, 8000];

// White noise is the source. Each mode shapes it with a biquad chain.
// trimDb levels every mode to about -22 dBFS RMS so switching modes does not jump in loudness.
export const MODES = {
  blocker: {
    label: 'Speech blocker',
    trimDb: -2.6,
    // Fitted to a measured recording of the reference sound (avg error 0.6 dB over 50 Hz-12.8 kHz).
    // Note: Web Audio treats Q of lowpass/highpass as dB.
    filters: [
      { type: 'highpass', freq: 51, q: 1.7, gain: 0 },
      { type: 'lowshelf', freq: 120, q: 1, gain: -6.5 },
      { type: 'peaking', freq: 349, q: 0.36, gain: 6.7 },
      { type: 'lowpass', freq: 2358, q: -2.83, gain: 0 },
      { type: 'highshelf', freq: 1501, q: 1, gain: -13.2 },
    ],
  },
  speech: {
    label: 'Speech-shaped',
    trimDb: -0.6,
    filters: [
      { type: 'highpass', freq: 100, q: 0.7, gain: 0 },
      { type: 'highshelf', freq: 900, q: 0.7, gain: -10 },
      { type: 'peaking', freq: 2500, q: 0.8, gain: 3 },
      { type: 'lowpass', freq: 6000, q: 0.7, gain: 0 },
    ],
  },
  videos: {
    label: 'Videos',
    trimDb: -9,
    filters: [
      { type: 'highpass', freq: 40, q: 0.7, gain: 0 },
      { type: 'lowshelf', freq: 250, q: 0.7, gain: 10 },
      { type: 'peaking', freq: 1500, q: 0.7, gain: 2 },
      { type: 'lowpass', freq: 7000, q: 0.7, gain: 0 },
    ],
  },
};

export const MODE_IDS = Object.keys(MODES);

export const dbToGain = (db) => Math.pow(10, db / 20);

export function volumeToGain(v) {
  const n = Number(v);
  const c = Number.isFinite(n) ? Math.min(1, Math.max(0, n)) : 0;
  return c * c;
}

export function clampEqGain(db) {
  const n = Number(db);
  if (!Number.isFinite(n)) return 0;
  return Math.min(12, Math.max(-12, n));
}
