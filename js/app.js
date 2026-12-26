import { WORDS, word, HELPERS, PHRASES, PRAISE, RIDDLES, CHART, ROOMS, PLAYS, ASKS, NUMBERS, SHOP } from './words.js';
import { readState, startVisit, meet, mark, stick, nextRoom, purse, buy } from './session.js';
import * as sound from './audio.js';
import { listen, stopMic, micReady } from './record.js';
import { panda, picture, scene, parcel, hatFor, starIcon, hand, toneLine, NOD, bush, life, dinner, coinIcon, lock, book, paw } from './scenes.js';
import { wake, act, actAll, lookAt, throwPaper, mountConfetti } from './alive.js';

const app = document.getElementById('app');
const $ = (sel, el = app) => el.querySelector(sel);
const $$ = (sel, el = app) => [...el.querySelectorAll(sel)];
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
const HOUSE = '<svg viewBox="0 0 60 60" aria-hidden="true"><path d="M6 30 L30 8 L54 30 V54 H6Z" fill="#fff" stroke="#1b2f6b" stroke-width="4" stroke-linejoin="round"/><path d="M23 54V38q7 -8 14 0v16z" fill="#d92b3a"/></svg>';
const MIC = '<svg viewBox="0 0 60 60" aria-hidden="true"><rect x="21" y="5" width="18" height="31" rx="9" fill="#fff"/><path d="M12 28q0 18 18 18t18 -18M30 46v9M20 55h20" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round"/></svg>';

const memory = {
  get: (k) => { try { return localStorage.getItem(k); } catch { return null; } },
  set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* private browsing: play on, nothing kept */ } },
};
const kept = {}; // stands in for storage when the browser will not keep anything
const load = (door) => readState(memory.get(`mh1-${door}`) ?? kept[door] ?? null);
let door = 'small';
let state = null;
let run = 0; // goes up whenever the screen changes, so old sounds and timers know to stop
const save = () => { const s = JSON.stringify(state); kept[door] = s; memory.set(`mh1-${door}`, s); };

// ---------- the "nobody has touched anything" nudge ----------
let idleTimer, idleFn = null, idleLeft = 0;
function idle(fn) { idleFn = fn; idleLeft = 3; resetIdle(); }
function resetIdle() {
  clearTimeout(idleTimer);
  if (idleFn && idleLeft > 0) idleTimer = setTimeout(() => { idleLeft--; idleFn?.(); resetIdle(); }, 5000);
}
// ---------- every tap is answered, whatever else is going on ----------
const fx = document.createElement('div');
fx.id = 'fx';
document.body.append(fx);
mountConfetti(fx);
const burst = (x, y, count = 7, reach = 60) => throwPaper(x, y, count, count > 12 ? 330 + reach * 2.6 : 210);
// A star flies up to the counter. It lives above the page, so the next screen never waits for it.
function flyStar(purse) {
  if (calm()) return;
  const [x, y] = middle(purse);
  const s = document.createElement('i');
  s.className = 'flying';
  s.innerHTML = starIcon;
  fx.append(s);
  s.animate([{ transform: `translate(${innerWidth / 2}px,${innerHeight * 0.55}px) translate(-50%,-50%) scale(.4)` }, { transform: `translate(${innerWidth / 2}px,${innerHeight * 0.45}px) translate(-50%,-50%) scale(2.6) rotate(140deg)`, offset: 0.35 }, { transform: `translate(${x}px,${y}px) translate(-50%,-50%) scale(.8) rotate(360deg)` }], { duration: 850, easing: 'ease-in-out' }).onfinish = () => {
    s.remove();
    const now = $('.purse');
    if (!now) return;
    burst(...middle(now), 8);
    now.animate([{ scale: 1 }, { scale: '1.28 .8' }, { scale: '.92 1.12' }, { scale: 1 }], { duration: 420, easing: 'ease-out' });
  };
}
const middle = (el) => { const r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
function party(el) { sound.tada(); burst(...middle(el), 54, 170); }
function squash(el) {
  if (!calm()) el.animate([{ scale: 1 }, { scale: '1.12 .84' }, { scale: '.93 1.1' }, { scale: 1 }], { duration: 380, easing: 'ease-out' });
}
addEventListener('pointerdown', (e) => {
  idleLeft = 3;
  resetIdle();
  touch = [e.clientX, e.clientY];
  lookAt(...touch);
  burst(...touch);
  const hit = e.target.closest?.('button,.squash');
  if (hit) { squash(hit); sound.pop(); } else sound.note(e.clientX / innerWidth);
});
// Waits for something, unless the child taps to get on with it. The first half second
// can't be skipped, so even a child tapping madly hears each word.
function orTap(waiting) {
  const off = new AbortController();
  const from = performance.now() + 500;
  return Promise.race([waiting.then(() => false), new Promise((r) => addEventListener('pointerdown', () => { if (performance.now() > from) r(true); }, { signal: off.signal }))])
    .finally(() => off.abort());
}

// ---------- going from one place to another ----------
let touch = [innerWidth / 2, innerHeight / 2]; // where the last tap was: the next room opens from there
let where = null;
const old = document.createElement('div');
old.id = 'old';
document.body.append(old);
// Staying in the same room keeps its background running. A new room opens like a spyglass over the old one.
// The new screen can be tapped as soon as it opens, so nobody ever waits for the effect.
function show(place, backdrop, html) {
  const moved = where !== place;
  where = place;
  if (moved) {
    if (app.childElementCount && !calm()) {
      old.replaceChildren(...app.childNodes);
      const [x, y] = touch;
      const reach = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y)) + 20;
      const open = app.animate([{ clipPath: `circle(${Math.round(reach * 0.12)}px at ${x}px ${y}px)` }, { clipPath: `circle(${Math.round(reach)}px at ${x}px ${y}px)` }], { duration: 480, easing: 'cubic-bezier(.5,0,.3,1)' });
      open.onfinish = () => { if (where === place) old.replaceChildren(); };
    }
    app.innerHTML = `<div class="place">${backdrop}</div>${html}`;
  } else {
    [...app.children].slice(1).forEach((x) => x.remove());
    app.insertAdjacentHTML('beforeend', html);
  }
  wake(app);
  if (calm()) return;
  // Things bounce in one after another. This uses scale and translate, so it never fights the other movements.
  const bounce = (el, i, delay = 0) => el.animate([{ scale: 0.3, opacity: 0 }, { scale: '1.1 .93', opacity: 1, offset: 0.55 }, { scale: '.96 1.04', offset: 0.78 }, { scale: 1, opacity: 1 }], { duration: 430, delay: delay + i * 75, easing: 'ease-out', fill: 'backwards' });
  $$('.plate,.sticker,.bit,.room,.solo .thing,.wait').forEach((el, i) => bounce(el, i, moved ? 120 : 0));
  $$('.board>div').forEach((el) => el.animate([{ translate: '0 -130%' }, { translate: '0 9%', offset: 0.65 }, { translate: 0 }], { duration: 420, easing: 'ease-out' }));
  if (moved) $$('.guide').forEach((el) => el.animate([{ translate: '-150% 0' }, { translate: 0 }], { duration: 460, delay: 120, easing: 'cubic-bezier(.2,.9,.3,1.15)', fill: 'backwards' }));
}

function leave() {
  run++;
  clearInterval(waving);
  idleFn = null;
  clearTimeout(idleTimer);
  stopMic();
  sound.hush();
}

