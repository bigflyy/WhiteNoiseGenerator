import { curvePoints } from './response.js';

const F_MIN = 50, F_MAX = 11000;
const DB_TOP = 15, DB_BOTTOM = -45; // relative to the mode's own peak (no EQ)

// x position of frequency f, aligned so each EQ slider (63 Hz ... 8 kHz, one octave apart,
// 8 equal columns) sits directly under its own frequency.
const xOf = (f, w) => (w * (0.5 + Math.log2(f / 63) * (7 / Math.log2(8000 / 63)))) / 8;

export function drawCurve(canvas, modeId, eqGains) {
  const dpr = window.devicePixelRatio || 1;
  const w = canvas.clientWidth, h = canvas.clientHeight;
  if (!w || !h) return;
  if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
  }
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);
  const css = getComputedStyle(document.documentElement);
  const accent = css.getPropertyValue('--accent').trim(), line = css.getPropertyValue('--line').trim();
  const muted = css.getPropertyValue('--muted').trim();

  const base = curvePoints(modeId, null, F_MIN, F_MAX, 120);
  const peak = Math.max(...base.map((p) => p.db));
  const y = (db) => h * (1 - (db - peak - DB_BOTTOM) / (DB_TOP - DB_BOTTOM));

  ctx.lineWidth = 1; ctx.strokeStyle = line; ctx.fillStyle = muted; ctx.font = '11px system-ui, sans-serif';
  for (let d = -40; d <= 10; d += 10) {
    const yy = Math.round(y(peak + d)) + 0.5;
    ctx.beginPath(); ctx.moveTo(0, yy); ctx.lineTo(w, yy); ctx.stroke();
    if (d <= 0) ctx.fillText(`${d}`, 2, yy - 2);
  }

  const trace = (pts) => { ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(xOf(p.f, w), y(p.db)) : ctx.moveTo(xOf(p.f, w), y(p.db)))); };
  const cur = curvePoints(modeId, eqGains, F_MIN, F_MAX, 120);
  const edited = eqGains && eqGains.some((g) => g);
  if (edited) { // show the unedited shape for comparison
    ctx.setLineDash([4, 4]); ctx.strokeStyle = muted; ctx.lineWidth = 1.5; trace(base); ctx.stroke(); ctx.setLineDash([]);
  }
  trace(cur);
  ctx.lineTo(xOf(F_MAX, w), h); ctx.lineTo(xOf(F_MIN, w), h); ctx.closePath();
  ctx.globalAlpha = 0.18; ctx.fillStyle = accent; ctx.fill(); ctx.globalAlpha = 1;
  trace(cur); ctx.strokeStyle = accent; ctx.lineWidth = 2.5; ctx.lineJoin = 'round'; ctx.stroke();
}
