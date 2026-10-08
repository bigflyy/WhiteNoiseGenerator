import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULTS, loadState, saveState } from '../state.js';

const mem = (init = {}) => {
  const d = { ...init };
  return { getItem: (k) => (k in d ? d[k] : null), setItem: (k, v) => { d[k] = String(v); }, _d: d };
};

test('empty storage gives defaults', () => {
  assert.deepEqual(loadState(mem()), DEFAULTS);
});

test('corrupt JSON gives defaults', () => {
  assert.deepEqual(loadState(mem({ 'noise-state-v1': '{not json' })), DEFAULTS);
});

test('invalid fields are repaired, valid kept', () => {
  const s = loadState(mem({ 'noise-state-v1': JSON.stringify({
    mode: 'nope', volume: 7, eq: { speech: [1, 2, 'x', 99, 0, 0, 0] }, keepAwake: 'yes',
  }) }));
  assert.equal(s.mode, DEFAULTS.mode);
  assert.equal(s.volume, 1);
  assert.equal(s.eq.speech.length, 8);
  assert.equal(s.eq.speech[2], 0);
  assert.equal(s.eq.speech[3], 12);
  assert.equal(s.keepAwake, false);
});

test('save then load round-trips', () => {
  const st = mem();
  saveState(st, { ...DEFAULTS, mode: 'videos', volume: 0.7 });
  const s = loadState(st);
  assert.equal(s.mode, 'videos');
  assert.equal(s.volume, 0.7);
});

test('throwing storage never crashes', () => {
  const bad = { getItem() { throw new Error('blocked'); }, setItem() { throw new Error('blocked'); } };
  assert.deepEqual(loadState(bad), DEFAULTS);
  assert.doesNotThrow(() => saveState(bad, DEFAULTS));
  assert.deepEqual(loadState(null), DEFAULTS);
});