// ---------- home ----------
let waving;
function home() {
  leave();
  const last = memory.get('mh1-door');
  const doorArt = (who, colour, d) => `<svg viewBox="0 0 170 270"><path d="M0 270V80Q0 0 85 0T170 80V270Z" fill="#fff"/><path d="M12 270V82Q12 12 85 12T158 82V270Z" fill="#f9d978"/><g class="leaf"><path d="M12 270V82Q12 12 85 12T158 82V270Z" fill="${colour}"/><path d="M28 120V84Q32 28 85 28T142 84V120ZM28 136H142V254H28Z" fill="none" stroke="#fff" stroke-opacity=".7" stroke-width="5"/>${nameOf(d) ? '' : paw}</g></svg>${nameOf(d) ? `<span class="name">${safe(nameOf(d))}</span>` : ''}${panda({ who, arms: 'wave', hat: hatFor(load(d).prizes), wear: wearing(load(d)) })}`;
  const saved = { small: load('small'), big: load('big') };
  const row = (d) => `<div class="mine mine-${d}"><button data-den="${d}" aria-label="Panda's room: ${purse(saved[d])} stars to spend">${starIcon}<b>${purse(saved[d])}</b><span>My room</span></button><button data-album="${d}" aria-label="Sticker book: ${Object.keys(saved[d].album).length} stickers">${book}<b>${Object.keys(saved[d].album).length}</b><span>Stickers</span></button></div>`;
  show('home', scene.door() + life('door'), `<div class="home"><h1>The Panda House</h1>
    <div class="doors"><div class="child"><button class="door small${last === 'small' ? ' last' : ''}" data-door="small" aria-label="Little one's door: pictures and sound">${doorArt('meimei', '#d95c78', 'small')}</button>${row('small')}</div>
    <div class="child"><button class="door big${last === 'big' ? ' last' : ''}" data-door="big" aria-label="Big one's door: words, phrases and characters">${doorArt('gege', '#1f8a86', 'big')}</button>${row('big')}</div></div>
    <div class="foot"><span id="offline" hidden>Ready to play without internet</span><button class="grown" aria-label="Grown-ups: press and hold">${lock}Grown-ups: hold</button></div></div>`);
  waving = setInterval(() => { if (where === 'home' && !document.hidden) actAll('wave'); }, 6500);
  setTimeout(() => { if (where === 'home') actAll('wave'); }, 700);
  $$('.door').forEach((b) => b.addEventListener('click', () => enter(b)));
  $$('[data-den]').forEach((b) => b.addEventListener('click', () => { open(b.dataset.den); den(); }));
  $$('[data-album]').forEach((b) => b.addEventListener('click', () => { open(b.dataset.album); album(); }));
  const grown = $('.grown');
  let held;
  const letGo = () => { clearTimeout(held); grown.classList.remove('held'); };
  const press = () => { letGo(); grown.classList.add('held'); held = setTimeout(() => { location.href = 'check.html'; }, 1500); };
  grown.addEventListener('pointerdown', press);
  for (const e of ['pointerup', 'pointerleave', 'pointercancel', 'blur', 'keyup']) grown.addEventListener(e, letGo);
  grown.addEventListener('keydown', (e) => { if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) press(); });
  grown.addEventListener('contextmenu', (e) => e.preventDefault());
  showOffline();
}

const nameOf = (d) => (memory.get(`mh1-name-${d}`) ?? '').trim().slice(0, 12);
const safe = (text) => text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const wearing = (s) => Object.fromEntries(s.wear.map((id) => [id, true]));
function open(d) { sound.unlock(); door = d; state = load(d); }

async function enter(button) {
  if (button.classList.contains('opening')) return;
  sound.unlock();
  door = button.dataset.door;
  button.classList.add('opening');
  memory.set('mh1-door', door);
  state = load(door);
  const firstEver = state.visit === 0;
  const resume = state.plan && !state.place; // the first visit has no room, so it just carries on
  const mine = run;
  await pause(380);
  if (mine !== run) return;
  if (firstEver || resume) begin(null, firstEver); else rooms();
}

// Carries on with the room's unfinished visit, or plans a new one.
function begin(place, firstEver = false) {
  if (!state.plan || (place && state.place !== place)) { state = startVisit(state, door, Math.random, place); save(); }
  const ids = [...new Set(state.plan.flatMap((t) => [t.id, ...(t.choices ?? [])]))].filter((id) => word(id) || id?.startsWith('p_'));
  sound.preload([...ids.map((id) => `zh/${id}`), ...['welcome', 'meet', 'find', 'say', 'pop', 'peek', 'catch', 'hooray', 'wow', 'youdidit', 'sticker', `r_${state.plan.find((t) => t.type === 'riddle')?.id ?? 'mama'}`].map((id) => `en/${id}`), 'zh/zhenbang', ...state.plan.filter((t) => t.type === 'play').flatMap(playClips)]);
  step(firstEver);
}

