// Minterm / maxterm notation, as used in exam papers.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseTermList, looksLikeTermList, termTable, minimizeTerms, matchesTerms } from '../js/minterms.js';
import { parse } from '../js/parser.js';

test('recognises term lists, not expressions', () => {
  for (const t of ['Σm(0,1,3)', 'F(A,B,C,D) = Σm(0, 2, 5) + d(1, 3)', 'm(1,2)', 'Y = ΠM(4,6)', 'sum m(1, 2)']) {
    assert.ok(looksLikeTermList(t), t);
  }
  for (const t of ["A'B + AB'", '(A + B)·C', 'AB + M']) assert.ok(!looksLikeTermList(t), t);
});

test('parses minterms, don\'t cares and variable names', () => {
  assert.deepEqual(parseTermList('F(A,B,C,D) = Σm(0, 2, 5, 7) + d(1, 3)'),
    { vars: ['A', 'B', 'C', 'D'], minterms: [0, 2, 5, 7], dontCares: [1, 3], form: 'SOP', text: 'F(A,B,C,D) = Σm(0, 2, 5, 7) + d(1, 3)' });
  assert.deepEqual(parseTermList('m(1, 3, 5)').vars, ['A', 'B', 'C']); // largest term 5 needs 3 variables
  assert.deepEqual(parseTermList('Σ(0, 6, 9, 10, 13) + d(1, 3, 8)').vars, ['A', 'B', 'C', 'D']);
  assert.deepEqual(parseTermList('m(0, 1)').vars, ['A', 'B']); // never fewer than 2
});

test('maxterms become the remaining minterms', () => {
  const spec = parseTermList('F(A,B,C) = ΠM(0, 1, 2, 5, 7)');
  assert.equal(spec.form, 'POS');
  assert.deepEqual(spec.minterms, [3, 4, 6]);
  const withDc = parseTermList('ΠM(4, 5, 6, 7, 8, 12) + d(0, 1, 2, 9, 11, 14)');
  assert.deepEqual(withDc.minterms, [3, 10, 13, 15]);
});

test('clear errors for bad notation', () => {
  assert.throws(() => parseTermList('F(A,B) = Σm(0, 5)'), /too big/);
  assert.throws(() => parseTermList('Σm(1, x)'), /not a whole number/);
  assert.throws(() => parseTermList('Σm(1, 2) + d(2)'), /both/);
  assert.throws(() => parseTermList('Σm(1, 2) + q(2)'), /Could not read/);
});

test('truth table marks don\'t cares with X', () => {
  const t = termTable(parseTermList('m(1, 2) + d(3)'));
  assert.deepEqual(t.rows.map((r) => r.output), [0, 1, 1, 'X']);
});

test('minimization uses don\'t cares to make bigger groups', () => {
  // Σm(1,3,7,11,15) + d(0,2,5): two 2-literal terms, e.g. C·D + A'·D.
  const r = minimizeTerms(parseTermList('F(A,B,C,D) = Σm(1, 3, 7, 11, 15) + d(0, 2, 5)'));
  assert.equal(r.selected.length, 2);
  assert.equal(r.literals, 4);
  // Without the don't cares the answer needs more literals.
  const plain = minimizeTerms(parseTermList('F(A,B,C,D) = Σm(1, 3, 7, 11, 15)'));
  assert.ok(plain.literals > r.literals);
});

test('every minimized result covers the 1s and avoids the 0s', () => {
  const cases = [
    'F(A,B,C,D) = Σm(0, 2, 5, 7, 8, 10, 13, 15)',
    'F(A,B,C,D) = Σm(0, 1, 3, 4, 5, 7, 10, 13, 14, 15)',
    'Σ(0, 6, 9, 10, 13) + d(1, 3, 8)',
    'F(A,B,C,D) = Σm(0, 1, 2, 5, 7, 9, 13, 15) + d(8, 11)',
    'ΠM(4, 5, 6, 7, 8, 12) + d(0, 1, 2, 9, 11, 14)',
  ];
  for (const text of cases) {
    const spec = parseTermList(text);
    const result = minimizeTerms(spec);
    assert.ok(matchesTerms(parse(result.sop), spec).equivalent, text);
  }
});

test('matchesTerms accepts any value on don\'t-care rows', () => {
  const spec = parseTermList('F(A,B) = Σm(1) + d(3)');
  assert.ok(matchesTerms(parse("A'B"), spec).equivalent);
  assert.ok(matchesTerms(parse('B'), spec).equivalent);
  const wrong = matchesTerms(parse('A'), spec);
  assert.equal(wrong.equivalent, false);
  assert.deepEqual(wrong.counterexample, { inputs: { A: 0, B: 1 }, a: 0, b: 1 });
  assert.deepEqual(matchesTerms(parse('Z'), spec).unknownVariables, ['Z']);
});
