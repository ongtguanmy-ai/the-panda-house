// Decides what each visit contains. No page code in here, so it can be tested alone.
import { WORDS, PHRASES, ORDER, TOO_ALIKE, RIDDLES, CHART, ROOMS, PLAYS, SHOP, word } from './words.js';

const GAP = [0, 1, 3, 7, 15]; // visits to wait before a word in box 1..5 returns
const PLAY_ROUNDS = { small: 3, big: 4 };
const KNOWN_WELL = 3; // from this box on, the small door gets a third picture
const NEW_PER_VISIT = { small: 2, big: 3 };
const PICTURES = { small: 2, big: 3 };
const GAMES = ['plates', 'bubbles', 'hide'];
const MAX_REVIEWS = 4;
const TOO_MANY_MISSED = 3; // more missed words than this and new ones wait
const TOO_MANY_DUE = 10;

export const newState = () => ({ v: 1, visit: 0, seen: {}, phrases: {}, plan: null, step: 0, place: null, riddles: {}, stars: 0, stickers: [], prizes: 0, album: {}, spent: 0, owned: [], wear: [] });

// Stars in hand. The total earned never goes down.
export const purse = (s) => s.stars - s.spent;

const isCount = (n, lo, hi) => Number.isInteger(n) && n >= lo && n <= hi;

// Anything odd in saved data gives a fresh start instead of a broken game.
export function readState(text) {
  try {
    const s = JSON.parse(text);
    if (!s || s.v !== 1 || !isCount(s.visit, 0, 1e6) || typeof s.seen !== 'object' || !s.seen) return newState();
    const clean = { ...newState(), visit: s.visit };
    for (const [id, r] of Object.entries(s.seen)) {
      if (word(id) && r && isCount(r.box, 1, 5) && isCount(r.last, 0, s.visit) && isCount(r.wins, 0, 1)) {
        clean.seen[id] = { box: r.box, last: r.last, wins: r.wins, ...(r.missed && { missed: true }) };
      }
    }
    for (const p of PHRASES) if (isCount(s.phrases?.[p.id], 0, s.visit)) clean.phrases[p.id] = s.phrases[p.id];
    for (const r of RIDDLES) if (isCount(s.riddles?.[r.id], 0, s.visit)) clean.riddles[r.id] = s.riddles[r.id];
    if (isCount(s.stars, 0, 1e6)) clean.stars = s.stars;
    if (isCount(s.prizes, 0, 1e5)) clean.prizes = s.prizes;
    if (Array.isArray(s.stickers)) clean.stickers = s.stickers.filter((id) => word(id)).slice(0, CHART - 1);
    if (s.album && typeof s.album === 'object') {
      for (const [id, n] of Object.entries(s.album)) if (word(id) && isCount(n, 1, 1e5)) clean.album[id] = n;
    }
    // Saved before there was an album: the stickers on the chart go into it.
    if (!s.album) for (const id of clean.stickers) clean.album[id] = (clean.album[id] ?? 0) + 1;
    if (isCount(s.spent, 0, clean.stars)) clean.spent = s.spent;
    const sold = (id) => SHOP.some((x) => x.id === id && x.kind !== 'snack');
    if (Array.isArray(s.owned)) clean.owned = [...new Set(s.owned.filter(sold))];
    if (Array.isArray(s.wear)) clean.wear = [...new Set(s.wear.filter((id) => clean.owned.includes(id)))];
    if (ROOMS.some((r) => r.id === s.place)) clean.place = s.place;
    if (Array.isArray(s.plan) && isCount(s.step, 0, s.plan.length - 1) && s.plan.every(goodStep)) {
      clean.plan = s.plan;
      clean.step = s.step;
    }
    return clean;
  } catch {
    return newState();
  }
}

function goodStep(t) {
  if (!t) return false;
  if (t.type === 'chart') return true;
  if (t.type === 'riddle' && !RIDDLES.some((r) => r.id === t.id)) return false;
  if (t.type === 'play') return PLAYS[t.place]?.game === t.game && Array.isArray(t.rounds) && t.rounds.length > 0
    && t.rounds.every((r) => word(r?.id) && Array.isArray(r.choices) && r.choices.includes(r.id) && r.choices.every((c) => word(c)) && (t.game !== 'shop' || isCount(r.price, 1, 5)));
  if (t.type === 'phrase') return PHRASES.some((p) => p.id === t.id);
  if (t.type === 'find' || t.type === 'catch' || t.type === 'riddle') return !!word(t.id) && Array.isArray(t.choices) && t.choices.includes(t.id) && t.choices.every((c) => word(c))
    && (t.type !== 'find' || t.game === undefined || GAMES.includes(t.game));
  return (t.type === 'meet' || t.type === 'say') && !!word(t.id);
}

const overdue = (state, id) => state.visit - state.seen[id].last - GAP[state.seen[id].box - 1];

export function dueWords(state) {
  return Object.keys(state.seen).filter((id) => overdue(state, id) >= 0)
    .sort((a, b) => !!state.seen[b].missed - !!state.seen[a].missed || (state.seen[a].box === 1 ? 0 : 1) - (state.seen[b].box === 1 ? 0 : 1)
      || overdue(state, b) - overdue(state, a) || state.seen[a].last - state.seen[b].last);
}