// The map: twelve rooms, six at a time. Each dot is a word, gold once it has been met.
const PAGE = 6;
const pageOf = (id) => Math.max(0, Math.floor(ROOMS.findIndex((r) => r.id === id) / PAGE));
function rooms(page = pageOf(nextRoom(state, door) ?? state.place)) {
  leave();
  const go = nextRoom(state, door);
  const other = page ? 0 : 1;
  const six = ROOMS.slice(page * PAGE, (page + 1) * PAGE);
  const arrow = `<svg viewBox="0 0 40 52" aria-hidden="true"><path d="${page ? 'M30 8 L10 26 L30 44' : 'M10 8 L30 26 L10 44'}" fill="none" stroke="#1b2f6b" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  const sign = `<svg viewBox="0 0 76 60" aria-hidden="true"><path d="M2 28 L16 6 H60 L74 28Z" fill="${other ? '#1f8a86' : '#d92b3a'}"/><path d="M8 28H68V56H8Z" fill="#fff" stroke="#1b2f6b" stroke-width="4"/>${[[16, '#2a78c8'], [33, '#f6c544'], [50, '#3b9a4a']].map(([x, c]) => `<rect x="${x}" y="35" width="11" height="14" fill="${c}"/>`).join('')}</svg>`;
  show(`map${page}`, scene.garden() + life('garden'), `<div class="visit map"><div class="top"><button class="go-home" aria-label="Back to the house">${HOUSE}</button></div>
    <div class="villa${page ? ' street' : ''}"><svg class="roof" viewBox="0 0 400 74" preserveAspectRatio="none" aria-hidden="true"><path d="M0 74 L46 8 H354 L400 74Z" fill="#d92b3a"/><path d="M20 46H380M36 24H364" stroke="#a81c29" stroke-width="4"/></svg>
    <div class="rooms">${six.map((r) => {
    const all = WORDS.filter((w) => w.place === r.id);
    const met = all.filter((w) => state.seen[w.id]).length;
    return `<button class="room room-${r.id}" data-room="${r.id}" aria-label="${r.en}: ${met} of ${all.length} words">${picture(r.sign)}${door === 'big' ? `<b>${r.en}</b>` : ''}<span class="dots">${all.map((_, i) => `<i class="${i < met ? 'on' : ''}"></i>`).join('')}</span>${r.id === go ? hand : ''}</button>`;
  }).join('')}</div></div><button class="flip" aria-label="More rooms">${page ? arrow + sign : sign + arrow}${go && pageOf(go) !== page ? hand : ''}</button></div>`);
  $('.go-home').addEventListener('click', home);
  $('.flip').addEventListener('click', () => rooms(other));
  const mine = run;
  let chosen = false;
  $$('.room').forEach((b) => b.addEventListener('click', async () => {
    if (chosen) return;
    chosen = true;
    b.classList.add('chosen');
    await pause(300);
    if (mine === run) begin(b.dataset.room);
  }));
}

// ---------- a visit ----------
const placeOf = (t) => (t.type === 'phrase' ? word(PHRASES.find((p) => p.id === t.id).tiles.at(-1))?.place : word(t.id)?.place) ?? 'door';

function screen(kind, place, board = '', stage = '', controls = '') {
  leave();
  show(place, scene[place]() + life(place), `<div class="visit ${kind} in-${place}">
    <div class="top"><button class="go-home" aria-label="Back to the house">${HOUSE}</button><div class="bubbles" role="img" aria-label="Step ${state.step + 1} of ${state.plan.length}">${state.plan.map((_, i) => `<i class="${i < state.step ? 'on' : i === state.step ? 'now' : ''}"></i>`).join('')}</div><div class="purse" role="img" aria-label="${purse(state)} stars">${starIcon}<b>${purse(state)}</b></div></div>
    <div class="board">${board ? `<div>${board}</div>` : ''}</div><div class="stage ${kind}">${stage}</div><div class="controls">${controls}</div></div>`);
  $('.go-home').addEventListener('click', home);
  return run;
}
// The helper is never someone who is also an answer on this screen, or a child would tap the wrong Mum.
const guide = (opts, onScreen = []) => {
  const who = [door === 'big' ? 'gege' : 'mama', 'baba', 'mama', 'gege'].find((x) => !onScreen.includes(x)) ?? '';
  return `<button class="guide" aria-label="Hear it again">${panda({ who, hat: who === (door === 'big' ? 'gege' : 'mama') ? hatFor(state.prizes) : '', ...opts })}</button>`;
};

const JOYS = ['cheer', 'flip', 'clap', 'jump'];
let lastJoy = 0;
const hop = () => { lastJoy = (lastJoy + 1 + Math.floor(Math.random() * 3)) % JOYS.length; act(JOYS[lastJoy]); };

// ---------- subtitles: characters and pinyin whenever the panda speaks Mandarin ----------
const letters = (hanzi) => [...hanzi].map((c) => `<i class="zi">${c}</i>`).join('');
let bubbleTimer;
function subtitle(id, secs) {
  clearTimeout(bubbleTimer);
  if (!id) { bubbleTimer = setTimeout(() => $('.bubble')?.remove(), 1500); return; }
  $('.bubble')?.remove();
  const visit = $('.visit');
  if (!visit) return;
  let signs;
  if ($('.stage.phrase')) {
    // Showing the sentence before it is built would give the answer away.
    if ($('.bits')) return;
    signs = $$('.slot .zi');
  } else {
    const said = word(id) ?? HELPERS[id] ?? (id === PRAISE.id ? PRAISE : null) ?? ($('.stage.play') ? sentence(id) : null);
    if (!said) return;
    const board = $('.board .hanzi');
    if (board?.textContent === said.hanzi) signs = $$('.board .zi');
    else {
      visit.insertAdjacentHTML('beforeend', `<div class="bubble"><span class="hanzi" lang="zh-Hans">${letters(said.hanzi)}</span><span class="pinyin" lang="zh-Latn">${said.pinyin}</span></div>`);
      placeBubble($('.bubble'));
      signs = $$('.bubble .zi');
    }
  }
  const each = (Math.max(0.4, secs - 0.2) * 1000) / signs.length;
  signs.forEach((c, i) => c.animate([{ color: '#d92b3a', scale: 1 }, { color: '#d92b3a', scale: calm() ? 1 : 1.16, offset: 0.35 }, { color: '#d92b3a', scale: 1 }], { duration: each, delay: 100 + i * each }));
}
sound.whenSpeaking(subtitle);
function sentence(id) {
  const p = PHRASES.find((x) => x.id === id);
  const said = p?.tiles.map((t) => word(t) ?? HELPERS[t]);
  return said && { hanzi: said.map((x) => x.hanzi).join(''), pinyin: said.map((x) => x.pinyin).join(' ') };
}
// Beside the panda's head if there is room, else above it, else along the bottom. Never over a picture.
function placeBubble(b) {
  const visit = $('.visit').getBoundingClientRect();
  const [w, h] = [b.offsetWidth, b.offsetHeight];
  const guide = $('.guide')?.getBoundingClientRect();
  const spots = [];
  if ($('.stage.play,.visit.den,.visit.album')) { // these keep a clear strip at the top for the word
    const strip = ($('.board') ?? $('.top')).getBoundingClientRect();
    b.style.left = `${visit.width / 2 - w / 2}px`;
    b.style.top = `${strip.top + Math.max(0, (strip.height - h) / 2)}px`;
    if (!calm()) b.animate([{ scale: 0.4, opacity: 0 }, { scale: 1.07, opacity: 1, offset: 0.65 }, { scale: 1 }], { duration: 240, easing: 'ease-out' });
    return;
  }
  if (guide) {
    spots.push(['left', guide.right + 12, guide.top + guide.height * 0.04], ['left', guide.right + 12, guide.bottom - h], ['down', guide.left + guide.width / 2 - w / 2, guide.top - h - 14]);
  }
  spots.push(['', visit.width / 2 - w / 2, visit.height - h - 14], ['', visit.width - w - 14, visit.height - h - 14], ['', visit.width / 2 - w / 2, 70]);
  const taken = $$('.plate,.pick,.goods,.thing2,.flips,.sticker,.poster,.prize,.board>div,.go-home,.purse').map((e) => e.getBoundingClientRect());
  const fits = ([, x, y]) => x >= 6 && y >= 6 && x + w <= visit.width - 6 && y + h <= visit.height - 6 && !taken.some((t) => x < t.right + 4 && x + w > t.left - 4 && y < t.bottom + 4 && y + h > t.top - 4);
  const [tail, x, y] = spots.find(fits) ?? spots.at(-2);
  b.style.left = `${x}px`;
  b.style.top = `${y}px`;
  if (tail) b.classList.add(tail);
  if (!calm()) b.animate([{ scale: 0.4, opacity: 0 }, { scale: 1.07, opacity: 1, offset: 0.65 }, { scale: 1 }], { duration: 240, easing: 'ease-out' });
}

// The board: characters, the tune and pinyin for both doors. The big door adds the English.
function boardFor(w) {
  const tune = toneLine(w.tones);
  return `<span class="hanzi" lang="zh-Hans">${letters(w.hanzi)}</span>${tune}<span class="pinyin" lang="zh-Latn">${w.pinyin}</span>${door === 'big' ? `<span class="english">${w.en}</span>` : ''}`;
}

// Plays a word while the red line, and the panda's head, follow its tones.
async function sing(id, slow = false) {
  const mine = run;
  const w = word(id);
  const secs = Math.max(0.4, (await sound.length(`zh/${id}${slow ? '_slow' : ''}`)) - 0.2);
  if (mine !== run) return false;
  if (w && !calm()) {
    const each = (secs * 1000) / w.tones.length;
    $$('.board .tone').forEach((p, i) => p.animate([{ strokeDashoffset: 100 }, { strokeDashoffset: 0 }], { duration: each, delay: 100 + i * each, fill: 'backwards' }));
    const angles = w.tones.flatMap((t) => NOD[t]);
    $$('.guide .t-head, .thing .t-head').forEach((s) => s.animate([0, ...angles, 0].map((a) => ({ transform: `translateY(${a}px)` })), { duration: secs * 1000 + 250 }));
  }
  return sound.zh(id, slow);
}

function next() {
  if (state.step >= state.plan.length - 1) return finish();
  const purse = $('.purse');
  if (purse) flyStar(purse);
  state = { ...state, step: state.step + 1, stars: state.stars + 1 };
  save();
  return step();
}

function step(firstEver = false) {
  const t = state.plan[state.step];
  ({ meet: doMeet, find: doFind, say: doSay, phrase: doPhrase, catch: doCatch, riddle: doRiddle, chart: doChart, play: doPlay })[t.type](t, firstEver);
}

const isFirst = (type) => state.plan.findIndex((t) => t.type === type) === state.step;

async function doMeet(t, firstEver) {
  const w = word(t.id);
  const mine = screen('solo', w.place, boardFor(w), `<button class="thing" aria-label="${w.en}">${picture(w.id)}${hand}</button>`);
  let busy = false;
  const thing = $('.thing');
  const show = async () => {
    if (firstEver) { await sound.en('welcome'); if (mine !== run || busy) return; }
    if (isFirst('meet')) { await sound.en('meet'); if (mine !== run || busy) return; }
    await sound.en(w.id);
    if (mine !== run || busy) return;
    await sing(w.id);
  };
  thing.addEventListener('click', async () => {
    if (busy) return; // a second tap is picked up by orTap below and skips ahead
    busy = true;
    idleFn = null;
    state = meet(state, w.id);
    save();
    $('.hand')?.remove();
    thing.classList.add('done');
    burst(...middle(thing), 16, 130);
    await pause(60); // so this same tap isn't also read as "skip"
    const skipped = await orTap(sing(w.id)) || mine !== run || await orTap(sing(w.id, true));
    if (mine !== run) return;
    if (!skipped) await orTap(pause(250));
    if (mine === run) next();
  });
  await show();
  if (mine === run && !busy) idle(() => { sing(w.id); });
}

// One question, three games: pictures on plates, floating bubbles, or hiding in the bamboo.
async function doFind(t) {
  const w = word(t.id);
  const game = t.game ?? 'plates';
  const mine = screen('find', w.place, '', `${guide({ arms: 'reach' }, t.choices)}<div class="plates ${game === 'bubbles' ? 'floating' : game}">${t.choices.map((id) => `<button class="plate" data-id="${id}" aria-label="${door === 'big' ? 'Picture' : word(id).en}">${picture(id)}${game === 'hide' ? bush() : ''}</button>`).join('')}</div>`);
  let misses = 0, over = false, turn = 0, hidden = false;
  const target = $(`.plate[data-id="${w.id}"]`);
  const ask = async (line) => {
    const me = ++turn;
    if (line) { await sound.en(line); if (mine !== run || me !== turn) return; }
    await sing(w.id);
  };
  const hideAll = () => { if (!hidden && game === 'hide') { hidden = true; $('.plates').classList.add('hidden'); ask('peek'); } };
  $('.guide').addEventListener('click', () => {
    if (over) return;
    act('jump');
    if (game === 'hide' && !hidden) hideAll(); else ask();
  });
  $$('.plate').forEach((p) => p.addEventListener('click', async () => {
    if (over) return;
    if (game === 'hide' && !hidden) { hideAll(); return; } // still looking: hide them now
    const me = ++turn;
    p.classList.add('open');
    if (p === target) {
      over = true;
      idleFn = null;
      $$('.plate').forEach((x) => { x.classList.remove('hint'); if (x !== p) x.classList.add('fade'); });
      p.classList.add('right');
      party(p);
      hop();
      $('.board').innerHTML = `<div>${boardFor(w)}</div>`;
      spotlight(p);
      // In the hiding game a miss may just be a forgotten place, so it is never held against the word.
      if (game !== 'hide' || misses === 0) state = mark(state, w.id, misses === 0);
      save();
      await pause(60);
      if (!await orTap(sing(w.id)) && mine === run) await orTap(pause(450));
      if (mine === run) next();
      return;
    }
    misses++;
    sound.boing();
    act('hmm');
    p.classList.remove('no');
    void p.offsetWidth;
    p.classList.add('no');
    if (misses >= 2) target.classList.add('hint');
    await sound.zh(p.dataset.id);
    if (mine !== run || me !== turn) return;
    await pause(250);
    if (mine === run && me === turn && !over) { if (game === 'hide') p.classList.remove('open'); ask(); }
  }));
  if (game === 'hide') {
    await pause(2400);
    if (mine === run) hideAll();
  } else await ask(game === 'bubbles' ? 'pop' : isFirst('find') ? 'find' : '');
  if (mine === run && !over) idle(() => { if (!over) { target.classList.add('hint'); ask(); } });
}

// Pictures float down. Catch five of the one the panda is calling for. Nothing is lost by missing.
async function doCatch(t) {
  const w = word(t.id);
  const goal = 5;
  const mine = screen('catching', w.place, `<span class="basket">${'<i></i>'.repeat(goal)}</span>`, `${guide({ arms: 'up' }, t.choices)}<div class="sky"></div>`);
  const sky = $('.sky');
  const others = t.choices.filter((id) => id !== w.id);
  let caught = 0, lane = 0, sinceTarget = 0;
  $('.guide').addEventListener('click', () => sing(w.id));
  const finishCatch = async () => {
    clearInterval(rain);
    idleFn = null;
    $$('.fall').forEach((f) => f.remove());
    party($('.guide'));
    hop();
    await pause(60);
    await orTap(sound.en(['hooray', 'wow', 'youdidit'][state.visit % 3]));
    if (mine === run) next();
  };
  const drop = () => {
    if (mine !== run) { clearInterval(rain); return; }
    if (document.hidden || $$('.fall').length > 6) return;
    const isTarget = sinceTarget >= 2 || Math.random() < 0.55;
    sinceTarget = isTarget ? 0 : sinceTarget + 1;
    const id = isTarget ? w.id : others[Math.floor(Math.random() * others.length)];
    const f = document.createElement('button');
    f.className = 'fall';
    f.dataset.id = id;
    f.setAttribute('aria-label', word(id).en);
    f.innerHTML = picture(id);
    lane = (lane + 1 + Math.floor(Math.random() * 2)) % 3;
    f.style.left = `${lane * 33.3 + 1}%`;
    sky.append(f);
    const h = sky.clientHeight;
    const size = f.offsetHeight;
    const ms = door === 'big' ? 5200 : 7000;
    const fall = calm() ? f.animate([{ transform: `translateY(${h * 0.15 + (lane * h) / 5}px)` }, { transform: `translateY(${h * 0.15 + (lane * h) / 5}px)` }], { duration: ms })
      : f.animate([{ transform: `translateY(${-size}px) rotate(-7deg)` }, { transform: `translateY(${h * 0.5}px) rotate(7deg)`, offset: 0.5 }, { transform: `translateY(${h + 10}px) rotate(-7deg)` }], { duration: ms });
    fall.onfinish = () => f.remove();
    // pointerdown, not click: a moving picture is easy to press and hard to click
    const grab = () => {
      if (f.dataset.got || caught >= goal) return;
      if (id !== w.id) {
        sound.boing();
        act('hmm');
        f.classList.remove('no');
        void f.offsetWidth;
        f.classList.add('no');
        sound.zh(id);
        return;
      }
      f.dataset.got = '1';
      burst(...middle(f), 14, 100);
      f.remove();
      $$('.basket i')[caught].classList.add('on');
      caught++;
      act('jump');
      sing(w.id);
      if (caught === goal) finishCatch();
    };
    f.addEventListener('pointerdown', grab);
    f.addEventListener('click', grab); // keyboards and switches; ignored if the press already counted
  };
  const rain = setInterval(drop, door === 'big' ? 800 : 1000);
  drop();
  await sound.en('catch');
  if (mine === run && !caught) await sing(w.id);
  if (mine === run && caught < goal) idle(() => { sing(w.id); $$(`.fall[data-id="${w.id}"]`).forEach((f) => f.classList.add('glow')); });
}

// ---------- the rooms' own games ----------
// Feed the panda, serve the café, feed the zoo, dress the panda, go shopping. One idea: listen, then give the right thing.
const ask = (game, id) => (door === 'big' && ASKS[game]?.[id] && PHRASES.find((p) => p.id === ASKS[game][id]).tiles.every((t) => HELPERS[t] || state.seen[t]) ? ASKS[game][id] : id);
const playClips = (t) => [...t.rounds.flatMap((r) => [r.id, ask(t.game, r.id), ...r.choices]), 'yao', 'xiexie', ...(t.game === 'shop' ? NUMBERS : [])].map((id) => `zh/${id}`);
// Something flies from one place to another. It is a copy, so nothing underneath has to move.
async function throwTo(html, from, [x, y], size) {
  if (calm()) return;
  const [fx0, fy0] = middle(from);
  const start = Math.max(from.offsetWidth * 0.6, 50);
  const it = document.createElement('div');
  it.className = 'thrown';
  it.style.width = `${start}px`;
  it.innerHTML = html;
  fx.append(it);
  const at = (px, py, s, turn) => ({ transform: `translate(${px}px,${py}px) translate(-50%,-50%) scale(${s}) rotate(${turn}deg)` });
  await it.animate([at(fx0, fy0, 1, 0), { ...at((fx0 + x) / 2, Math.min(fy0, y) - 50, 1.15, -14), offset: 0.55 }, at(x, y, size / start, 10)], { duration: 520, easing: 'ease-in-out' }).finished.catch(() => {});
  it.remove();
}
async function doPlay(t) {
  const { game, rounds } = t;
  const me = door === 'big' ? 'gege' : 'meimei';
  const queue = ['baba', 'mama', door === 'big' ? 'meimei' : 'gege', 'baba'];
  const dressing = game === 'dress';
  const closet = Object.fromEntries(rounds[0].choices.map((id) => [id, false]));
  const figure = (i) => panda({ feed: { who: me, hat: hatFor(state.prizes), arms: 'hold' }, serve: { who: queue[i % 4], arms: 'hold' }, zoo: { who: me, hat: hatFor(state.prizes), arms: 'hold' }, dress: { wear: closet }, shop: { who: 'baba', arms: 'reach' } }[game]);
  const pick = (id) => `<button class="pick" data-id="${id}" aria-label="${door === 'big' ? 'Picture' : word(id).en}">${picture(id)}</button>`;
  const mine = screen(`play ${game}`, t.place, '',
    `<div class="act"><span class="basket" role="img" aria-label="${rounds.length} rounds">${'<i></i>'.repeat(rounds.length)}</span><button class="guide" aria-label="Hear it again">${figure(0)}</button>${game === 'serve' ? '<div class="table"></div>' : ''}</div><div class="picks"></div>`);
  let i = 0, misses = 0, busy = false, turn = 0;
  const live = () => mine === run;
  const helper = $('.guide');
  const say = async () => {
    const now = ++turn;
    const { id } = rounds[i];
    const line = ask(game, id);
    if (line !== id) return sound.zh(line);
    // "Want … bread": the big door hears the wish, not just the thing.
    if (door === 'big' && state.seen.yao && ['feed', 'serve'].includes(game)) { await sound.zh('yao'); if (!live() || now !== turn) return false; }
    return sing(id);
  };
  helper.addEventListener('click', () => { if (!busy) { act('jump'); say(); } });
  const target = () => $(`.pick[data-id="${rounds[i].id}"]`);
  const spot = (dx, dy) => { const r = helper.getBoundingClientRect(); return [r.left + r.width * dx, r.top + r.height * dy]; };
  const nudge = () => idle(() => { if (!busy) { target()?.classList.add('hint'); say(); } });

  // Counting out coins, one tap each, with the numbers said aloud.
  const pay = (price) => new Promise((resolve) => {
    $('.picks').innerHTML = `<div class="till"><div class="price">${'<i></i>'.repeat(price)}</div><button class="coins" aria-label="Give one coin">${coinIcon}${coinIcon}${coinIcon}${hand}</button></div>`;
    let paid = 0;
    const button = $('.coins');
    idle(() => { if (paid < price) button.classList.add('hint'); });
    button.addEventListener('click', async () => {
      if (paid >= price) return;
      button.classList.remove('hint');
      $('.coins .hand')?.remove();
      const slot = $$('.price i')[paid];
      paid++;
      const last = paid === price;
      throwTo(coinIcon, button, middle(slot), slot.offsetWidth).then(() => { slot.innerHTML = coinIcon; slot.classList.add('on'); });
      const said = sound.zh(NUMBERS[paid - 1]);
      if (last) { idleFn = null; await said; await pause(150); resolve(); }
    });
  });

  const give = async (b) => {
    if (busy) return;
    const { id } = rounds[i];
    if (b.dataset.id !== id) {
      misses++;
      const now = ++turn;
      sound.boing();
      act('hmm');
      b.classList.remove('no');
      void b.offsetWidth;
      b.classList.add('no');
      if (misses >= 2) target().classList.add('hint');
      await sound.zh(b.dataset.id);
      if (!live() || now !== turn || busy) return;
      await pause(250);
      if (live() && now === turn && !busy) say();
      return;
    }
    busy = true;
    turn++;
    idleFn = null;
    sound.hush();
    // Practice counts once a visit, so a word already asked about today is left alone.
    if (!state.plan.some((s) => s.type === 'find' && s.id === id) && rounds.findIndex((r) => r.id === id) === i) { state = mark(state, id, misses === 0); save(); }
    $$('.pick').forEach((p) => { p.classList.remove('hint'); if (p !== b && !dressing) p.classList.add('fade'); });
    const art = picture(id);
    if (game === 'zoo') {
      await throwTo(dinner(id), helper, middle(b), b.offsetWidth * 0.4);
      if (!live()) return;
      b.classList.add('fed');
      party(b);
      act('clap');
    } else if (dressing) {
      const to = { maozi: [0.49, 0.1], yifu: [0.49, 0.65], kuzi: [0.49, 0.8], xiezi: [0.49, 0.95] }[id];
      b.classList.add('gone');
      await throwTo(art, b, spot(...to), helper.offsetWidth * 0.5);
      if (!live()) return;
      $(`.guide .w-${id}`).replaceWith($(`.guide .w-${id}`).cloneNode(true));
      $$(`.guide .w-${id}`).forEach((w) => w.classList.add('on'));
      party(helper);
      hop();
    } else if (game === 'feed') {
      act('open');
      b.classList.add('gone');
      await throwTo(art, b, spot(0.49, 0.44), helper.offsetWidth * 0.16);
      if (!live()) return;
      act('munch');
      sound.crunch();
      burst(...spot(0.49, 0.46), 12, 60);
      helper.style.setProperty('--full', i + 1);
    } else if (game === 'serve') {
      b.classList.add('gone');
      const table = $('.table');
      await throwTo(art, b, middle(table), table.offsetHeight * 1.3);
      if (!live()) return;
      table.innerHTML = art;
      act('munch');
      sound.crunch();
      party(table);
    } else {
      party(b);
      act('clap');
    }
    await pause(60);
    await orTap(sing(id));
    if (!live()) return;
    if (game === 'serve') await orTap(sound.zh('xiexie'));
    if (game === 'shop') {
      await pay(rounds[i].price);
      if (!live()) return;
      party(helper);
      hop();
      await orTap(sound.zh('xiexie'));
    }
    if (!live()) return;
    $$('.basket i')[i].classList.add('on');
    i++;
    if (i < rounds.length) { round(); return; }
    act('cheer');
    party(helper);
    await pause(60);
    await orTap(sound.zh('zhenbang'));
    if (live()) await orTap(pause(500));
    if (live()) next();
  };

  async function round() {
    misses = 0;
    busy = false;
    const r = rounds[i];
    if (!dressing || !i) $('.picks').innerHTML = r.choices.map(pick).join('');
    $$('.pick').forEach((b, n) => {
      if (dressing && i) return;
      b.addEventListener('click', () => give(b));
      if (!calm()) b.animate([{ scale: 0.3, opacity: 0 }, { scale: '1.1 .93', opacity: 1, offset: 0.6 }, { scale: 1 }], { duration: 380, delay: n * 70, easing: 'ease-out', fill: 'backwards' });
    });
    if (game === 'serve' && i) {
      $('.table').innerHTML = '';
      helper.innerHTML = figure(i);
      wake(app);
      if (!calm()) helper.animate([{ translate: '130% 0' }, { translate: 0 }], { duration: 480, easing: 'cubic-bezier(.2,.9,.3,1.1)' });
    }
    const now = i;
    await say();
    if (live() && i === now && !busy) nudge();
  }
  round();
}

// ---------- the panda's room: what the stars are for ----------
const PLACES = { hua: [13, 64, 19], qiu: [80, 76, 17], yu: [84, 50, 19], deng: [15, 40, 21], tuzi: [24, 82, 20], feiji: [28, 11, 22], mao: [88, 27, 20], gou: [71, 90, 22], yueliang: [66, 9, 19] };
function den() {
  leave();
  const has = (id) => state.owned.includes(id);
  const me = () => panda({ who: door === 'big' ? 'gege' : 'meimei', hat: hatFor(state.prizes), wear: wearing(state) });
  const things = () => SHOP.filter((x) => x.kind === 'thing' && has(x.id)).map(({ id }) => `<button class="thing2" data-id="${id}" aria-label="${word(id).en}" style="left:${PLACES[id][0]}%;top:${PLACES[id][1]}%;width:${PLACES[id][2]}%">${picture(id)}</button>`).join('');
  const shelf = () => SHOP.map(({ id, cost, kind }) => {
    const mineNow = has(id);
    if (mineNow && kind === 'thing') return '';
    return `<button class="goods${!mineNow && cost > purse(state) ? ' dear' : ''}${state.wear.includes(id) ? ' worn' : ''}" data-id="${id}" aria-label="${word(id).en}${mineNow ? ', yours: put on or take off' : `, ${cost} stars`}">${picture(id)}<b>${mineNow ? (state.wear.includes(id) ? '✓' : '+') : `${starIcon}${cost}`}</b></button>`;
  }).join('');
  show('den', scene.bedroom() + life('bedroom'), `<div class="visit den"><div class="top"><button class="go-home" aria-label="Back to the house">${HOUSE}</button><span class="space"></span><div class="purse">${starIcon}<b>${purse(state)}</b></div></div>
    <div class="nook"><div class="things">${things()}</div><button class="guide" aria-label="The panda">${me()}</button></div><div class="shelf">${shelf()}</div></div>`);
  const mine = run;
  $('.go-home').addEventListener('click', home);
  $('.guide').addEventListener('click', hop);
  const refresh = (fresh) => {
    $('.purse b').textContent = purse(state);
    $('.things').innerHTML = things();
    const x = $('.shelf').scrollLeft;
    $('.shelf').innerHTML = shelf();
    $('.shelf').scrollLeft = x;
    if (fresh) { $('.guide').innerHTML = me(); wake(app); }
  };
  $('.things').addEventListener('click', (e) => {
    const b = e.target.closest('.thing2');
    if (!b) return;
    b.classList.remove('hopping');
    void b.offsetWidth;
    b.classList.add('hopping');
    sing(b.dataset.id);
  });
  $('.shelf').addEventListener('click', async (e) => {
    const b = e.target.closest('.goods');
    if (!b) return;
    const { id } = b.dataset;
    const item = SHOP.find((x) => x.id === id);
    if (has(id)) { // clothes go on and off
      state = { ...state, wear: state.wear.includes(id) ? state.wear.filter((x) => x !== id) : [...state.wear, id] };
      save();
      refresh(true);
      sing(id);
      return;
    }
    const after = buy(state, id);
    if (!after) { // not enough yet: say the word, and shake the star purse
      sound.boing();
      b.classList.remove('no');
      void b.offsetWidth;
      b.classList.add('no');
      squash($('.purse'));
      sing(id);
      return;
    }
    state = after;
    save();
    const r = $('.guide').getBoundingClientRect();
    if (item.kind === 'snack') {
      refresh(false);
      act('open');
      await throwTo(picture(id), b.isConnected ? b : $(`.goods[data-id="${id}"]`), [r.left + r.width * 0.49, r.top + r.height * 0.44], r.width * 0.16);
      if (mine !== run) return;
      act('munch');
      sound.crunch();
      burst(r.left + r.width * 0.49, r.top + r.height * 0.46, 12, 60);
    } else {
      refresh(item.kind === 'wear');
      party($(`.thing2[data-id="${id}"]`) ?? $('.guide'));
      hop();
    }
    sing(id);
  });
}

// ---------- the sticker book: every sticker ever chosen, a page for each room ----------
function album(page = null) {
  leave();
  const count = (r) => WORDS.filter((w) => w.place === r.id && state.album[w.id]).length;
  const at = page ?? Math.max(0, ROOMS.findIndex(count));
  const r = ROOMS[at];
  const arrow = (d) => `<svg viewBox="0 0 40 52" aria-hidden="true"><path d="${d < 0 ? 'M30 8 L10 26 L30 44' : 'M10 8 L30 26 L10 44'}" fill="none" stroke="#1b2f6b" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  const words = WORDS.filter((w) => w.place === r.id);
  show(`album-${r.id}`, scene[r.id]() + life(r.id), `<div class="visit album"><div class="top"><button class="go-home" aria-label="Back to the house">${HOUSE}</button><span class="space"></span><div class="purse" role="img" aria-label="${Object.keys(state.album).length} of ${WORDS.length} stickers">${book}<b>${Object.keys(state.album).length}</b></div></div>
    <div class="page"><h2>${r.en}</h2><div class="stuck">${words.map((w) => { const n = state.album[w.id]; return `<button class="spot${n ? ' full' : ' shade'}" data-id="${w.id}" aria-label="${n ? w.en : 'Not found yet'}">${picture(w.id)}${n > 1 ? `<b>${n}</b>` : ''}</button>`; }).join('')}</div></div>
    <div class="flips"><button data-go="-1" aria-label="Page before">${arrow(-1)}</button><span>${count(r)} of ${words.length}</span><button data-go="1" aria-label="Next page">${arrow(1)}</button></div></div>`);
  $('.go-home').addEventListener('click', home);
  $$('.flips button').forEach((b) => b.addEventListener('click', () => album((at + Number(b.dataset.go) + ROOMS.length) % ROOMS.length)));
  $$('.stuck .spot').forEach((b) => b.addEventListener('click', () => { if (state.album[b.dataset.id]) sing(b.dataset.id); }));
}

