import { makeNoiseBuffer, buildGraph } from '../audio.js';

const SR = 48000, SECS = 2;

function bandDb(x, fc) {
  // Average Goertzel power over 16 nearby bins to tame random-noise variance.
  let sum = 0;
  for (let k = 0; k < 16; k++) {
    const f = fc * (1 + k * 0.01);
    const w = (2 * Math.PI * f) / SR, c = 2 * Math.cos(w);
    let s1 = 0, s2 = 0;
    for (let i = 0; i < x.length; i++) { const s = x[i] + c * s1 - s2; s2 = s1; s1 = s; }
    sum += s1 * s1 + s2 * s2 - c * s1 * s2;
  }
  return 10 * Math.log10(sum / 16 + 1e-20);
}

async function render(modeId) {
  const ctx = new OfflineAudioContext(1, SR * SECS, SR);
  const buf = makeNoiseBuffer(ctx, 3);
  const g = buildGraph(ctx, ctx.destination, buf, modeId, new Array(8).fill(0));
  g.fade.gain.value = 1;
  const out = await ctx.startRendering();
  return out.getChannelData(0);
}

const results = {};
const checks = [];
for (const id of ['blocker', 'speech', 'videos']) {
  const x = await render(id);
  const peak = x.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
  const b = { f125: bandDb(x, 125), f1k: bandDb(x, 1000), f3k: bandDb(x, 3000), f12k: bandDb(x, 12000) };
  results[id] = { peak, ...b };
  checks.push([`${id} finite & non-silent & no clipping`, peak > 0.001 && peak < 1.0]);
  if (id === 'blocker') checks.push(['blocker: 1k >= 12k + 6dB', b.f1k - b.f12k >= 6]);
  if (id === 'speech') {
    checks.push(['speech: 1k >= 12k + 20dB', b.f1k - b.f12k >= 20]);
    checks.push(['speech: 3k >= 12k + 15dB', b.f3k - b.f12k >= 15]);
  }
  if (id === 'videos') checks.push(['videos: 125 >= 1k + 3dB', b.f125 - b.f1k >= 3]);
}
const failed = checks.filter(([, ok]) => !ok).map(([n]) => n);
window.__result = { results, failed };
document.getElementById('out').textContent = JSON.stringify(window.__result, null, 1);
