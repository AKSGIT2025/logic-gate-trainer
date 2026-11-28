// Every combinational circuit must match its textbook reference table.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  halfAdder, fullAdder, halfSubtractor, fullSubtractor, decoder2to4, decoder3to8,
  mux2to1, mux4to1, bcdTo7Segment, CIRCUITS, circuitTable, generateCombinationalQuestion, checkOutputs,
  demux1to4, encoder4to2, encoder8to3, priorityEncoder4to2, comparator1bit, comparator2bit,
  binaryToGray, grayToBinary, bcdToExcess3, evenParityGenerator, evenParityChecker, rippleAdder4, bcdAdder,
  circuitGroups,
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

/** Every combination of the named bits, as input objects. */
function allInputs(names) {
  const rows = [];
  for (let i = 0; i < 2 ** names.length; i++) {
    rows.push(Object.fromEntries(names.map((n, k) => [n, (i >> (names.length - 1 - k)) & 1])));
  }
  return rows;
}
const num = (bits, names) => names.reduce((n, name) => n * 2 + bits[name], 0);
const A4 = ['A3', 'A2', 'A1', 'A0'];
const B4 = ['B3', 'B2', 'B1', 'B0'];

test('1-to-4 demultiplexer: D reaches only the selected line', () => {
  for (const i of allInputs(['D', 'S1', 'S0'])) {
    const out = demux1to4(i);
    const sel = i.S1 * 2 + i.S0;
    for (let k = 0; k < 4; k++) assert.equal(out[`Y${k}`], k === sel ? i.D : 0, JSON.stringify(i));
  }
});

test('4-to-2 and 8-to-3 encoders give the number of the active line', () => {
  for (let n = 0; n < 4; n++) {
    const inputs = { D3: 0, D2: 0, D1: 0, D0: 0, [`D${n}`]: 1 };
    const out = encoder4to2(inputs);
    assert.equal(out.Y1 * 2 + out.Y0, n);
  }
  for (let n = 0; n < 8; n++) {
    const inputs = Object.fromEntries([0, 1, 2, 3, 4, 5, 6, 7].map((k) => [`D${k}`, k === n ? 1 : 0]));
    const out = encoder8to3(inputs);
    assert.equal(out.Y2 * 4 + out.Y1 * 2 + out.Y0, n);
  }
});

test('priority encoder: the highest active line wins, V shows any input', () => {
  for (const i of allInputs(['D3', 'D2', 'D1', 'D0'])) {
    const out = priorityEncoder4to2(i);
    const highest = [3, 2, 1, 0].find((k) => i[`D${k}`]);
    assert.equal(out.V, highest === undefined ? 0 : 1);
    if (highest !== undefined) assert.equal(out.Y1 * 2 + out.Y0, highest, JSON.stringify(i));
  }
});

test('comparators agree with the numbers', () => {
  for (const i of allInputs(['A', 'B'])) {
    assert.deepEqual(comparator1bit(i), { G: +(i.A > i.B), E: +(i.A === i.B), L: +(i.A < i.B) });
  }
  for (const i of allInputs(['A1', 'A0', 'B1', 'B0'])) {
    const a = i.A1 * 2 + i.A0, b = i.B1 * 2 + i.B0;
    assert.deepEqual(comparator2bit(i), { G: +(a > b), E: +(a === b), L: +(a < b) }, JSON.stringify(i));
  }
});

test('Gray code: matches n XOR (n >> 1), and converts back', () => {
  for (const i of allInputs(B4)) {
    const n = num(i, B4);
    const g = binaryToGray(i);
    assert.equal(num(g, ['G3', 'G2', 'G1', 'G0']), n ^ (n >> 1));
    assert.deepEqual(grayToBinary(g), i);
  }
});

test('BCD to Excess-3 adds three', () => {
  for (let d = 0; d <= 9; d++) {
    const out = bcdToExcess3({ B3: (d >> 3) & 1, B2: (d >> 2) & 1, B1: (d >> 1) & 1, B0: d & 1 });
    assert.equal(num(out, ['E3', 'E2', 'E1', 'E0']), d + 3, `digit ${d}`);
  }
});

test('parity generator makes the count even; checker flags odd counts', () => {
  for (const i of allInputs(['A', 'B', 'C'])) {
    const { P } = evenParityGenerator(i);
    assert.equal((i.A + i.B + i.C + P) % 2, 0);
    assert.equal(evenParityChecker({ ...i, P }).E, 0);
    assert.equal(evenParityChecker({ ...i, P: P ^ 1 }).E, 1);
  }
});

test('4-bit parallel adder really adds (all 512 rows)', () => {
  for (const i of allInputs([...A4, ...B4, 'Cin'])) {
    const out = rippleAdder4(i);
    assert.equal(num(out, ['Cout', 'S3', 'S2', 'S1', 'S0']), num(i, A4) + num(i, B4) + i.Cin);
  }
});

test('BCD adder gives the decimal carry and BCD sum digit', () => {
  for (let a = 0; a <= 9; a++) {
    for (let b = 0; b <= 9; b++) {
      const bits = (n, names) => Object.fromEntries(names.map((name, k) => [name, (n >> (3 - k)) & 1]));
      const out = bcdAdder({ ...bits(a, A4), ...bits(b, B4) });
      assert.equal(out.C, a + b > 9 ? 1 : 0, `${a}+${b}`);
      assert.equal(num(out, ['S3', 'S2', 'S1', 'S0']), (a + b) % 10, `${a}+${b}`);
    }
  }
});

test('catalogue extras: notes and worked steps run for every row', () => {
  for (const circuit of CIRCUITS) {
    for (const row of circuitTable(circuit)) {
      if (circuit.note) assert.equal(typeof circuit.note(row.inputs), 'string', circuit.id);
      if (circuit.explain) {
        const steps = circuit.explain(row.inputs, row.outputs);
        assert.ok(steps.length > 0 && steps.every((s) => typeof s === 'string' && !s.includes('undefined') && !s.includes('NaN')), circuit.id);
      }
    }
  }
  const groups = circuitGroups();
  assert.equal(groups.reduce((n, g) => n + g.circuits.length, 0), CIRCUITS.length);
  assert.equal(new Set(CIRCUITS.map((c) => c.id)).size, CIRCUITS.length);
});

test('checkOutputs marks each output', () => {
  const result = checkOutputs({ S: 1, C: 0 }, { S: 1, C: 1 });
  assert.deepEqual(result, { allCorrect: false, results: { S: true, C: false } });
  assert.ok(checkOutputs({ S: 1, C: 0 }, { S: '1', C: '0' }).allCorrect);
});