// The heart of the game: nothing happens until the child makes a sound.
// Any try is accepted. Without a microphone, or after a quiet spell, a tap does it instead.
async function sayIt(mine, id, react, isWord) {
  const button = $('.say');
  const saySound = (slow) => (isWord ? sing(id, slow) : sound.zh(id, slow));
  let quiet = 0, busy = false, listening = false, tapped = false;
  const ready = () => { busy = false; button.className = 'say wanted'; idle(() => { if (!busy) saySound(false); }); };
  $('.slow')?.addEventListener('click', () => { if (!busy) saySound(true); });
  $('.again')?.addEventListener('click', () => { if (!busy) saySound(false); });
  $('.guide')?.addEventListener('click', () => { hop(); if (!busy) saySound(false); });
  return new Promise((resolve) => {
    button.addEventListener('click', async () => {
      if (listening) { tapped = true; stopMic(); return; } // a second press always moves things on
      if (busy) return;
      busy = true;
      tapped = false;
      idleFn = null;
      sound.hush();
      let result = { ok: false, heard: false, buffer: null };
      if (micReady() && quiet < 1) {
        button.className = 'say opening'; // changes at once, before the microphone is ready
        listening = true;
        result = await listen({
          onLive: () => { button.className = 'say live'; act('listen'); },
          onLevel: (v) => button.style.setProperty('--level', v),
        });
        listening = false;
        if (mine !== run) return resolve(false);
        button.style.setProperty('--level', 0);
      }
      button.className = 'say';
      act('rest');
      if (result.cancelled && !tapped) return ready(); // phone was locked part-way: let them try again
      if (result.ok && !result.heard && !tapped) {
        quiet++;
        await saySound(false);
        if (mine === run) ready();
        return undefined;
      }
      react();
      hop();
      party($('.thing') ?? $('.slots') ?? button);
      await pause(result.ok ? 450 : 650);
      if (mine !== run) return resolve(false);
      const skipped = await orTap(saySound(false));
      if (mine !== run) return resolve(false);
      if (!skipped && result.buffer) await orTap(sound.playBuffer(result.buffer));
      if (mine !== run) return resolve(false);
      if (!skipped) await orTap(pause(400));
      return resolve(mine === run);
    });
    ready();
  });
}

