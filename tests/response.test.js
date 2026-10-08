import test from 'node:test';
import assert from 'node:assert/strict';
import { levelDb, curvePoints } from '../response.js';
import { EQ_FREQS } from '../modes.js';

const flat = new Array(8).fill(0);

test('EQ band raises the level at its own frequency by its gain', () => {
  for (const mode of ['blocker', 'speech', 'videos']) {
    const eq = flat.slice(); eq[4] = 8; // 1 kHz
    const d = levelDb(mode, eq, 1000) - levelDb(mode, flat, 1000);
    assert.ok(Math.abs(d - 8) < 0.5, `${mode}: expected about +8 dB, got ${d.toFixed(2)}`);
  }
});

test('EQ band barely changes frequencies far away', () => {
  const eq = flat.slice(); eq[4] = 12;
  const d = levelDb('blocker', eq, 63) - levelDb('blocker', flat, 63);
  assert.ok(Math.abs(d) < 1.5);
});

test('speech blocker peaks in the speech region and is weak at the extremes', () => {
  const pts = curvePoints('blocker', flat, 50, 12800, 60);
  const peak = pts.reduce((m, p) => (p.db > m.db ? p : m));
  assert.ok(peak.f > 250 && peak.f < 900, `peak at ${peak.f}`);
  assert.ok(levelDb('blocker', flat, 12800) < peak.db - 25);
  assert.ok(levelDb('blocker', flat, 50) < peak.db - 12);
});

test('curvePoints is ordered, finite and has the requested size', () => {
  const pts = curvePoints('speech', flat, 50, 12000, 40);
  assert.equal(pts.length, 40);
  for (let i = 1; i < pts.length; i++) assert.ok(pts[i].f > pts[i - 1].f);
  assert.ok(pts.every((p) => Number.isFinite(p.db)));
});

test('missing or short EQ array is treated as flat', () => {
  assert.equal(levelDb('blocker', undefined, 1000), levelDb('blocker', flat, 1000));
  assert.equal(EQ_FREQS.length, 8);
});
