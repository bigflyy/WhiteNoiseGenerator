import { MODE_IDS, EQ_FREQS, clampEqGain } from './modes.js';

const KEY = 'noise-state-v1';
export const DEFAULTS = Object.freeze({ mode: 'blocker', volume: 0.3, eq: {}, keepAwake: false });

const cloneDefaults = () => ({ ...DEFAULTS, eq: {} });

export function loadState(storage) {
  try {
    const raw = storage && storage.getItem(KEY);
    if (!raw) return cloneDefaults();
    const p = JSON.parse(raw);
    const out = cloneDefaults();
    if (MODE_IDS.includes(p.mode)) out.mode = p.mode;
    const v = Number(p.volume);
    if (Number.isFinite(v)) out.volume = Math.min(1, Math.max(0, v));
    if (p.eq && typeof p.eq === 'object') {
      for (const id of MODE_IDS) {
        if (Array.isArray(p.eq[id])) {
          out.eq[id] = EQ_FREQS.map((_, i) => clampEqGain(p.eq[id][i]));
        }
      }
    }
    out.keepAwake = p.keepAwake === true;
    return out;
  } catch {
    return cloneDefaults();
  }
}

export function saveState(storage, state) {
  try {
    storage.setItem(KEY, JSON.stringify(state));
  } catch {
    /* storage unavailable: app still works, just not persisted */
  }
}