// The right answer takes centre stage, clear of the word on the board.
function spotlight(p) {
  const [x, y] = middle(p);
  const area = $('.stage').getBoundingClientRect();
  const top = $('.board').getBoundingClientRect().bottom + 26 + p.offsetHeight / 2;
  const toX = area.left + area.width / 2;
  const toY = Math.max(top, Math.min(area.bottom - p.offsetHeight / 2 - 20, area.top + area.height * 0.42));
  p.animate([{ translate: '0 0' }, { translate: `${toX - x}px ${toY - y}px` }], { duration: calm() ? 1 : 460, easing: 'cubic-bezier(.3,1.3,.5,1)', fill: 'forwards' });
}

const sayControls = () => `${door === 'big' ? '<button class="side again">Again</button>' : ''}<button class="say" aria-label="Say it">${MIC}</button>${door === 'big' ? '<button class="side slow">Slow</button>' : ''}`;

async function doSay(t) {
  const w = word(t.id);
  const mine = screen('saying', w.place, boardFor(w), `${guide({}, [w.id])}<div class="thing wait">${picture(w.id)}</div>`, sayControls());
  const thing = $('.thing');
  const finished = sayIt(mine, w.id, () => { thing.classList.replace('wait', 'done'); }, true);
  const button = $('.say');
  let touched = false;
  button.addEventListener('click', () => { touched = true; }, { once: true });
  if (isFirst('say') || (door === 'small' && state.visit < 3)) {
    await sound.en(micReady() ? 'say' : 'saynomic');
  }
  if (mine === run && !touched) await sing(w.id);
  if (await finished) next();
}