function shuffle(list, rnd) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function pickChoices(id, metIds, count, rnd) {
  const picked = [id];
  const clash = (c) => picked.some((p) => p === c || TOO_ALIKE.some(([a, b]) => (a === p && b === c) || (b === p && a === c)));
  const samePlace = WORDS.filter((w) => w.place === word(id).place).map((w) => w.id);
  const pool = [...shuffle(metIds, rnd), ...shuffle(samePlace, rnd), ...shuffle(WORDS.map((w) => w.id), rnd)];
  for (const c of pool) {
    if (picked.length === count) break;
    if (!clash(c)) picked.push(c);
  }
  return shuffle(picked, rnd);
}

// A room's own game: asks for words the child has met, the ones due for practice first.
// Too few of them yet gives null, and the visit has the catching game instead.
export function planPlay(state, door, place, metIds, count, rnd) {
  const play = PLAYS[place];
  if (!play) return null;
  const due = new Set(dueWords(state));
  const can = shuffle(play.words.filter((id) => metIds.has(id)), rnd)
    .sort((a, b) => due.has(b) - due.has(a) || (word(b).place === place) - (word(a).place === place));
  if (can.length < 2) return null;
  let ids = can.slice(0, PLAY_ROUNDS[door]);
  let rounds;
  if (play.game === 'dress') {
    // Trousers are clothes too, so the top is asked for last, when it is the only thing left.
    ids.sort((a, b) => (a === 'yifu') - (b === 'yifu'));
    const rail = [...ids];
    if (!ids.includes('yifu')) for (const id of play.words) if (rail.length < 3 && id !== 'yifu' && !rail.includes(id)) rail.push(id);
    const hung = shuffle(rail, rnd);
    rounds = ids.map((id) => ({ id, choices: hung }));
  } else {
    if (ids.length === 2) ids = [...ids, ids[0]];
    rounds = ids.map((id) => {
      const picked = [id];
      const clash = (c) => picked.some((p) => p === c || TOO_ALIKE.some(([a, b]) => (a === p && b === c) || (b === p && a === c)));
      for (const c of [...shuffle(play.words.filter((x) => metIds.has(x)), rnd), ...shuffle(play.words, rnd)]) {
        if (picked.length < count(id) && !clash(c)) picked.push(c);
      }
      const round = { id, choices: shuffle(picked, rnd) };
      if (play.game === 'shop') round.price = door === 'big' ? 2 + Math.floor(rnd() * 4) : 1 + Math.floor(rnd() * 3);
      return round;
    });
  }
  return { type: 'play', id: ids[0], place, game: play.game, rounds };
}

// The room where the next new word lives, for the map to point at.
export const nextRoom = (state, door) => word(ORDER[door].find((id) => !state.seen[id]))?.place ?? null;

