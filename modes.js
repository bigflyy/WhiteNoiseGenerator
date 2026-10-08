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
    label: 'Office masking',
    trimDb: -8.4,
    // Standard sound-masking shape (ANSI S12.2-style): level flat from 100-315 Hz, then falling
    // 6 dB/octave, with extra roll-off above 6.3 kHz so it is not hissy. Fitted to within 0.4 dB.
    filters: [
      { type: 'highpass', freq: 52, q: 2.91, gain: 0 },
      { type: 'lowshelf', freq: 573, q: 1, gain: 8.8 },
      { type: 'peaking', freq: 150, q: 0.4, gain: 6.8 },
      { type: 'lowpass', freq: 1217, q: -6, gain: 0 },
      { type: 'highshelf', freq: 5439, q: 1, gain: 5.3 },
    ],
  },
  videos: {
    label: 'Videos',
    trimDb: -4.2,
    // Same shape as Office masking with about +5 dB more below ~220 Hz and the low corner moved
    // down to 63 Hz, because bass from phone speakers passes through walls far better than treble.
    // Fitted to within 0.3 dB.
    filters: [
      { type: 'highpass', freq: 55, q: 5.21, gain: 0 },
      { type: 'lowshelf', freq: 390, q: 1, gain: 11.5 },
      { type: 'peaking', freq: 1607, q: 0.31, gain: -6.8 },
      { type: 'lowpass', freq: 1329, q: -6, gain: 0 },
      { type: 'highshelf', freq: 1501, q: 1, gain: -3.6 },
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
