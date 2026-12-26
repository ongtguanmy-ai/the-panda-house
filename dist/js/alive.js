// What makes the pandas feel alive: springs for every joint, a mouth that follows the sound, eyes that follow a finger.
// Also the confetti. Nothing here ever waits for, or blocks, a tap.
import { ARMS, limbPath } from './scenes.js';
import { level } from './audio.js';

const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const r1 = (v) => Math.round(v * 10) / 10;
const some = (list) => list[Math.floor(Math.random() * list.length)];

// Hands for each pose: [shoulder x, y, hand x, y], far arm then near arm. `front` brings the far arm over the tummy.
const POSES = {
  ...Object.fromEntries(Object.entries(ARMS).map(([k, v]) => [k, v])),
  wave2: [[72, 172, 44, 92], [168, 170, 188, 214]],
  clapOut: [[72, 172, 74, 196], [170, 172, 172, 196]],
  clapIn: [[72, 172, 113, 188], [170, 172, 133, 188]],
  listen: [[70, 170, 52, 214], [176, 176, 212, 96]],
  think: [[70, 170, 52, 214], [170, 180, 146, 146]],
  crouch: [[70, 172, 34, 206], [170, 172, 210, 206]],
};
const FRONT = new Set(['clapOut', 'clapIn']);

let rigs = [];
let frame = 0;
let last = 0;
let finger = null; // where the child last touched, and until when it is interesting
let slow = 0, skip = false;

class Rig {
  constructor(el) {
    const q = (c) => [...el.querySelectorAll(`.${c}`)];
    this.el = el;
    [this.all] = q('r-all'); [this.body] = q('r-body'); [this.head] = q('r-head'); [this.shadow] = q('r-shadow'); [this.talk] = q('r-talk');
    this.eyes = q('r-eye'); this.pupils = q('r-pupil'); this.joys = q('r-joy'); this.ears = q('r-ear');
    this.arms = q('arm'); [this.farFront] = q('r-farfront');
    this.svg = el.closest('svg');
    this.whole = this.svg.classList.contains('panda'); // pictures hold things, so their arms stay put
    this.asleep = !this.eyes.length;
    this.rest = this.svg.dataset.arms || 'down';
    this.pose = this.rest;
    this.v = {}; this.x = { y: 0, tilt: 0, hx: 0, hy: 0, lean: 0, sq: 1, ex: 0, ey: 0, mouth: 0, ear: 0, spin: 0 };
    this.to = { tilt: 0, hy: 0, lean: 0, sq: 1 };
    this.hand = POSES[this.rest].flat();
    this.phase = Math.random() * 6;
    this.nextBlink = 0.8 + Math.random() * 3; this.nextFidget = 2 + Math.random() * 3;
    this.queue = []; this.t = 0; this.fall = 0; this.joy = 0;
  }

  spring(k, target, stiff, damp, dt) {
    const v = (this.v[k] ?? 0) + ((target - this.x[k]) * stiff - (this.v[k] ?? 0) * damp) * dt;
    this.v[k] = v;
    this.x[k] += v * dt;
  }

  // A short script: [seconds from now, what to do].
  play(script) { this.queue = script.map(([at, fn]) => [this.t + at, fn]); }
  relax() { this.pose = this.rest; this.to = { tilt: 0, hy: 0, lean: 0, sq: 1 }; }
  jump(speed) { this.fall = speed; this.up = true; this.to.sq = 1.1; }

