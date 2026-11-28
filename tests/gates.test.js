// Each gate must match its textbook truth table exactly.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AND, OR, NOT, NAND, NOR, XOR, XNOR, applyGate, gateTruthTable } from '../js/gates.js';

// Expected outputs for inputs 00, 01, 10, 11.
const TABLES = {
  AND: [0, 0, 0, 1],
  OR: [0, 1, 1, 1],
  NAND: [1, 1, 1, 0],
  NOR: [1, 0, 0, 0],
  XOR: [0, 1, 1, 0],
  XNOR: [1, 0, 0, 1],
};
const FUNCTIONS = { AND, OR, NAND, NOR, XOR, XNOR };

for (const [name, expected] of Object.entries(TABLES)) {
  test(`${name} matches its truth table`, () => {
    const pairs = [[0, 0], [0, 1], [1, 0], [1, 1]];
    pairs.forEach(([a, b], i) => assert.equal(FUNCTIONS[name](a, b), expected[i], `${name}(${a},${b})`));
  });
}

test('NOT matches its truth table', () => {
  assert.equal(NOT(0), 1);
  assert.equal(NOT(1), 0);
});

test('gateTruthTable lists every row in binary order', () => {
  assert.deepEqual(gateTruthTable('NAND'), [
    { inputs: [0, 0], output: 1 },
    { inputs: [0, 1], output: 1 },
    { inputs: [1, 0], output: 1 },
    { inputs: [1, 1], output: 0 },
  ]);
  assert.deepEqual(gateTruthTable('NOT'), [
    { inputs: [0], output: 1 },
    { inputs: [1], output: 0 },
  ]);
});

test('applyGate rejects unknown gates and wrong input counts', () => {
  assert.throws(() => applyGate('BUFFER', [0, 1]), /Unknown gate/);
  assert.throws(() => applyGate('AND', [1]), /needs 2/);
});
