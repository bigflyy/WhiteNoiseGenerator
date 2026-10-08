import { MODES, EQ_FREQS, clampEqGain } from './modes.js';

// Frequency response of the filter chain, computed with the Web Audio BiquadFilter formulas
// (so the picture matches what you hear). The value returned is the "band level": response plus
// 10*log10(f), which is what a 1/3-octave analyzer shows for white-noise input.
const SR = 48000;

function coeffs(type, f, q, g) {
  const w0 = (2 * Math.PI * f) / SR, c = Math.cos(w0), s = Math.sin(w0), A = Math.pow(10, g / 40);
  let b0, b1, b2, a0, a1, a2;
  if (type === 'lowpass' || type === 'highpass') {
    const al = s / (2 * Math.pow(10, q / 20)); // Web Audio treats Q of lowpass/highpass as dB
    a0 = 1 + al; a1 = -2 * c; a2 = 1 - al;
    if (type === 'lowpass') { b0 = (1 - c) / 2; b1 = 1 - c; b2 = b0; } else { b0 = (1 + c) / 2; b1 = -(1 + c); b2 = b0; }
  } else if (type === 'peaking') {
    const al = s / (2 * q);
    b0 = 1 + al * A; b1 = -2 * c; b2 = 1 - al * A; a0 = 1 + al / A; a1 = -2 * c; a2 = 1 - al / A;
  } else { // shelves (slope S = 1)
    const al = (s / 2) * Math.SQRT2, t = 2 * Math.sqrt(A) * al;
    if (type === 'lowshelf') {
      b0 = A * (A + 1 - (A - 1) * c + t); b1 = 2 * A * (A - 1 - (A + 1) * c); b2 = A * (A + 1 - (A - 1) * c - t);
      a0 = A + 1 + (A - 1) * c + t; a1 = -2 * (A - 1 + (A + 1) * c); a2 = A + 1 + (A - 1) * c - t;
    } else {
      b0 = A * (A + 1 + (A - 1) * c + t); b1 = -2 * A * (A - 1 + (A + 1) * c); b2 = A * (A + 1 + (A - 1) * c - t);
      a0 = A + 1 - (A - 1) * c + t; a1 = 2 * (A - 1 - (A + 1) * c); a2 = A + 1 - (A - 1) * c - t;
    }
  }
  return [b0 / a0, b1 / a0, b2 / a0, a1 / a0, a2 / a0];
}

function magDb([b0, b1, b2, a1, a2], f) {
  const w = (2 * Math.PI * f) / SR;
  const c1 = Math.cos(w), s1 = Math.sin(w), c2 = Math.cos(2 * w), s2 = Math.sin(2 * w);
  const nr = b0 + b1 * c1 + b2 * c2, ni = -(b1 * s1 + b2 * s2);
  const dr = 1 + a1 * c1 + a2 * c2, di = -(a1 * s1 + a2 * s2);
  return 10 * Math.log10((nr * nr + ni * ni) / (dr * dr + di * di));
}

const modeCoeffs = {};
const coeffsFor = (modeId) =>
  (modeCoeffs[modeId] ||= MODES[modeId].filters.map((x) => coeffs(x.type, x.freq, x.q, x.gain)));

export function levelDb(modeId, eqGains, f) {
  let db = MODES[modeId].trimDb + 10 * Math.log10(f);
  for (const c of coeffsFor(modeId)) db += magDb(c, f);
  EQ_FREQS.forEach((fc, i) => {
    const g = clampEqGain(eqGains && eqGains[i]);
    if (g !== 0) db += magDb(coeffs('peaking', fc, 1.4, g), f);
  });
  return db;
}

export function curvePoints(modeId, eqGains, fMin, fMax, n) {
  const pts = [];
  for (let i = 0; i < n; i++) {
    const f = fMin * Math.pow(fMax / fMin, i / (n - 1));
    pts.push({ f, db: levelDb(modeId, eqGains, f) });
  }
  return pts;
}