  act(name) {
    if (this.asleep) return;
    this.relax();
    this.joy = 0;
    const crouch = [0, () => { this.to.sq = 0.8; this.pose = 'crouch'; }];
    const end = (at) => [at, () => this.relax()];
    const scripts = {
      jump: [crouch, [0.13, () => { this.jump(560); this.pose = 'up'; }], end(0.75)],
      flip: [crouch, [0.14, () => { this.jump(720); this.pose = 'up'; this.flip = this.t; }], [0.8, () => { this.joy = 0.7; }], end(1)],
      cheer: [crouch, [0.12, () => { this.jump(580); this.pose = 'up'; this.joy = 1.5; }], [0.68, () => { this.to.sq = 0.86; }], [0.76, () => { this.jump(440); }], [1.25, () => { this.to.sq = 1; }], end(1.6)],
      clap: [...[0, 1, 2, 3, 4, 5, 6].flatMap((i) => [[i * 0.17, () => { this.pose = 'clapOut'; this.to.hy = -3; }], [i * 0.17 + 0.085, () => { this.pose = 'clapIn'; this.to.hy = 4; }]]), end(1.3)],
      wave: [...[0, 1, 2].flatMap((i) => [[i * 0.36, () => { this.pose = 'wave'; this.to.tilt = -7; }], [i * 0.36 + 0.18, () => { this.pose = 'wave2'; }]]), end(1.15)],
      hmm: [[0, () => { this.pose = 'think'; this.to.tilt = 13; this.to.hy = 3; }], [0.55, () => { this.to.tilt = -8; }], end(1)],
      munch: [[0, () => { this.chew = this.t + 1.3; this.pose = 'mouth'; this.to.hy = 2; }], [1.3, () => { this.joy = 0.9; }], end(1.4)],
      open: [[0, () => { this.chew = -(this.t + 0.7); this.to.hy = -4; }], end(0.8)],
      listen: [[0, () => { this.pose = 'listen'; this.to.tilt = 12; this.to.lean = 5; }]],
      lookUp: [[0, () => { this.to.hy = -8; this.gaze = [0, -5, this.t + 0.7]; }], end(0.8)],
    };
    this.play(scripts[name] ?? []);
    if (name === 'clap') this.joy = 1.3;
  }

  tick(dt, busy) {
    this.t += dt;
    const { t, x } = this;
    while (this.queue.length && this.queue[0][0] <= t) this.queue.shift()[1]();
    const breath = Math.sin(t * (this.asleep ? 1.5 : 2.3) + this.phase);

    // Up in the air, then a landing with some weight in it.
    if (this.up) {
      this.fall -= 2300 * dt;
      x.y += this.fall * dt;
      if (x.y <= 0) { x.y = 0; this.up = false; this.to.sq = 1; this.v.sq = -Math.min(5, Math.abs(this.fall) / 110); this.v.hy = 130; this.fall = 0; }
    }
    if (this.flip !== undefined) {
      const f = Math.min(1, (t - this.flip) / 0.6);
      x.spin = 360 * (f * f * (3 - 2 * f));
      if (f >= 1) { this.flip = undefined; x.spin = 0; }
    }
    this.spring('sq', this.to.sq + breath * (this.asleep ? 0.03 : 0.013), 420, 20, dt);
    this.spring('lean', this.to.lean + (busy || this.asleep ? 0 : Math.sin(t * 0.8 + this.phase) * 1.4), 90, 12, dt);
    // The head trails the body, so it bobs a moment later.
    this.spring('tilt', this.to.tilt - (this.v.lean ?? 0) * 0.25, 120, 11, dt);
    this.spring('hy', this.to.hy + breath * -1.6 - (this.up ? this.fall * 0.012 : 0), 210, 15, dt);

    let say = this.speaks ? level() : 0;
    if (this.chew > t) say = Math.abs(Math.sin(t * 13)) * 0.75; else if (this.chew < 0 && -this.chew > t) say = 0.95;
    x.mouth += (say - x.mouth) * Math.min(1, dt * (say > x.mouth ? 34 : 18));
    if (!this.asleep) this.face(dt, busy);

    const sq = Math.max(0.7, Math.min(1.25, x.sq));
    this.all.setAttribute('transform', `translate(0 ${r1(-x.y)})${x.spin ? ` rotate(${r1(x.spin)} 122 160)` : ''}`);
    this.body.setAttribute('transform', `rotate(${r1(x.lean)} 122 268) translate(122 268) scale(${(1 / Math.sqrt(sq)).toFixed(3)} ${sq.toFixed(3)}) translate(-122 -268)`);
    this.head.setAttribute('transform', `translate(${r1(x.ex * 0.5)} ${r1(x.hy + x.ey * 0.4 - x.mouth * 3)}) rotate(${r1(x.tilt)} 122 142)`);
    if (this.shadow) this.shadow.setAttribute('transform', `translate(122 288) scale(${(1 - Math.min(0.5, x.y / 260)).toFixed(3)}) translate(-122 -288)`);
    if (this.talk) this.talk.setAttribute('transform', `translate(122 123) scale(${(0.75 + x.mouth * 0.3).toFixed(2)} ${x.mouth < 0.06 ? 0 : (0.2 + x.mouth * 0.9).toFixed(2)}) translate(-122 -123)`);

    if (this.whole && !this.asleep) {
      const want = POSES[this.pose].flat();
      const quick = Math.min(1, dt * 17);
      this.hand = this.hand.map((h, i) => h + (want[i] - h) * quick);
      const h = this.hand;
      const far = limbPath(h.slice(0, 4)); const over = FRONT.has(this.pose);
      this.arms[0].setAttribute('d', far); this.arms[1].setAttribute('d', limbPath(h.slice(4)));
      if (this.farFront) { this.farFront.setAttribute('d', far); this.farFront.style.display = over ? '' : 'none'; }
    }
  }

