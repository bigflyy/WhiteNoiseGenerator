import { createEngine } from './audio.js';
import { MODES, MODE_IDS, EQ_FREQS } from './modes.js';
import { loadState, saveState } from './state.js';
import { drawCurve } from './curve.js';

const $ = (id) => document.getElementById(id);
const store = (() => { try { return window.localStorage; } catch { return null; } })();
const state = loadState(store);
const engine = createEngine();
engine.configure({ mode: state.mode, vol: state.volume, eq: state.eq });

const persist = () => saveState(store, state);
const PLAY = 'M8 5v14l11-7z', PAUSE = 'M6 5h4v14H6zM14 5h4v14h-4z';

// A silent looping <audio> element makes Android Chrome treat the page as media:
// keeps playback alive with the screen off and shows a notification with controls.
let keepalive = null;
function silentWavUrl() {
  const sr = 8000, n = sr, buf = new ArrayBuffer(44 + n), v = new DataView(buf);
  const w = (o, s) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  w(0, 'RIFF'); v.setUint32(4, 36 + n, true); w(8, 'WAVEfmt ');
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, sr, true); v.setUint32(28, sr, true); v.setUint16(32, 1, true);
  v.setUint16(34, 8, true); w(36, 'data'); v.setUint32(40, n, true);
  new Uint8Array(buf, 44).fill(128);
  return URL.createObjectURL(new Blob([buf], { type: 'audio/wav' }));
}

let wakeLock = null;
async function syncWakeLock() {
  try {
    if (state.keepAwake && engine.playing && 'wakeLock' in navigator) {
      if (!wakeLock) {
        wakeLock = await navigator.wakeLock.request('screen');
        wakeLock.addEventListener('release', () => { wakeLock = null; });
      }
    } else if (wakeLock) { await wakeLock.release(); wakeLock = null; }
  } catch { /* not supported or denied: ignore */ }
}

function renderPlay() {
  const on = engine.playing;
  $('play').setAttribute('aria-pressed', String(on));
  $('play').setAttribute('aria-label', on ? 'Pause' : 'Play');
  $('play-icon').setAttribute('d', on ? PAUSE : PLAY);
  if ('mediaSession' in navigator) navigator.mediaSession.playbackState = on ? 'playing' : 'paused';
}

async function play() {
  await engine.start();
  if (!keepalive) { keepalive = new Audio(silentWavUrl()); keepalive.loop = true; }
  keepalive.play().catch(() => {});
  renderPlay(); syncWakeLock();
}
function pause() {
  engine.stop();
  if (keepalive) keepalive.pause();
  renderPlay(); syncWakeLock();
}

function renderModes() {
  const box = $('modes'); box.textContent = '';
  for (const id of MODE_IDS) {
    const b = document.createElement('button');
    b.type = 'button'; b.setAttribute('role', 'radio');
    b.setAttribute('aria-checked', String(id === state.mode));
    b.textContent = MODES[id].label;
    b.addEventListener('click', () => {
      state.mode = id; engine.setMode(id); persist(); renderModes(); renderEq();
    });
    box.appendChild(b);
  }
}

const redrawCurve = () => drawCurve($('curve'), state.mode, state.eq[state.mode]);

function renderEq() {
  const box = $('eq'); box.textContent = '';
  const gains = state.eq[state.mode] || new Array(8).fill(0);
  EQ_FREQS.forEach((f, i) => {
    const l = document.createElement('label');
    const inp = document.createElement('input');
    inp.type = 'range'; inp.min = -12; inp.max = 12; inp.step = 0.5; inp.value = gains[i];
    inp.setAttribute('aria-label', `${f} Hz`);
    inp.addEventListener('input', () => {
      engine.setEq(i, Number(inp.value));
      persist(); redrawCurve();
    });
    const t = document.createElement('span');
    t.textContent = f >= 1000 ? `${f / 1000}k` : String(f);
    l.append(inp, t); box.appendChild(l);
  });
  redrawCurve();
}

$('play').addEventListener('click', () => (engine.playing ? pause() : play()));
$('volume').value = state.volume;
$('volume').addEventListener('input', (e) => {
  state.volume = Number(e.target.value); engine.setVolume(state.volume); persist();
});
$('reset-eq').addEventListener('click', () => {
  EQ_FREQS.forEach((_, i) => engine.setEq(i, 0));
  persist(); renderEq();
});
$('tune').addEventListener('toggle', redrawCurve);
window.addEventListener('resize', redrawCurve);
window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', redrawCurve);
$('keep-awake').checked = state.keepAwake;
$('keep-awake').addEventListener('change', (e) => { state.keepAwake = e.target.checked; persist(); syncWakeLock(); });

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') { engine.ensureRunning(); syncWakeLock(); }
});

if ('mediaSession' in navigator) {
  navigator.mediaSession.metadata = new MediaMetadata({ title: 'Noise Shield', artist: 'Speech blocker' });
  navigator.mediaSession.setActionHandler('play', play);
  navigator.mediaSession.setActionHandler('pause', pause);
}

if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});

renderModes(); renderEq(); renderPlay();