async function doPhrase(t) {
  const p = PHRASES.find((x) => x.id === t.id);
  const piece = (id) => word(id) ?? HELPERS[id];
  const face = (id) => `<span class="hanzi" lang="zh-Hans">${letters(piece(id).hanzi)}</span><span class="pinyin" lang="zh-Latn">${piece(id).pinyin}</span>`;
  const loose = p.tiles.filter((id) => word(id));
  const mixed = [...loose].sort(() => Math.random() - 0.5);
  if (mixed.every((id, i) => id === loose[i])) mixed.reverse(); // never handed over already solved
  const mine = screen('phrase', placeOf(t), `<span class="question">${p.en}</span>`,
    `<div class="slots">${p.tiles.map((id) => (word(id) ? '<div class="slot"></div>' : `<div class="slot full">${face(id)}</div>`)).join('')}</div><div class="bits">${mixed.map((id) => `<button class="bit" data-id="${id}">${face(id)}</button>`).join('')}</div>`);
  let at = 0, misses = 0, turn = 0, over = false;
  const built = new Promise((resolve) => {
    $$('.bit').forEach((b) => b.addEventListener('click', async () => {
      if (over || b.classList.contains('used')) return;
      const me = ++turn;
      if (b.dataset.id === loose[at]) {
        at++;
        misses = 0;
        $$('.bit').forEach((x) => x.classList.remove('hint'));
        b.classList.add('used');
        const slot = $('.slot:not(.full)');
        slot.classList.add('full');
        slot.innerHTML = face(b.dataset.id);
        const last = at === loose.length;
        over = last;
        if (last) party($('.slots'));
        await sound.zh(b.dataset.id);
        if (last && mine === run) resolve();
        return;
      }
      misses++;
      b.classList.remove('no');
      void b.offsetWidth;
      b.classList.add('no');
      if (misses >= 2) $(`.bit[data-id="${loose[at]}"]`).classList.add('hint');
      await sound.zh(b.dataset.id);
      if (mine === run && me === turn && !over) { await pause(250); if (me === turn && mine === run) sound.zh(p.id); }
    }));
  });
  const intro = async () => {
    const me = turn;
    for (const clip of ['en/order', `en/${p.id}`, `zh/${p.id}`]) {
      await sound.play(clip);
      if (mine !== run || me !== turn) return;
    }
    idle(() => { if (!over) sound.zh(p.id); });
  };
  intro();
  await built;
  if (mine !== run) return;
  idleFn = null;
  $('.bits').remove();
  $('.controls').innerHTML = sayControls();
  const finished = sayIt(mine, p.id, () => $$('.slot').forEach((s) => s.classList.add('right')), false);
  sound.zh(p.id);
  if (await finished) next();
}