  face(dt, busy) {
    const { t, x } = this;
    this.joy = Math.max(0, this.joy - dt);
    let look = [0, 0];
    if (this.gaze && t < this.gaze[2]) look = this.gaze;
    else if (finger && performance.now() < finger.until) {
      if (!this.box || t > this.boxAt) { const b = this.svg.getBoundingClientRect(); this.box = [b.left + b.width * 0.49, b.top + b.height * 0.29, b.width]; this.boxAt = t + 0.5; }
      const dx = finger.x - this.box[0]; const dy = finger.y - this.box[1]; const d = Math.hypot(dx, dy) || 1; const far = Math.min(1, d / (this.box[2] * 0.6));
      look = [(dx / d) * 6 * far, (dy / d) * 5 * far];
    }
    this.spring('ex', look[0], 260, 24, dt);
    this.spring('ey', look[1], 260, 24, dt);
    if (t > this.nextBlink) { this.blink = t; this.nextBlink = t + (Math.random() < 0.2 ? 0.28 : 2 + Math.random() * 3.5); }
    const b = this.blink === undefined ? 1 : Math.min(1, Math.abs((t - this.blink) / 0.075 - 1));
    if (t > this.nextFidget) {
      this.nextFidget = t + 3 + Math.random() * 4;
      this.v.ear = 190;
      // Never glance about while a choice is on screen: it would look like a clue.
      if (!busy && !this.queue.length && this.pose === this.rest) { this.to.tilt = some([-6, 6, 0]); this.gaze = [some([-5, 5]), some([-2, 1]), t + 0.9]; this.queue = [[t + 1.1, () => this.relax()]]; }
    }
    this.spring('ear', 0, 330, 9, dt);
    const joy = this.joy > 0;
    this.eyes.forEach((e, i) => { const cx = i % 2 ? 150 : 94; e.style.display = joy ? 'none' : ''; e.setAttribute('transform', `translate(${cx} 86) scale(1 ${Math.max(0.08, b).toFixed(2)}) translate(${-cx} -86)`); });
    this.joys.forEach((e) => { e.style.display = joy ? '' : 'none'; });
    this.pupils.forEach((p) => p.setAttribute('transform', `translate(${r1(x.ex * 0.62)} ${r1(x.ey * 0.62)})`));
    this.ears.forEach((e, i) => e.setAttribute('transform', `rotate(${r1(x.ear * (i ? 1 : -1))} ${i ? '176 58' : '68 58'})`));
  }
}

function loop(now) {
  frame = rigs.length || bits.length ? requestAnimationFrame(loop) : 0;
  const gap = (now - last) / 1000;
  // A phone that can't keep up draws the pandas on every other frame and drops the passing extras.
  slow += (gap > 0.03 ? 1 : -0.5); slow = Math.max(0, Math.min(90, slow));
  if (slow > 60 && !skip) { skip = true; document.body.classList.add('lite'); }
  last = now;
  carry += gap;
  odd = !odd;
  if (skip && odd) return;
  const dt = Math.min(0.05, carry); carry = 0;
  const busy = !!document.querySelector('#app .stage:is(.find,.phrase,.play)');
  for (const r of rigs) { const n = Math.ceil(dt / 0.017); for (let i = 0; i < n; i++) { if (i < n - 1) r.quiet(dt / n); else r.tick(dt / n, busy); } }
  confetti(dt);
}
let carry = 0, odd = false;
// Springs need small steps; the in-between ones needn't touch the page.
Rig.prototype.quiet = function quiet(dt) {
  if (this.up) { this.fall -= 2300 * dt; this.x.y = Math.max(0.01, this.x.y + this.fall * dt); }
  this.t += dt;
  this.spring('sq', this.to.sq, 420, 20, dt); this.spring('tilt', this.to.tilt, 120, 11, dt); this.spring('hy', this.to.hy, 210, 15, dt); this.spring('ear', 0, 330, 9, dt);
};
const start = () => { if (!frame && !calm()) { last = performance.now(); frame = requestAnimationFrame(loop); } };