// Starts a visit: raises the visit number and stores its plan. door is 'small' or 'big'.
// place is the room the child chose; new words come from there, old words from anywhere.
export function startVisit(old, door, rnd = Math.random, place = null) {
  const known = Object.keys(old.seen);
  if (!known.length) place = null; // the very first visit is always hello and Mum
  const state = { ...old, visit: old.visit + 1, step: 0, place };
  const here = (id) => word(id).place === place;
  const met = new Set(known);
  const steps = [];
  let turn = state.visit; // the finding game changes each time, so no two in a row are the same
  const count = (id) => (door === 'small' && (state.seen[id]?.box ?? 1) >= KNOWN_WELL ? 3 : PICTURES[door]);
  const find = (id) => steps.push({ type: 'find', id, choices: pickChoices(id, [...met], count(id), rnd), game: GAMES[turn++ % GAMES.length] });

  const due = dueWords(state);
  const reviews = due.slice(0, MAX_REVIEWS);
  const rest = known.filter((id) => !reviews.includes(id)).sort((a, b) => here(b) - here(a) || state.seen[a].last - state.seen[b].last);
  while (reviews.length < 3 && rest.length) reviews.push(rest.shift());
  // Whichever room was chosen, something from it always turns up.
  if (reviews.length > 2 && !reviews.some(here) && rest.length && here(rest[0])) reviews[reviews.length - 1] = rest[0];
  reviews.sort((a, b) => state.seen[b].box - state.seen[a].box); // easiest first, so starting feels easy

  const missed = due.filter((id) => state.seen[id].box === 1 && state.seen[id].wins === 0).length;
  const waiting = ORDER[door].filter((id) => !met.has(id) && (!place || here(id)));
  let fresh = [];
  if (!known.length) {
    fresh = waiting.slice(0, door === 'big' ? 4 : 2);
  } else if (missed <= TOO_MANY_MISSED && due.length <= TOO_MANY_DUE) {
    fresh = waiting.slice(0, NEW_PER_VISIT[door]);
  } else if (place || state.visit % 3 === 0) {
    fresh = waiting.slice(0, 1); // a child who is struggling still gets something new now and then
  }

  if (door === 'small') return shortVisit();

  reviews.slice(0, 2).forEach(find);
  for (const id of fresh) {
    steps.push({ type: 'meet', id });
    met.add(id);
    if (!(id === 'mama' && !known.length)) find(id);
    steps.push({ type: 'say', id });
  }
  const star = fresh[fresh.length - 1] ?? reviews.find(here) ?? reviews[0];
  if (star) steps.push(game(star));
  reviews.slice(2).forEach(find);
  if (reviews.length) steps.push({ type: 'say', id: reviews[reviews.length - 1] });
  if (!fresh.length && reviews.length > 1) steps.push({ type: 'say', id: reviews[0] });

  if (door === 'big') {
    const ready = PHRASES.filter((p) => p.tiles.every((t) => met.has(t) || t === 'wo' || t === 'bu'))
      .sort((a, b) => (state.phrases[a.id] ?? -1) - (state.phrases[b.id] ?? -1) || b.tiles.some((t) => word(t) && here(t)) - a.tiles.some((t) => word(t) && here(t)));
    // On the first visit, "I want water" is the one that feels grown up.
    const p = !known.length ? ready.find((x) => x.id === 'p_woyaoshui') : ready[0];
    if (p) {
      steps.push({ type: 'phrase', id: p.id });
      state.phrases = { ...state.phrases, [p.id]: state.visit };
    }
  }
  riddle();
  return done();

  function game(id) { return planPlay(state, door, place, met, count, rnd) ?? { type: 'catch', id, choices: pickChoices(id, [...met], 3, rnd) }; }
  function done() {
    steps.push({ type: 'chart' });
    state.plan = steps;
    return state;
  }
  // A riddle they haven't heard yet, about a word they know if there is one.
  function riddle() {
    const told = (r) => state.riddles[r.id] ?? 0;
    const [pick] = [...RIDDLES].sort((a, b) => told(a) - told(b) || met.has(b.id) - met.has(a.id) || here(b.id) - here(a.id));
    steps.push({ type: 'riddle', id: pick.id, choices: pickChoices(pick.id, [...met], 3, rnd) });
    state.riddles = { ...state.riddles, [pick.id]: state.visit };
  }
  // The small door: eight steps, now and then nine, with one thing to say and the game near the end.
  function shortVisit() {
    const tells = known.length > 0 && (!fresh.length || state.visit % 2 === 0); // a riddle every other visit
    if (!known.length) {
      for (const id of fresh) {
        steps.push({ type: 'meet', id });
        met.add(id);
        if (id !== 'mama') find(id);
        steps.push({ type: 'say', id });
      }
    } else {
      if (due.length > 5) fresh = fresh.slice(0, 1); // plenty to practise, so one new word is enough
      // The hardest ones are kept, because a missed word matters most. They still go easiest first.
      const room = Math.max(1, [4, 3, 1][fresh.length] - (tells && fresh.length ? 1 : 0));
      const first = [...due, ...reviews.filter((id) => !due.includes(id))].filter((id) => reviews.includes(id)).slice(0, room);
      reviews.filter((id) => first.includes(id)).forEach(find);
      for (const id of fresh) {
        steps.push({ type: 'meet', id });
        met.add(id);
        find(id);
      }
      steps.push({ type: 'say', id: fresh.length ? fresh[state.visit % fresh.length] : reviews[0] });
    }
    steps.push(game(fresh[fresh.length - 1] ?? reviews.find(here) ?? reviews[0]));
    if (tells) riddle();
    return done();
  }
}

// Puts a sticker on the chart. The visit is over from this moment, so leaving early can't earn it twice.
export function stick(state, id) {
  const stickers = [...state.stickers, id];
  const full = stickers.length >= CHART;
  return { state: { ...state, album: { ...state.album, [id]: (state.album[id] ?? 0) + 1 }, stickers: full ? [] : stickers, prizes: state.prizes + (full ? 1 : 0), stars: state.stars + 1, plan: null, step: 0 }, stickers, full };
}

// Spends stars. Gives null if there are not enough, or it is already owned.
export function buy(state, id) {
  const item = SHOP.find((x) => x.id === id);
  if (!item || purse(state) < item.cost || state.owned.includes(id)) return null;
  const s = { ...state, spent: state.spent + item.cost };
  if (item.kind !== 'snack') s.owned = [...state.owned, id];
  if (item.kind === 'wear') s.wear = [...state.wear, id];
  return s;
}

// Called when a MEET step is finished.
export function meet(state, id) {
  if (state.seen[id]) return state;
  return { ...state, seen: { ...state.seen, [id]: { box: 1, last: state.visit, wins: 0 } } };
}

// Called once per FIND step. Two first-try wins on separate visits move a word up a box.
export function mark(state, id, firstTry) {
  const r = state.seen[id] ?? { box: 1, last: state.visit, wins: 0 };
  let next;
  if (!firstTry) next = { box: 1, wins: 0, missed: true }; // cleared by the next right answer
  else if (r.wins >= 1) next = { box: Math.min(5, r.box + 1), wins: 0 };
  else next = { box: r.box, wins: 1 };
  return { ...state, seen: { ...state.seen, [id]: { ...next, last: state.visit } } };
}
