import test from 'node:test';
import assert from 'node:assert/strict';
import {
  create,
  tick,
  buy,
  price,
  resume,
  snapshot,
  undo,
  points,
  suggest,
  line,
} from '../src/valley.ts';
import { handle } from '../src/api.ts';
function plan(id) {
  const g = create(id);
  while (!g.end) {
    let s;
    while ((s = suggest(g)) >= 0) assert.ok(buy(g, s));
    tick(g);
    const total =
      g.waiting.reduce((n, list) => n + list.length, 0) +
      g.trains.reduce((n, t) => n + t.load.length, 0) +
      g.delivered;
    assert.equal(total, g.sites.length + Math.floor(g.steps / g.map.gap));
  }
  return g;
}
for (const id of [0, 1, 2]) {
  test('chapter ' + id + ' can be won without losing passengers', () => {
    const g = plan(id);
    assert.equal(g.end, 'won');
    assert.ok(g.transfers > 0);
    assert.deepEqual(resume(snapshot(g)), g);
    assert.equal(handle(snapshot(g)).score, points(g));
    const state = snapshot(g);
    tick(g);
    assert.deepEqual(snapshot(g), state);
    assert.throws(() => handle({ ...state, steps: state.steps + 1 }));
  });
  test('idle network fails in chapter ' + id, () => {
    const g = create(id);
    while (!g.end) tick(g);
    assert.ok(['late', 'jam'].includes(g.end));
    assert.equal(points(g), 0);
    assert.throws(() => handle(snapshot(g)));
  });
}
test('routing recognises disconnected destinations and transfer hops', () => {
  const g = create(0);
  assert.equal(g.paths[0][2], 1);
  assert.equal(g.paths[2][0], 1);
  assert.equal(g.paths[0][3], -1);
  buy(g, 2);
  assert.equal(g.paths[3][0], 2);
  assert.equal(g.paths[0][3], 1);
});
test('constrained budget and one upgrade per line', () => {
  const g = create(0),
    fare = price(g, 2);
  assert.equal(buy(g, 2), true);
  assert.equal(g.money, g.map.funds - fare);
  assert.equal(buy(g, 2), true);
  assert.equal(line(g, 2).capacity, 6);
  assert.equal(buy(g, 2), false);
  assert.equal(buy(g, -1), false);
  g.money = 1;
  assert.equal(buy(g, 3), false);
});
test('undo replays elapsed demand after removing a purchase', () => {
  const g = create(1),
    expected = create(1);
  buy(g, 3);
  for (let i = 0; i < 42; i++) {
    tick(g);
    tick(expected);
  }
  assert.deepEqual(undo(g), expected);
});
test('invalid plans and claimed outcomes fail', () => {
  for (const a of [
    null,
    {},
    { id: 0, steps: 21, actions: [], score: 8 },
    { id: 3, steps: 0, actions: [] },
    { id: 0, steps: 1e6, actions: [] },
    {
      id: 0,
      steps: 10,
      actions: [
        [8, 2],
        [4, 3],
      ],
    },
    {
      id: 0,
      steps: 0,
      actions: [
        [0, 2],
        [0, 2],
        [0, 2],
      ],
    },
  ])
    assert.throws(() => resume(a));
});
