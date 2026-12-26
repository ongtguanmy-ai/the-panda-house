// Listens for a child's voice. The recording stays in memory and is never saved or sent.
import { context, recordingSession, hush } from './audio.js';

const OFF_KEY = 'mh1-mic-off';
let refused = false;
let live = null;

export const micOff = () => { try { return localStorage.getItem(OFF_KEY) === '1'; } catch { return false; } };
export const setMicOff = (off) => { try { localStorage.setItem(OFF_KEY, off ? '1' : '0'); } catch { /* private browsing */ } if (!off) refused = false; };
// Inside another page (the Claude preview) the microphone is never available, so don't ask.
const framed = (() => { try { return window.self !== window.top; } catch { return true; } })();
export const micReady = () => !framed && !refused && !micOff() && !!navigator.mediaDevices?.getUserMedia && 'MediaRecorder' in window;

export function stopMic() { live?.finish(true); }

// -> { ok, heard, buffer }. ok is false when there is no microphone to use.
export async function listen({ onLevel = () => {}, onLive = () => {}, maxMs = 3500, quietMs = 750, waitMs = 6000 } = {}) {
  const none = { ok: false, heard: false, buffer: null };
  if (!micReady() || live) return none;
  hush();
  let cancelled = false;
  let giveUp;
  const gaveUp = new Promise((r) => { giveUp = r; });
  const holder = { finish: () => { cancelled = true; giveUp(null); } };
  live = holder;
  recordingSession(true);
  let stream;
  try {
    const asked = navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
    // Some browsers never answer. Stop waiting on a second tap, or after 12 seconds.
    const timer = setTimeout(() => giveUp(null), 12000);
    stream = await Promise.race([asked, gaveUp]);
    clearTimeout(timer);
    if (!stream) {
      asked.then((late) => late.getTracks().forEach((t) => t.stop())).catch(() => {});
      if (!document.hidden) refused = true;
      live = null;
      recordingSession(false);
      return { ...none, cancelled };
    }
  } catch {
    refused = true;
    live = null;
    recordingSession(false);
    return none;
  }
  const release = () => { stream.getTracks().forEach((t) => t.stop()); recordingSession(false); live = null; };
  if (cancelled) { release(); return { ok: true, heard: false, buffer: null, cancelled }; }

  const ctx = context();
  let source, rec;
  const chunks = [];
  let heard = false;
  try {
    const type = ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm'].find((t) => MediaRecorder.isTypeSupported(t));
    rec = new MediaRecorder(stream, type ? { mimeType: type } : undefined);
    rec.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
    source = ctx.createMediaStreamSource(stream);
    const meter = ctx.createAnalyser();
    meter.fftSize = 1024;
    source.connect(meter);
    const data = new Float32Array(meter.fftSize);
    rec.start();
    onLive();
    await new Promise((resolve) => {
      const began = performance.now();
      let floor = 0.006, loudFor = 0, voiceAt = 0, lastLoud = 0, prev = began, timer;
      const finish = (stopped) => { clearInterval(timer); if (stopped) cancelled = true; resolve(); };
      holder.finish = finish;
      stream.getAudioTracks()[0].onended = () => finish(false);
      timer = setInterval(() => {
        const now = performance.now();
        const dt = now - prev;
        prev = now;
        meter.getFloatTimeDomainData(data);
        let sum = 0;
        for (const v of data) sum += v * v;
        const level = Math.sqrt(sum / data.length);
        const age = now - began;
        if (age < 250) { floor = Math.min(0.03, Math.max(floor, level)); return; }
        const loud = level > Math.max(0.014, floor * 2.2);
        onLevel(Math.min(1, level * 7));
        if (loud) { loudFor += dt; lastLoud = now; } else if (!heard) loudFor = Math.max(0, loudFor - dt / 2);
        if (!heard && loudFor > 120) { heard = true; voiceAt = now; }
        if (heard && (now - lastLoud > quietMs || now - voiceAt > maxMs)) finish(false);
        if (!heard && age > waitMs) finish(false);
      }, 40);
    });
  } catch {
    heard = false;
  }
  if (rec && rec.state !== 'inactive') await new Promise((r) => { rec.onstop = r; setTimeout(r, 800); try { rec.stop(); } catch { r(); } });
  try { source?.disconnect(); } catch { /* already gone */ }
  release();
  let buffer = null;
  if (heard && !cancelled && chunks.length) {
    try { buffer = await ctx.decodeAudioData(await new Blob(chunks, { type: rec.mimeType }).arrayBuffer()); } catch { /* play nothing back */ }
  }
  return { ok: true, heard, buffer, cancelled };
}
