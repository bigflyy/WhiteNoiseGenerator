import { makeNoiseBuffer, buildGraph } from '../audio.js';
import { levelDb } from '../response.js';

const SR = 48000, SECS = 2;

// Targets are 1/3-octave band levels in dB, compared after removing the overall level offset.
const FCS = [50,63,79,100,126,159,200,252,317,400,504,635,800,1008,1270,1600,2016,2540,3200,4032,5080,6400,8063,10159,12800];
const l2 = Math.log2;
function std(fc, low = 100) { // Office masking design curve
  let v = 0;
  if (fc < low) v += -6 * l2(low / fc);
  if (fc > 315) v += -6 * l2(fc / 315);
  if (fc > 6300) v += -4 * l2(fc / 6300);
  return v;
}
const REFERENCE = {50:-18.2,63:-15.3,79:-14.0,100:-11.0,126:-8.5,159:-6.1,200:-2.8,252:-0.8,317:-0.6,400:1.2,504:2.4,635:1.2,800:0.2,1008:0,1270:-2.1,1600:-5.7,2016:-8.6,2540:-11.6,3200:-15.0,4032:-17.1,5080:-19.9,6400:-24.3,8063:-27.8,10159:-32.2,12800:-39.4}; // measured from the reference recording
const TARGETS = {
  blocker: REFERENCE,
  speech: Object.fromEntries(FCS.map((fc) => [fc, std(fc)])),
  videos: Object.fromEntries(FCS.map((fc) => [fc, std(fc, 63) + 5 / (1 + Math.pow(fc / 220, 3))])),
};

function goertzelPower(x, f) {
  const w = (2 * Math.PI * f) / SR, c = 2 * Math.cos(w);
  let s1 = 0, s2 = 0;
  for (let i = 0; i < x.length; i++) { const s = x[i] + c * s1 - s2; s2 = s1; s1 = s; }
  return s1 * s1 + s2 * s2 - c * s1 * s2;
}
// Power in the 1/3-octave band around fc: mean PSD sampled at 24 log-spaced points, times bandwidth.
function bandPower(x, fc) {
  const lo = fc / Math.pow(2, 1 / 6), hi = fc * Math.pow(2, 1 / 6);
  let sum = 0;
  for (let k = 0; k < 24; k++) sum += goertzelPower(x, lo + ((hi - lo) * (k + 0.5)) / 24);
  return (sum / 24) * (hi - lo);
}
const db = (v) => 10 * Math.log10(v + 1e-20);
// Power per Hz (band power divided by bandwidth): flat for white noise.
const densityDb = (x, fc) => db(bandPower(x, fc)) - db(fc * (Math.pow(2, 1 / 6) - Math.pow(2, -1 / 6)));

async function render(modeId) {
  const ctx = new OfflineAudioContext(2, SR * SECS, SR);
  const buf = makeNoiseBuffer(ctx, 3);
  const g = buildGraph(ctx, ctx.destination, buf, modeId, new Array(8).fill(0));
  g.fade.gain.value = 1;
  const out = await ctx.startRendering();
  return [out.getChannelData(0), out.getChannelData(1)];
}
const rmsDb = (x) => 10 * Math.log10(x.reduce((a, v) => a + v * v, 0) / x.length);
const corr = (a, b) => { let ab = 0, aa = 0, bb = 0; for (let i = 0; i < a.length; i++) { ab += a[i] * b[i]; aa += a[i] * a[i]; bb += b[i] * b[i]; } return ab / Math.sqrt(aa * bb); };

const results = {}, checks = [];
for (const id of ['blocker', 'speech', 'videos']) {
  const [l, r] = await render(id);
  const peak = Math.max(l.reduce((m, v) => Math.max(m, Math.abs(v)), 0), r.reduce((m, v) => Math.max(m, Math.abs(v)), 0));
  const rms = rmsDb(l), c = corr(l, r);
  const bands = {};
  for (const fc of [125, 1000, 3000, 12000]) bands[fc] = densityDb(l, fc);
  results[id] = { peak, rms, corr: c, ...bands };
  checks.push([`${id}: non-silent, no clipping (peak ${peak.toFixed(2)})`, peak > 0.001 && peak < 1.0]);
  checks.push([`${id}: loudness about -22 dBFS (${rms.toFixed(1)})`, Math.abs(rms + 22) <= 1.5]);
  checks.push([`${id}: stereo correlation about 0.5 (${c.toFixed(2)})`, Math.abs(c - 0.5) <= 0.08]);
  const meas = FCS.map((fc) => db(bandPower(l, fc)));
  const calc = FCS.map((fc) => levelDb(id, null, fc));
  const target = FCS.map((fc) => TARGETS[id][fc]);
  const centered = (a) => { const o = a.reduce((x, y) => x + y, 0) / a.length; return a.map((v) => v - o); };
  const [M, C, T] = [meas, calc, target].map(centered);
  const rmse = (a, b) => Math.sqrt(a.reduce((s, v, i) => s + (v - b[i]) ** 2, 0) / a.length);
  const worst = FCS.reduce((w, fc, i) => (Math.abs(M[i] - T[i]) > Math.abs(w[1]) ? [fc, M[i] - T[i]] : w), [0, 0]);
  results[id].matchRmseDb = rmse(M, T); results[id].worst = worst; results[id].pictureRmseDb = rmse(M, C);
  checks.push([`${id} matches its target curve: RMS error ${rmse(M, T).toFixed(2)} dB <= 2.5`, rmse(M, T) <= 2.5]);
  checks.push([`${id}: worst band ${worst[0]} Hz off by ${worst[1].toFixed(1)} dB <= 5`, Math.abs(worst[1]) <= 5]);
  checks.push([`${id}: on-screen curve agrees with rendered audio (RMS ${rmse(M, C).toFixed(2)} dB <= 2.5)`, rmse(M, C) <= 2.5]);
}
const failed = checks.filter(([, ok]) => !ok).map(([n]) => n);
window.__result = { results, failed, checks: checks.map(([n, ok]) => `${ok ? 'PASS' : 'FAIL'} ${n}`) };
document.getElementById('out').textContent = JSON.stringify(window.__result, null, 1);