// A silly riddle in English. The answers are pictures of Mandarin words.
async function doRiddle(t) {
  const w = word(t.id);
  const r = RIDDLES.find((x) => x.id === t.id);
  const mine = screen('find riddle', w.place, `<span class="ask">?</span>${door === 'big' ? `<span class="question">${r.text}</span>` : ''}`, `${guide({ arms: 'reach' }, t.choices)}<div class="plates">${t.choices.map((id) => `<button class="plate" data-id="${id}" aria-label="${word(id).en}">${picture(id)}</button>`).join('')}</div>`);
  const target = $(`.plate[data-id="${w.id}"]`);
  let misses = 0, over = false, turn = 0;
  const tell = async (first) => {
    const me = ++turn;
    for (const clip of [...(first ? ['riddletime'] : []), `r_${r.id}`, 'whatami']) {
      await sound.en(clip);
      if (mine !== run || me !== turn) return;
    }
  };
  $('.guide').addEventListener('click', () => { if (!over) { hop(); tell(false); } });
  $$('.plate').forEach((p) => p.addEventListener('click', async () => {
    if (over) return;
    const me = ++turn;
    if (p === target) {
      over = true;
      idleFn = null;
      $$('.plate').forEach((x) => { x.classList.remove('hint'); if (x !== p) x.classList.add('fade'); });
      p.classList.add('right');
      party(p);
      hop();
      $('.board').innerHTML = `<div>${boardFor(w)}</div>`;
      spotlight(p);
      state = meet(state, w.id); // working out a new word from a riddle counts as meeting it
      save();
      await pause(60);
      const skipped = await orTap(sing(w.id)) || mine !== run || await orTap(sound.zh('zhenbang'));
      if (!skipped && mine === run) await orTap(pause(300));
      if (mine === run) next();
      return;
    }
    misses++;
    sound.boing();
    act('hmm');
    p.classList.remove('no');
    void p.offsetWidth;
    p.classList.add('no');
    if (misses >= 2) target.classList.add('hint');
    await sound.zh(p.dataset.id);
    if (mine !== run || me !== turn) return;
    await pause(250);
    if (mine === run && me === turn && !over) tell(false);
  }));
  await tell(true);
  if (mine === run && !over) idle(() => { if (!over) { target.classList.add('hint'); tell(false); } });
}

