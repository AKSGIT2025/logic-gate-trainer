// Flip-flops must match their characteristic tables; counters their state diagrams.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  nextQ, characteristicTable, summaryTable, simulateFlipFlop, generateFlipFlopQuestion,
  bitsFor, toBinary, nextCount, countSequence, nextCountFromFlipFlops, counterName,
  generateCounterQuestion, COUNTER_KINDS,
} from '../js/flipflops.js';
import { seededRandom } from './helpers.js';

test('SR characteristic table', () => {
  // [S, R, Q, Q⁺]
  const rows = [
    [0, 0, 0, 0], [0, 0, 1, 1], // no change
    [0, 1, 0, 0], [0, 1, 1, 0], // reset
    [1, 0, 0, 1], [1, 0, 1, 1], // set
    [1, 1, 0, null], [1, 1, 1, null], // invalid
  ];
  for (const [S, R, Q, next] of rows) assert.equal(nextQ('SR', { S, R }, Q), next, `S=${S} R=${R} Q=${Q}`);
});

test('JK characteristic table', () => {
  const rows = [
    [0, 0, 0, 0], [0, 0, 1, 1], // no change
    [0, 1, 0, 0], [0, 1, 1, 0], // reset
    [1, 0, 0, 1], [1, 0, 1, 1], // set
    [1, 1, 0, 1], [1, 1, 1, 0], // toggle
  ];
  for (const [J, K, Q, next] of rows) assert.equal(nextQ('JK', { J, K }, Q), next, `J=${J} K=${K} Q=${Q}`);
});

test('D and T characteristic tables', () => {
  for (const Q of [0, 1]) {
    assert.equal(nextQ('D', { D: 0 }, Q), 0);
    assert.equal(nextQ('D', { D: 1 }, Q), 1);
    assert.equal(nextQ('T', { T: 0 }, Q), Q);
    assert.equal(nextQ('T', { T: 1 }, Q), Q ? 0 : 1);
  }
});

test('characteristic and summary tables', () => {
  assert.equal(characteristicTable('JK').length, 8);
  assert.equal(characteristicTable('D').length, 4);
  assert.deepEqual(summaryTable('JK').map((r) => r.result), ['No change (Q)', 'Reset (0)', 'Set (1)', "Toggle (Q')"]);
  assert.deepEqual(summaryTable('SR').map((r) => r.result), ['No change (Q)', 'Reset (0)', 'Set (1)', 'Invalid']);
  assert.deepEqual(summaryTable('T').map((r) => r.result), ['No change (Q)', "Toggle (Q')"]);
});

test('simulateFlipFlop traces a JK sequence edge by edge', () => {
  const steps = simulateFlipFlop('JK', 0, [
    { J: 1, K: 0 }, { J: 1, K: 1 }, { J: 1, K: 1 }, { J: 0, K: 0 }, { J: 0, K: 1 },
  ]);
  assert.deepEqual(steps.map((s) => s.after), [1, 0, 1, 1, 0]);
  assert.deepEqual(steps.map((s) => s.action), ['Set', 'Reset', 'Set', 'No change', 'Reset']);
});

test('after an invalid SR input the state is unknown', () => {
  const steps = simulateFlipFlop('SR', 0, [{ S: 1, R: 1 }, { S: 0, R: 0 }]);
  assert.deepEqual(steps.map((s) => s.after), [null, null]);
  assert.equal(steps[0].action, 'Invalid');
});

test('flip-flop questions match the simulation and never use S = R = 1', () => {
  const rng = seededRandom(9);
  for (const type of ['SR', 'JK', 'D', 'T']) {
    for (let i = 0; i < 100; i++) {
      const q = generateFlipFlopQuestion(type, rng, 6);
      assert.equal(q.sequence.length, 6);
      let Q = q.q0;
      q.sequence.forEach((inputs, k) => {
        if (type === 'SR') assert.ok(!(inputs.S && inputs.R));
        Q = nextQ(type, inputs, Q);
        assert.equal(q.answer[k], Q);
      });
    }
  }
});

test('bitsFor and toBinary', () => {
  assert.equal(bitsFor(8), 3);
  assert.equal(bitsFor(6), 3);
  assert.equal(bitsFor(10), 4);
  assert.equal(bitsFor(16), 4);
  assert.equal(toBinary(5, 4), '0101');
});

test('counter sequences match their state diagrams', () => {
  assert.deepEqual(countSequence({ modulus: 8, direction: 'up' }), [0, 1, 2, 3, 4, 5, 6, 7]);
  assert.deepEqual(countSequence({ modulus: 8, direction: 'down' }), [7, 6, 5, 4, 3, 2, 1, 0]);
  assert.deepEqual(countSequence({ modulus: 6, direction: 'up' }), [0, 1, 2, 3, 4, 5]);
  assert.equal(nextCount(5, { modulus: 6, direction: 'up' }), 0); // wraps after n−1
  assert.equal(nextCount(0, { modulus: 10, direction: 'down' }), 9);
});

test('T flip-flop counter hardware gives the same next state as counting', () => {
  const kinds = [...COUNTER_KINDS, { modulus: 2, direction: 'up' }, { modulus: 3, direction: 'down' }, { modulus: 7, direction: 'up' }];
  for (const kind of kinds) {
    for (let s = 0; s < kind.modulus; s++) {
      assert.equal(nextCountFromFlipFlops(s, kind), nextCount(s, kind), `${counterName(kind)} from ${s}`);
    }
  }
});

test('counter names', () => {
  assert.equal(counterName({ modulus: 8, direction: 'up' }), '3-bit binary up counter');
  assert.equal(counterName({ modulus: 10, direction: 'up' }), 'Mod-10 (decade) up counter');
  assert.equal(counterName({ modulus: 6, direction: 'down' }), 'Mod-6 down counter');
});

test('counter questions follow the sequence', () => {
  const rng = seededRandom(4);
  for (let i = 0; i < 200; i++) {
    const q = generateCounterQuestion(rng);
    let s = q.start;
    assert.ok(s >= 0 && s < q.counter.modulus);
    for (const next of q.answer) {
      s = nextCount(s, q.counter);
      assert.equal(next, s);
    }
  }
});
