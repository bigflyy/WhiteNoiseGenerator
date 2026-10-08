import test from 'node:test';
import assert from 'node:assert/strict';
import { EQ_FREQS, MODES, MODE_IDS, dbToGain, volumeToGain, clampEqGain } from '../modes.js';

const VALID = ['lowpass','highpass','lowshelf','highshelf','peaking','bandpass','notch'];

test('three modes exist with valid filters', () => {
  assert.deepEqual(MODE_IDS, ['blocker', 'speech', 'videos']);
  for (const id of MODE_IDS) {
    const m = MODES[id];
    assert.ok(m.label.length > 0);
    assert.ok(m.filters.length > 0);
    for (const f of m.filters) {
      assert.ok(VALID.includes(f.type), `${id}: bad type ${f.type}`);
      assert.ok(f.freq >= 20 && f.freq <= 20000);
      assert.ok(Number.isFinite(f.q));
      if (f.type === 'peaking') assert.ok(f.q > 0);
      assert.ok(Number.isFinite(f.gain));
    }
  }
});

test('EQ has 8 ascending bands', () => {
  assert.equal(EQ_FREQS.length, 8);
  for (let i = 1; i < 8; i++) assert.ok(EQ_FREQS[i] > EQ_FREQS[i - 1]);
});

test('dbToGain', () => {
  assert.equal(dbToGain(0), 1);
  assert.ok(Math.abs(dbToGain(-6.0206) - 0.5) < 1e-3);
});

test('volumeToGain is silent at 0, capped at 1, monotonic, NaN-safe', () => {
  assert.equal(volumeToGain(0), 0);
  assert.equal(volumeToGain(1), 1);
  assert.equal(volumeToGain(5), 1);
  assert.equal(volumeToGain(-1), 0);
  assert.equal(volumeToGain(NaN), 0);
  assert.equal(volumeToGain('abc'), 0);
  assert.ok(volumeToGain(0.6) > volumeToGain(0.4));
});

test('clampEqGain clamps to +-12 and handles NaN', () => {
  assert.equal(clampEqGain(20), 12);
  assert.equal(clampEqGain(-20), -12);
  assert.equal(clampEqGain(3.5), 3.5);
  assert.equal(clampEqGain(NaN), 0);
});