// Finds the pandas on a new screen. The one that speaks is the helper or, without one, the picture itself.
export function wake(app) {
  const before = rigs.find((r) => r.guide);
  rigs = calm() ? [] : [...app.querySelectorAll(':is(.guide,.door,.prize,.night,.thing) .r-rig')].map((el) => new Rig(el));
  const helper = rigs.find((r) => r.el.closest('.guide,.prize'));
  for (const r of rigs) r.speaks = helper ? r === helper : !r.el.closest('.door,.night');
  if (helper) {
    helper.guide = true;
    if (before && !before.queue.length) { helper.x = before.x; helper.v = before.v; helper.phase = before.phase; helper.t = before.t; helper.nextBlink = before.nextBlink; helper.nextFidget = before.nextFidget; if (before.whole) helper.hand = before.hand; helper.x.y = 0; helper.x.spin = 0; }
  }
  start();
}
export const act = (name) => rigs.filter((r) => r.guide).forEach((r) => r.act(name));
export const actAll = (name) => rigs.forEach((r, i) => setTimeout(() => r.act(name), i * 260));
export function lookAt(x, y) { finger = { x, y, until: performance.now() + 1300 }; for (const r of rigs) r.box = null; }

// ---------- confetti: paper that tumbles and flutters, drawn on one canvas ----------
const canvas = document.createElement('canvas');
const pen = canvas.getContext('2d');
let bits = [];
export const mountConfetti = (parent) => parent.append(canvas);
const PAINT = ['#d92b3a', '#f6c544', '#7cc55e', '#f28aa0', '#5cb8e8', '#ffffff'];
export function throwPaper(x, y, count, speed) {
  if (calm()) return;
  if (!bits.length) {
    const d = Math.min(2, devicePixelRatio || 1);
    canvas.width = innerWidth * d; canvas.height = innerHeight * d; pen.setTransform(d, 0, 0, d, 0, 0);
  }
  const big = count > 12;
  for (let i = 0; i < count && bits.length < 170; i++) {
    const a = big ? -Math.PI / 2 + (Math.random() - 0.5) * 2.3 : (i / count) * Math.PI * 2;
    const v = speed * (0.45 + Math.random() * 0.75);
    bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: Math.random() * 6, vr: (Math.random() - 0.5) * 14, f: Math.random() * 6, vf: 6 + Math.random() * 9, s: big ? 7 + Math.random() * 7 : 5 + Math.random() * 4, kind: i % 4, c: PAINT[i % PAINT.length], life: big ? 1.7 + Math.random() * 0.7 : 0.55, age: 0 });
  }
  start();
}
function confetti(dt) {
  if (!bits.length) return;
  pen.clearRect(0, 0, innerWidth, innerHeight);
  bits = bits.filter((b) => (b.age += dt) < b.life && b.y < innerHeight + 30);
  for (const b of bits) {
    const drag = Math.exp(-2.4 * dt);
    b.vx = b.vx * drag + Math.sin(b.f) * 26 * dt; b.vy = b.vy * drag + 620 * dt;
    b.x += b.vx * dt; b.y += b.vy * dt; b.r += b.vr * dt; b.f += b.vf * dt;
    pen.save();
    pen.globalAlpha = Math.min(1, (b.life - b.age) * 3.5);
    pen.translate(b.x, b.y); pen.rotate(b.r); pen.scale(1, b.kind === 3 ? 1 : 0.25 + Math.abs(Math.cos(b.f)) * 0.75);
    pen.fillStyle = b.c;
    pen.beginPath();
    if (b.kind === 3) for (let i = 0; i < 10; i++) { const q = b.s * (i % 2 ? 0.45 : 1); pen.lineTo(Math.sin(i * 0.628) * q, -Math.cos(i * 0.628) * q); }
    else if (b.kind === 2) pen.arc(0, 0, b.s * 0.6, 0, 7);
    else pen.rect(-b.s * 0.75, -b.s * 0.42, b.s * 1.5, b.s * 0.84);
    pen.fill();
    pen.restore();
  }
}
