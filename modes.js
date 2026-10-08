export const EQ_FREQS = [63, 125, 250, 500, 1000, 2000, 4000, 8000];

// White noise is the source. Each mode shapes it with a biquad chain.
// Initial values are a starting point; tune by ear.
export const MODES = {
  blocker: {
    label: 'Speech blocker',
    trimDb: 0,
    filters: [
      { type: 'highpass', freq: 120, q: 0.7, gain: 0 },
      { type: 'lowpass', freq: 8000, q: 0.7, gain: 0 },
      { type: 'peaking', freq: 1800, q: 0.6, gain: 4 },
    ],
  },
  speech: {
    label: 'Speech-shaped',
    trimDb: 6,
    filters: [
      { type: 'highpass', freq: 100, q: 0.7, gain: 0 },
      { type: 'highshelf', freq: 900, q: 0.7, gain: -10 },
      { type: 'peaking', freq: 2500, q: 0.8, gain: 3 },
      { type: 'lowpass', freq: 6000, q: 0.7, gain: 0 },
    ],
  },
  videos: {
    label: 'Videos',
    trimDb: 0,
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
  return c * c * 0.5;
}

export function clampEqGain(db) {
  const n = Number(db);
  if (!Number.isFinite(n)) return 0;
  return Math.min(12, Math.max(-12, n));
}
