import { MODES, EQ_FREQS, dbToGain, volumeToGain, clampEqGain } from './modes.js';

const FADE = 0.15; // seconds for mode crossfade / start / stop

// Stereo white noise. The two channels share a common component so their correlation is about 0.5,
// matching the reference (measured 0.51 at all frequencies); this gives the same wide, enveloping feel.
export const CHANNEL_CORRELATION = 0.5;
export function makeNoiseBuffer(ctx, seconds = 10) {
  const len = Math.floor(ctx.sampleRate * seconds);
  const buf = ctx.createBuffer(2, len, ctx.sampleRate);
  const l = buf.getChannelData(0), r = buf.getChannelData(1);
  const a = Math.sqrt(CHANNEL_CORRELATION), b = Math.sqrt(1 - CHANNEL_CORRELATION);
  for (let i = 0; i < len; i++) {
    const common = Math.random() - 0.5;
    l[i] = a * common + b * (Math.random() - 0.5);
    r[i] = a * common + b * (Math.random() - 0.5);
  }
  return buf;
}

export function buildGraph(ctx, destination, buffer, modeId, eqGains) {
  const mode = MODES[modeId];
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  source.loop = true;

  let node = source;
  for (const f of mode.filters) {
    const b = ctx.createBiquadFilter();
    b.type = f.type; b.frequency.value = f.freq; b.Q.value = f.q; b.gain.value = f.gain;
    node.connect(b); node = b;
  }
  const eq = EQ_FREQS.map((freq, i) => {
    const b = ctx.createBiquadFilter();
    b.type = 'peaking'; b.frequency.value = freq; b.Q.value = 1.4;
    b.gain.value = clampEqGain(eqGains[i]);
    node.connect(b); node = b;
    return b;
  });
  const trim = ctx.createGain();
  trim.gain.value = dbToGain(mode.trimDb);
  const fade = ctx.createGain();
  fade.gain.value = 0;
  node.connect(trim); trim.connect(fade); fade.connect(destination);
  source.start();
  return { source, fade, eq };
}

export function createEngine() {
  let ctx = null, buffer = null, master = null, graph = null;
  let modeId = 'blocker', volume = 0.4, eqByMode = {}, playing = false;

  const eqFor = (id) => eqByMode[id] || new Array(8).fill(0);

  function ensureCtx() {
    if (ctx) return;
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    buffer = makeNoiseBuffer(ctx, 10);
    master = ctx.createGain();
    master.gain.value = 0;
    master.connect(ctx.destination);
  }

  function setMasterTarget() {
    if (!ctx) return;
    master.gain.setTargetAtTime(playing ? volumeToGain(volume) : 0, ctx.currentTime, 0.03);
  }

  function retire(g) {
    g.fade.gain.setTargetAtTime(0, ctx.currentTime, FADE / 3);
    g.source.stop(ctx.currentTime + FADE * 2);
    setTimeout(() => { try { g.fade.disconnect(); } catch {} }, FADE * 2000 + 100);
  }

  function crossfadeTo(id) {
    const old = graph;
    graph = buildGraph(ctx, master, buffer, id, eqFor(id));
    graph.fade.gain.setTargetAtTime(1, ctx.currentTime, FADE / 3);
    if (old) retire(old);
  }

  return {
    get playing() { return playing; },
    get ctxState() { return ctx ? ctx.state : 'none'; },
    configure({ mode, vol, eq }) {
      if (mode) modeId = mode;
      if (typeof vol === 'number') volume = vol;
      if (eq) eqByMode = eq;
    },
    async start() {
      ensureCtx();
      playing = true;
      if (ctx.state !== 'running') await ctx.resume();
      if (!graph) crossfadeTo(modeId);
      setMasterTarget();
    },
    stop() {
      playing = false;
      setMasterTarget();
      if (graph && ctx) {
        const g = graph; graph = null;
        setTimeout(() => { retire(g); if (!playing) ctx.suspend(); }, 200);
      }
    },
    async ensureRunning() {
      if (playing && ctx && ctx.state !== 'running') {
        try { await ctx.resume(); } catch {}
      }
    },
    setMode(id) {
      modeId = id;
      if (playing && ctx) crossfadeTo(id);
    },
    setVolume(v) { volume = v; setMasterTarget(); },
    setEq(i, db) {
      const cur = eqFor(modeId).slice();
      cur[i] = clampEqGain(db);
      eqByMode[modeId] = cur;
      if (graph) graph.eq[i].gain.setTargetAtTime(cur[i], ctx.currentTime, 0.02);
    },
  };
}
