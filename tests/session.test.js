import test from 'node:test';
import assert from 'node:assert/strict';
import { newState, readState, startVisit, meet, mark, stick, pickChoices, nextRoom } from '../js/session.js';
import { WORDS, ORDER, PHRASES, TOO_ALIKE, ROOMS, RIDDLES } from '../js/words.js';

const rng = (s) => () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;

function play(state, door, errorRate, rnd) {
  // Children wander: half the time they follow the hand, half the time they pick any room.
  const place = rnd() < 0.5 ? nextRoom(state, door) : ROOMS[Math.floor(rnd() * ROOMS.length)].id;
  const before = new Set(Object.keys(state.seen));
  state = startVisit(state, door, rnd, place);
  if (before.size && place) {
    const fresh = state.plan.filter((t) => t.type === 'meet').map((t) => t.id);
    assert.ok(fresh.every((id) => WORDS.find((w) => w.id === id).place === place), 'new word from another room');
    if (WORDS.some((w) => w.place === place && !before.has(w.id))) assert.ok(fresh.length, 'a room with words left gave nothing new');
    assert.ok(state.plan.some((t) => WORDS.find((w) => w.id === t.id)?.place === place), 'nothing from the chosen room');
  }
  const met = new Set(Object.keys(state.seen));
  const marked = new Set();
  const told = [];
  for (const t of state.plan) {
    if (t.type === 'meet') { state = meet(state, t.id); met.add(t.id); }
    if (t.type === 'find') {
      assert.ok(met.has(t.id), `${t.id} asked before it was met`);
      assert.ok(!marked.has(t.id), `${t.id} marked twice in one visit`);
      marked.add(t.id);
      assert.equal(new Set(t.choices).size, door === 'big' || before.has(t.id) && t.choices.length === 3 ? 3 : 2);
      assert.equal(t.choices.filter((c) => c === t.id).length, 1);
      state = mark(state, t.id, rnd() >= errorRate);
    }
    if (t.type === 'catch') { assert.ok(met.has(t.id)); assert.equal(new Set(t.choices).size, 3); assert.ok(t.choices.includes(t.id)); }
    if (t.type === 'riddle') { assert.ok(t.choices.includes(t.id)); assert.equal(new Set(t.choices).size, 3); told.push(t.id); }
    if (t.type === 'play') for (const r of t.rounds) {
      assert.ok(met.has(r.id), `${r.id} asked for in a game before it was met`); assert.ok(r.choices.includes(r.id)); assert.equal(new Set(r.choices).size, r.choices.length);
      if (t.game === 'shop') assert.ok(r.price >= 1 && r.price <= 5);
    }
    if (t.type === 'say') assert.ok(met.has(t.id));
    if (t.type === 'phrase') for (const x of PHRASES.find((p) => p.id === t.id).tiles) assert.ok(met.has(x) || x === 'wo' || x === 'bu');
  }
  return state;
}

