import { PACKS } from './packs.js';

// One audio context for everything. Clips are fetched whole and decoded, which works offline on iPhone.
let ctx = null;
let current = null;
let request = 0;
const cache = new Map();

const setSession = (type) => { try { if (navigator.audioSession) navigator.audioSession.type = type; } catch { /* older iPhones */ } };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// Must be called from a tap. "playback" keeps sound on when the iPhone's silent switch is on.
export function unlock() {
  setSession('playback');
  ctx ??= new (window.AudioContext || window.webkitAudioContext)();
  if (ctx.state !== 'running') ctx.resume().catch(() => {});
  return ctx;
}
export const context = () => ctx;
let micLive = false;
export const recordingSession = (on) => { micLive = on; setSession(on ? 'play-and-record' : 'playback'); };

// Newer clips travel in one file per room, so a room is a single download.
const packs = new Map();
const home = {};
for (const [pack, clips] of Object.entries(PACKS)) for (const name of Object.keys(clips)) home[name] = pack;
const getBytes = (url) => fetch(url).then((r) => { if (!r.ok) throw new Error(url); return r.arrayBuffer(); });
async function clipBytes(name) {
  const pack = home[name];
  if (!pack) return getBytes(`audio/${name}.mp3`);
  if (!packs.has(pack)) packs.set(pack, getBytes(`audio/${pack}.bin`).catch((e) => { packs.delete(pack); throw e; }));
  const [from, size] = PACKS[pack][name];
  return (await packs.get(pack)).slice(from, from + size);
}

async function buffer(name) {
  if (!cache.has(name)) {
    cache.set(name, clipBytes(name).then((b) => ctx.decodeAudioData(b)).catch(() => { cache.delete(name); return null; }));
  }
  return cache.get(name);
}
// How loud the voice is right now, 0 to 1. The panda's mouth follows it.
let ear = null;
const wave = new Uint8Array(512);
export function level() {
  if (!current || !ear) return 0;
  ear.getByteTimeDomainData(wave);
  let sum = 0;
  for (const v of wave) sum += ((v - 128) / 128) ** 2;
  return Math.min(1, Math.sqrt(sum / wave.length) * 4.5);
}
export const preload = (names) => { if (ctx) names.forEach(buffer); };

export function stop() {
  const c = current;
  current = null;
  if (c) { try { c.src.stop(); } catch { /* already stopped */ } c.done(false); }
}

// Resolves true when the clip has been heard, false if it was cut off or could not play.
// Tells the subtitles which Mandarin clip has just started, and when it stops.
let onSpeak = () => {};
export const whenSpeaking = (fn) => { onSpeak = fn; };
export async function playBuffer(buf, name = '') {
  stop();
  const mine = request;
  while (document.hidden) await new Promise((r) => document.addEventListener('visibilitychange', r, { once: true }));
  if (mine !== request) return false;
  if (!buf || !ctx) { await wait(700); return false; }
  if (ctx.state !== 'running') await Promise.race([ctx.resume().catch(() => {}), wait(800)]);
  if (mine !== request || micLive || document.hidden) return false;
  return new Promise((resolve) => {
    stop();
    const src = ctx.createBufferSource();
    src.buffer = buf;
    if (!ear) { ear = ctx.createAnalyser(); ear.fftSize = 512; ear.connect(ctx.destination); }
    src.connect(ear);
    let timer;
    const me = { src, done: (ok) => { clearTimeout(timer); if (current === me) current = null; if (name.startsWith('zh/')) onSpeak(null); resolve(ok); } };
    current = me;
    src.onended = () => me.done(true);
    timer = setTimeout(() => { try { src.stop(); } catch {} me.done(false); }, buf.duration * 1000 + 1500); // never leave the game stuck
    src.start();
    if (name.startsWith('zh/')) onSpeak(name.slice(3).replace('_slow', ''), buf.duration);
  });
}

export async function play(name) {
  const mine = ++request;
  stop();
  const buf = await Promise.race([buffer(name), wait(2500)]);
  if (mine !== request) return false; // something newer was asked for while this loaded
  return playBuffer(buf, name);
}
export const hush = () => { request++; stop(); };
export const zh = (id, slow) => play(`zh/${id}${slow ? '_slow' : ''}`);
export const en = (id) => play(`en/${id}`);
export const length = async (name) => (await Promise.race([buffer(name), wait(2500)]))?.duration ?? 0.8;

// Little sounds made on the spot, so a tap is answered at once with nothing to download.
function blip(freq, { to = freq, secs = 0.18, type = 'sine', gain = 0.12, at = 0 } = {}) {
  if (!ctx || ctx.state !== 'running' || micLive || document.hidden) return;
  const t = ctx.currentTime + at;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  o.frequency.exponentialRampToValueAtTime(to, t + secs);
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + secs);
  o.connect(g).connect(ctx.destination);
  o.start(t);
  o.stop(t + secs);
}
const SCALE = [262, 294, 330, 392, 440, 523, 587, 659, 784, 880]; // five-note scale: any order sounds nice
export const note = (across) => blip(SCALE[Math.max(0, Math.min(9, Math.floor(across * 10)))], { secs: 0.45, type: 'triangle', gain: 0.1 });
export const pop = () => blip(420, { to: 1100, secs: 0.09, gain: 0.14 });
export const boing = () => blip(300, { to: 160, secs: 0.22, type: 'triangle', gain: 0.12 });
export const crunch = () => [0, 1, 2, 3].forEach((i) => blip(190 + (i % 2) * 70, { to: 90, at: i * 0.2, secs: 0.09, type: 'square', gain: 0.05 }));
export const tada = () => [523, 659, 784, 1047].forEach((f, i) => blip(f, { at: i * 0.08, secs: 0.3, type: 'triangle', gain: 0.1 }));
