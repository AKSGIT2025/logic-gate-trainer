// Truth tables, equivalence, Quine-McCluskey and K-map layout.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parse, evaluate } from '../js/parser.js';
import {
  truthTable, minterms, equivalent, quineMcCluskey, minimize, combine, covers,
  patternsToSOP, grayCode, kmapLayout,
} from '../js/minimize.js';
import { seededRandom } from './helpers.js';

test('truth table rows are in binary order with the first variable as MSB', () => {
  const table = truthTable(parse('A·B'));
  assert.deepEqual(table.variables, ['A', 'B']);
  assert.deepEqual(table.rows.map((r) => [r.inputs.A, r.inputs.B, r.output]), [
    [0, 0, 0], [0, 1, 0], [1, 0, 0], [1, 1, 1],
  ]);
  assert.equal(truthTable(parse('A+B+C+D')).rows.length, 16);
});

test('truth table refuses more than 8 variables', () => {
  assert.throws(() => truthTable(parse('ABCDEFGHI')), /Too many variables/);
});

test('minterms of XOR are 1 and 2', () => {
  assert.deepEqual(minterms(parse('A^B')), [1, 2]);
});

test('equivalent: De Morgan laws hold, wrong forms give a counterexample', () => {
  assert.ok(equivalent(parse("(A·B)'"), parse("A' + B'")).equivalent);
  assert.ok(equivalent(parse("(A+B)'"), parse("A'·B'")).equivalent);
  const wrong = equivalent(parse("(A·B)'"), parse("A'·B'"));
  assert.equal(wrong.equivalent, false);
  assert.deepEqual(wrong.counterexample, { inputs: { A: 0, B: 1 }, a: 1, b: 0 });
});

test('combine and covers', () => {
  assert.equal(combine('0101', '0111'), '01-1');
  assert.equal(combine('01-1', '00-1'), '0--1');
  assert.equal(combine('0101', '0110'), null); // two bits differ
  assert.equal(combine('01-1', '0-11'), null); // dashes in different places
  assert.ok(covers('1-0', 4));
  assert.ok(covers('1-0', 6));
  assert.ok(!covers('1-0', 5));
});

test('QM textbook example: Σm(0,2,5,7,8,10,13,15) = B\'D\' + BD', () => {
  const qm = quineMcCluskey([0, 2, 5, 7, 8, 10, 13, 15], 4);
  assert.deepEqual([...qm.selected].sort(), ['-0-0', '-1-1']);
  assert.equal(patternsToSOP(['-0-0', '-1-1'], ['A', 'B', 'C', 'D']), "B'·D' + B·D");
});

test('QM cyclic example Σm(0,1,2,5,6,7) needs 3 terms', () => {
  const qm = quineMcCluskey([0, 1, 2, 5, 6, 7], 3);
  assert.equal(qm.primeImplicants.length, 6);
  assert.equal(qm.essential.length, 0);
  assert.equal(qm.selected.length, 3);
});

test('QM with don\'t-cares: Σm(1,3,7,11,15) + d(0,2,5) = C·D + (A\'·B\' or A\'·D)', () => {
  const qm = quineMcCluskey([1, 3, 7, 11, 15], 4, [0, 2, 5]);
  // Both A'·B' and A'·D cover minterm 1 with 2 literals; either is minimal.
  assert.equal(qm.selected.length, 2);
  assert.ok(qm.selected.includes('--11'));
  assert.ok(['00--', '0--1'].some((p) => qm.selected.includes(p)));
});

test('QM result uses the minimum number of terms on 300 random 4-variable functions', () => {
  // Brute force: the true minimum number of prime implicants needed.
  const rng = seededRandom(11);
  for (let trial = 0; trial < 300; trial++) {
    const ones = [];
    for (let m = 0; m < 16; m++) if (rng() < 0.5) ones.push(m);
    const qm = quineMcCluskey(ones, 4);
    let minimum = Infinity;
    const pis = qm.primeImplicants;
    for (let mask = 0; mask < 2 ** pis.length; mask++) {
      const chosen = pis.filter((_, i) => (mask >> i) & 1);
      if (chosen.length >= minimum) continue;
      if (ones.every((m) => chosen.some((p) => covers(p, m)))) minimum = chosen.length;
    }
    if (ones.length === 0) minimum = 0;
    assert.equal(qm.selected.length, minimum, `Σm(${ones})`);
  }
});

test('minimize handles constant functions', () => {
  assert.equal(minimize(parse("A·A'")).sop, '0');
  assert.equal(minimize(parse("A + A'")).sop, '1');
  assert.equal(minimize(parse('1')).sop, '1');
  assert.equal(minimize(parse('0')).sop, '0');
});

test('minimize simplifies known expressions', () => {
  assert.equal(minimize(parse("AB + AB'")).sop, 'A');
  assert.equal(minimize(parse("A + A'B")).sop, 'A + B');
  assert.equal(minimize(parse("(A·B)'")).literals, 2);
});

test('minimized form is ALWAYS equivalent to the input (500 random functions)', () => {
  const rng = seededRandom(42);
  const letters = ['A', 'B', 'C', 'D', 'E'];
  for (let trial = 0; trial < 500; trial++) {
    const n = 1 + Math.floor(rng() * 5); // 1 to 5 variables
    const vars = letters.slice(0, n);
    // Random truth table → its sum of minterms as an expression.
    const ones = [];
    for (let m = 0; m < 2 ** n; m++) if (rng() < 0.5) ones.push(m);
    const qm = quineMcCluskey(ones, n);
    const minimized = parse(patternsToSOP(qm.selected, vars));
    // Check every row against the random truth table we started from.
    // (Extra inputs are fine: the minimized form may drop some variables.)
    for (let m = 0; m < 2 ** n; m++) {
      const inputs = Object.fromEntries(vars.map((v, k) => [v, (m >> (n - 1 - k)) & 1]));
      const want = ones.includes(m) ? 1 : 0;
      assert.equal(evaluate(minimized, inputs), want, `trial ${trial}, minterm ${m}`);
    }
  }
});

test('minimize() result is equivalent to the expression typed in', () => {
  const samples = ["(A·B)' + C", "A'B + AB'", "(A + B)(A + C)", "AB + A'C + BC", "!(A ^ B ^ C) + D'E"];
  for (const text of samples) {
    const tree = parse(text);
    assert.ok(equivalent(tree, parse(minimize(tree).sop)).equivalent, text);
  }
});

test('Gray code neighbours differ by exactly one bit', () => {
  assert.deepEqual(grayCode(2), ['00', '01', '11', '10']);
  const codes = grayCode(3);
  for (let i = 0; i < codes.length; i++) {
    const a = codes[i];
    const b = codes[(i + 1) % codes.length]; // wraps around, like a K-map
    const diff = [...a].filter((ch, k) => ch !== b[k]).length;
    assert.equal(diff, 1, `${a} → ${b}`);
  }
});

test('K-map layout for 4 variables', () => {
  const k = kmapLayout(['A', 'B', 'C', 'D']);
  assert.deepEqual(k.rowVars, ['A', 'B']);
  assert.deepEqual(k.colVars, ['C', 'D']);
  assert.deepEqual(k.cells[0], [0, 1, 3, 2]);
  assert.deepEqual(k.cells[2], [12, 13, 15, 14]);
  assert.deepEqual(kmapLayout(['A', 'B', 'C']).cells, [[0, 1, 3, 2], [4, 5, 7, 6]]);
  assert.throws(() => kmapLayout(['A']), /2 to 4/);
});