// The end of a visit: choose one of today's words as a sticker. Five fill the chart and win a hat.
const spots = (ids) => Array.from({ length: CHART }, (_, i) => `<span class="spot${ids[i] ? ' full' : ''}">${ids[i] ? picture(ids[i]) : ''}</span>`).join('');
async function doChart() {
  const today = state.plan.filter((t) => ['meet', 'find', 'say', 'riddle', 'play'].includes(t.type)).sort((a, b) => (b.type === 'meet') - (a.type === 'meet')).sort((a, b) => !!state.album[a.id] - !!state.album[b.id]).map((t) => t.id);
  const choice = [...new Set([...today, 'mama', 'nihao', 'shui'])].slice(0, 3);
  const mine = screen('chart', 'art', '', `<div class="poster"><div class="spots">${spots(state.stickers)}<span class="gift">${parcel()}</span></div></div><div class="stickers">${choice.map((id) => `<button class="sticker" data-id="${id}" aria-label="${word(id).en} sticker">${picture(id)}</button>`).join('')}</div>`);
  let chosen = false;
  $$('.sticker').forEach((b) => b.addEventListener('click', async () => {
    if (chosen) return;
    chosen = true;
    idleFn = null;
    const done = stick(state, b.dataset.id);
    state = done.state;
    save();
    const spot = $$('.spot')[done.stickers.length - 1];
    const [fromX, fromY] = middle(b);
    const [toX, toY] = middle(spot);
    if (!calm()) {
      const [dx, dy] = [toX - fromX, toY - fromY];
      await b.animate([{ transform: 'none' }, { transform: 'scale(1.22) rotate(-14deg)', offset: 0.28 }, { transform: `translate(${dx * 0.55}px,${dy * 0.75 - 70}px) scale(1.12) rotate(12deg)`, offset: 0.7 }, { transform: `translate(${dx}px,${dy}px) scale(.82) rotate(0deg)` }], { duration: 620, easing: 'ease-in-out' }).finished.catch(() => {});
      $('.poster')?.animate([{ transform: 'rotate(-1.2deg)' }, { transform: 'rotate(.8deg) scale(.975)' }, { transform: 'rotate(-2deg) scale(1.01)' }, { transform: 'rotate(-1.2deg)' }], { duration: 380, easing: 'ease-out' });
    }
    if (mine !== run) return;
    b.style.visibility = 'hidden';
    spot.innerHTML = picture(b.dataset.id);
    spot.classList.add('full', 'new');
    $('.bubbles').lastElementChild.className = 'on';
    $('.purse b').textContent = purse(state);
    party(spot);
    let skipped = await orTap(sound.zh(b.dataset.id));
    if (mine !== run) return;
    if (done.full) {
      $('.stage').innerHTML = `<div class="prize">${panda({ who: door === 'big' ? 'gege' : 'meimei', arms: 'up', hat: hatFor(state.prizes) })}</div>`;
      wake(app);
      act('lookUp');
      $('.r-hat').animate([{ transform: 'translateY(-420px) rotate(-14deg)', easing: 'cubic-bezier(.5,0,.9,.6)' }, { transform: 'translateY(7px)', offset: 0.55 }, { transform: 'translateY(-26px)', offset: 0.75 }, { transform: 'none' }], { duration: calm() ? 1 : 900 });
      await pause(calm() ? 0 : 520);
      if (mine !== run) return;
      act('cheer');
      party($('.prize'));
      skipped = await orTap(sound.en('chartfull'));
      if (mine !== run) return;
      act('flip');
      party($('.prize'));
    } else if (!skipped) skipped = await orTap(sound.zh('zhenbang'));
    if (mine === run) await orTap(pause(done.full ? 2600 : 900));
    if (mine === run) finish();
  }));
  await sound.en('sticker');
  if (mine === run && !chosen) idle(() => sound.en('sticker'));
}

function finish() {
  leave();
  state = { ...state, plan: null, step: 0 };
  save();
  const me = door === 'big' ? 'gege' : 'meimei';
  show('night', '', `<div class="night">${Array.from({ length: 22 }, (_, i) => `<i class="dot" style="left:${(i * 37) % 97}%;top:${(i * 23) % 52 + 2}%;animation-delay:${-(i * 0.7) % 4}s"></i>`).join('')}<div class="moon"></div><div class="dream">${starIcon.repeat(3)}</div><div class="beds">${['baba', 'mama', 'gege', 'meimei'].map((who) => panda({ who, asleep: true, hat: who === me ? hatFor(state.prizes) : '', cls: who === 'meimei' || who === 'gege' ? 'kid' : '' })).join('')}</div><div class="after"><button class="big-home" aria-label="Back to the house">${HOUSE}</button><button class="big-home big-den" aria-label="Spend stars in the panda's room">${parcel()}<b>${starIcon}${purse(state)}</b></button></div></div>`);
  $('.big-den').addEventListener('click', den);
  $('.big-home').addEventListener('click', home);
  sound.en('night');
}

// ---------- phone locked, app switched, page closed ----------
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { stopMic(); sound.hush(); clearTimeout(idleTimer); } else { sound.context()?.resume?.().catch(() => {}); resetIdle(); }
});
addEventListener('pageshow', (e) => { if (e.persisted) location.reload(); }); // picks up cleared progress
addEventListener('pagehide', () => { stopMic(); sound.hush(); });

// ---------- playing without internet (the web app only) ----------
let offlineReady = false;
function showOffline() { const el = document.getElementById('offline'); if (el) el.hidden = !offlineReady; }
if ('serviceWorker' in navigator && !window.claude) {
  navigator.serviceWorker.register('sw.js').then(() => navigator.serviceWorker.ready)
    .then(() => { offlineReady = true; showOffline(); }).catch(() => {});
}

home();