test('every order list holds all 110 words once', () => {
  for (const o of Object.values(ORDER)) assert.deepEqual([...o].sort(), WORDS.map((w) => w.id).sort());
});
test('first visits', () => {
  const ids = (d) => startVisit(newState(), d, rng(1)).plan.filter((t) => t.type === 'meet').map((t) => t.id);
  assert.deepEqual(ids('small'), ['mama', 'nihao']);
  assert.deepEqual(ids('big'), ['mama', 'nihao', 'yao', 'shui']);
  assert.ok(startVisit(newState(), 'big', rng(1)).plan.some((t) => t.id === 'p_woyaoshui'));
});
for (const door of ['small', 'big']) for (const err of [0, 0.5, 1]) {
  test(`400 visits, ${door}, ${err * 100}% mistakes`, () => {
    for (let seed = 1; seed <= 20; seed++) {
      const rnd = rng(seed * 97); let s = newState(); let all = 0;
      for (let v = 1; v <= 400; v++) {
        s = play(s, door, err, rnd);
        assert.ok(s.plan.length >= 7 && s.plan.length <= 18, `visit ${v} has ${s.plan.length} steps`);
        if (!all && Object.keys(s.seen).length === 110) all = v;
      }
      assert.ok(all, 'some words never arrived');
      if (seed === 1) console.log(door, err, 'all words met by visit', all);
    }
  });
}
test('a missed word comes back next visit', () => {
  let s = startVisit(newState(), 'small', rng(3));
  for (const id of ['mama', 'nihao', 'baba']) s = meet(s, id);
  s = mark(s, 'nihao', false);
  assert.ok(startVisit(s, 'small', rng(4)).plan.some((t) => t.type === 'find' && t.id === 'nihao'));
});
test('one lucky tap does not move a word up', () => {
  let s = meet({ ...newState(), visit: 1 }, 'shui');
  s = mark(s, 'shui', true); assert.equal(s.seen.shui.box, 1);
  s = mark({ ...s, visit: 2 }, 'shui', true); assert.equal(s.seen.shui.box, 2);
  s = mark({ ...s, visit: 3 }, 'shui', false); assert.equal(s.seen.shui.box, 1);
});
test('look-alike pictures are never offered together', () => {
  const rnd = rng(9);
  for (const w of WORDS) for (let i = 0; i < 200; i++) {
    const c = pickChoices(w.id, WORDS.map((x) => x.id), 3, rnd);
    for (const [a, b] of TOO_ALIKE) assert.ok(!(c.includes(a) && c.includes(b)));
  }
});
test('no riddle repeats until all have been told', () => {
  for (const door of ['small', 'big']) {
    let s = newState(); const rnd = rng(11); const told = [];
    let v = 0;
    while (told.length < RIDDLES.length && v < 60) { v++; s = play(s, door, 0.2, rnd); if (door === 'small') assert.ok(s.plan.length <= 9, 'visit too long for the small door'); const r = s.plan.find((t) => t.type === 'riddle'); if (r) told.push(r.id); }
    assert.ok(v <= RIDDLES.length * 2 + 2, `riddles too rare: ${v} visits`);
    assert.equal(new Set(told).size, RIDDLES.length);
    if (door === 'big') assert.equal(told[0], 'mama');
  }
});
test('five stickers fill a chart and win one hat', () => {
  let s = { ...newState(), plan: [{ type: 'chart' }] };
  for (let i = 1; i <= 5; i++) { const r = stick(s, 'shui'); assert.equal(r.full, i === 5); assert.equal(r.state.plan, null); s = r.state; }
  assert.equal(s.prizes, 1); assert.equal(s.stars, 5); assert.deepEqual(s.stickers, []);
});
test('progress from the older version is kept', () => {
  const s = readState('{"v":1,"visit":2,"seen":{"shui":{"box":2,"last":2,"wins":0}},"phrases":{},"tank":["octopus"],"plan":[{"type":"question","id":"octopus"}],"step":0}');
  assert.equal(s.seen.shui.box, 2); assert.equal(s.plan, null); assert.equal(s.stars, 0);
});
test('bad saved data gives a fresh start', () => {
  for (const bad of [null, '', '{', '[]', '{"v":1}', '{"v":1,"visit":-4,"seen":{}}', '{"v":2,"visit":1,"seen":{}}']) assert.deepEqual(readState(bad), newState());
  const s = readState('{"v":1,"visit":3,"seen":{"zzz":{"box":1,"last":1,"wins":0},"shui":{"box":99,"last":1,"wins":0}},"plan":[{"type":"find","id":"zzz"}],"step":0}');
  assert.deepEqual(s.seen, {}); assert.equal(s.plan, null);
});
test('a half-finished visit survives saving', () => {
  const s = { ...startVisit(newState(), 'big', rng(5)), step: 4 };
  assert.deepEqual(readState(JSON.stringify(s)), s);
});
