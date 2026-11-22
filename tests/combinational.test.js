// Every combinational circuit must match its textbook reference table.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  halfAdder, fullAdder, halfSubtractor, fullSubtractor, decoder2to4, decoder3to8,
  mux2to1, mux4to1, bcdTo7Segment, CIRCUITS, circuitTable, generateCombinationalQuestion, checkOutputs,
} from '../js/combinational.js';
import { seededRandom } from './helpers.js';

/** Check a function against rows of [inputs..., outputs...]. */
function matches(fn, inputNames, outputNames, rows) {
  for (const row of rows) {
    const inputs = Object.fromEntries(inputNames.map((n, i) => [n, row[i]]));
    const expected = Object.fromEntries(outputNames.map((n, i) => [n, row[inputNames.length + i]]));
    assert.deepEqual(fn(inputs), expected, JSON.stringify(inputs));
  }
}

test('half adder reference table', () => {
  matches(halfAdder, ['A', 'B'], ['S', 'C'], [
    [0, 0, 0, 0], [0, 1, 1, 0], [1, 0, 1, 0], [1, 1, 0, 1],
  ]);
});

test('full adder reference table', () => {
  matches(fullAdder, ['A', 'B', 'Cin'], ['S', 'Cout'], [
    [0, 0, 0, 0, 0], [0, 0, 1, 1, 0], [0, 1, 0, 1, 0], [0, 1, 1, 0, 1],
    [1, 0, 0, 1, 0], [1, 0, 1, 0, 1], [1, 1, 0, 0, 1], [1, 1, 1, 1, 1],
  ]);
});

test('full adder really adds: A + B + Cin = 2·Cout + S', () => {
  for (let i = 0; i < 8; i++) {
    const A = (i >> 2) & 1, B = (i >> 1) & 1, Cin = i & 1;
    const { S, Cout } = fullAdder({ A, B, Cin });
    assert.equal(2 * Cout + S, A + B + Cin);
  }
});

test('half subtractor reference table', () => {
  matches(halfSubtractor, ['A', 'B'], ['D', 'Bo'], [
    [0, 0, 0, 0], [0, 1, 1, 1], [1, 0, 1, 0], [1, 1, 0, 0],
  ]);
});

test('full subtractor reference table', () => {
  matches(fullSubtractor, ['A', 'B', 'Bin'], ['D', 'Bout'], [
    [0, 0, 0, 0, 0], [0, 0, 1, 1, 1], [0, 1, 0, 1, 1], [0, 1, 1, 0, 1],
    [1, 0, 0, 1, 0], [1, 0, 1, 0, 0], [1, 1, 0, 0, 0], [1, 1, 1, 1, 1],
  ]);
});

test('full subtractor really subtracts: A − B − Bin = D − 2·Bout', () => {
  for (let i = 0; i < 8; i++) {
    const A = (i >> 2) & 1, B = (i >> 1) & 1, Bin = i & 1;
    const { D, Bout } = fullSubtractor({ A, B, Bin });
    assert.equal(D - 2 * Bout, A - B - Bin);
  }
});

test('2-to-4 decoder reference table', () => {
  matches(decoder2to4, ['A', 'B'], ['Y0', 'Y1', 'Y2', 'Y3'], [
    [0, 0, 1, 0, 0, 0], [0, 1, 0, 1, 0, 0], [1, 0, 0, 0, 1, 0], [1, 1, 0, 0, 0, 1],
  ]);
});

test('3-to-8 decoder: exactly output n is 1 for input n', () => {
  for (let n = 0; n < 8; n++) {
    const out = decoder3to8({ A: (n >> 2) & 1, B: (n >> 1) & 1, C: n & 1 });
    for (let k = 0; k < 8; k++) assert.equal(out[`Y${k}`], k === n ? 1 : 0, `input ${n}, Y${k}`);
  }
});

test('2-to-1 multiplexer reference table', () => {
  matches(mux2to1, ['S', 'I0', 'I1'], ['Y'], [
    [0, 0, 0, 0], [0, 0, 1, 0], [0, 1, 0, 1], [0, 1, 1, 1],
    [1, 0, 0, 0], [1, 0, 1, 1], [1, 1, 0, 0], [1, 1, 1, 1],
  ]);
});

test('4-to-1 multiplexer: output equals the selected data input', () => {
  for (let i = 0; i < 64; i++) {
    const inputs = { S1: (i >> 5) & 1, S0: (i >> 4) & 1, I0: (i >> 3) & 1, I1: (i >> 2) & 1, I2: (i >> 1) & 1, I3: i & 1 };
    const selected = inputs[`I${inputs.S1 * 2 + inputs.S0}`];
    assert.equal(mux4to1(inputs).Y, selected);
  }
});

test('BCD to 7-segment reference table (common cathode, abcdefg)', () => {
  const reference = {
    0: '1111110', 1: '0110000', 2: '1101101', 3: '1111001', 4: '0110011',
    5: '1011011', 6: '1011111', 7: '1110000', 8: '1111111', 9: '1111011',
  };
  for (let d = 0; d <= 15; d++) {
    const out = bcdTo7Segment({ B3: (d >> 3) & 1, B2: (d >> 2) & 1, B1: (d >> 1) & 1, B0: d & 1 });
    const got = 'abcdefg'.split('').map((s) => out[s]).join('');
    assert.equal(got, reference[d] ?? '0000000', `digit ${d}`);
  }
});

test('catalogue: every circuit has a table, and quiz questions use valid rows', () => {
  const rng = seededRandom(5);
  for (const circuit of CIRCUITS) {
    const rows = circuitTable(circuit);
    assert.ok(rows.length > 0, circuit.id);
    for (const row of rows) assert.deepEqual(Object.keys(row.outputs), circuit.outputs, circuit.id);
    for (let i = 0; i < 30; i++) {
      const q = generateCombinationalQuestion(circuit, rng);
      assert.deepEqual(q.expected, circuit.run(q.inputs));
      if (circuit.validInputs) assert.ok(circuit.validInputs(q.inputs));
    }
  }
  assert.equal(circuitTable(CIRCUITS.find((c) => c.id === 'bcd-7seg')).length, 10);
});

test('checkOutputs marks each output', () => {
  const result = checkOutputs({ S: 1, C: 0 }, { S: 1, C: 1 });
  assert.deepEqual(result, { allCorrect: false, results: { S: true, C: false } });
  assert.ok(checkOutputs({ S: 1, C: 0 }, { S: '1', C: '0' }).allCorrect);
});
