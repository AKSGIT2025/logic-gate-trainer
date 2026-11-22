// Parser: notation, precedence, errors, evaluation and wire trace.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parse, evaluate, trace, toString, variables, countGates, ParseError } from '../js/parser.js';
import { equivalent } from '../js/minimize.js';

const ev = (text, inputs) => evaluate(parse(text), inputs);
const same = (a, b) => equivalent(parse(a), parse(b)).equivalent;

test('every NOT notation means the same thing', () => {
  for (const text of ["A'", '!A', '~A', '¬A', 'A’']) {
    assert.equal(ev(text, { A: 0 }), 1, text);
    assert.equal(ev(text, { A: 1 }), 0, text);
  }
});

test('every AND notation, including writing letters together', () => {
  for (const text of ['A·B', 'A*B', 'A&B', 'A.B', 'AB', 'A B', 'a b']) {
    assert.ok(same(text, 'A·B'), text);
  }
});

test('OR and XOR notations', () => {
  assert.ok(same('A|B', 'A+B'));
  assert.ok(same('A⊕B', 'A^B'));
  assert.equal(ev('A^B', { A: 1, B: 1 }), 0);
});

test('precedence: NOT > AND > XOR > OR', () => {
  // A + B·C  is  A + (B·C), not (A + B)·C
  assert.equal(ev('A + B·C', { A: 1, B: 0, C: 0 }), 1);
  // A ^ B·C  is  A ^ (B·C)
  assert.ok(same('A ^ B·C', 'A ^ (B·C)'));
  // A + B ^ C  is  A + (B ^ C)
  assert.ok(same('A + B ^ C', 'A + (B ^ C)'));
  // AB' means A·(B'), not (AB)'
  assert.equal(ev("AB'", { A: 1, B: 0 }), 1);
});

test("textbook notation A'B + AB' is XOR", () => {
  assert.ok(same("A'B + AB'", 'A ^ B'));
});

test('NOT of a bracketed AND/OR becomes a NAND/NOR gate', () => {
  assert.equal(parse("(A·B)'").gate, 'NAND');
  assert.equal(parse('!(A+B)').gate, 'NOR');
  assert.equal(parse("A'").gate, 'NOT');
});

test('constants and double negation', () => {
  assert.equal(ev('1·0', {}), 0);
  assert.equal(ev("A''", { A: 1 }), 1);
  assert.ok(same('A + 1', '1'));
});

test('variables and countGates', () => {
  assert.deepEqual(variables(parse('C + a·B')), ['A', 'B', 'C']);
  assert.equal(countGates(parse("(A·B)' + C")), 2);
});

/** Assert that parsing fails with a message matching `pattern` at `column`. */
function assertParseError(text, pattern, column) {
  assert.throws(
    () => parse(text),
    (err) => err instanceof ParseError && pattern.test(err.message) && err.column === column,
    `${JSON.stringify(text)} should fail at column ${column}`,
  );
}

test('parse errors say what is wrong and where', () => {
  assertParseError('', /Type an expression/, 1);
  assertParseError('A + ', /found the end/, 5);
  assertParseError('A + $', /Unexpected character '\$' at column 5/, 5);
  assertParseError('(A + B', /Expected '\)'/, 7);
  assertParseError('A + B)', /no matching opening bracket/, 6);
  assertParseError('()', /Empty brackets/, 1);
  assertParseError('A ++ B', /column 4/, 4);
  assertParseError("'A", /column 1/, 1);
});

test('toString output parses back to an equivalent expression', () => {
  const samples = ["(A·B)' + C", "A ^ (B + C')", "((A + B)')'", "A'B + AB'", '!(A ^ B)·C', "(A + B)·(C + D')"];
  for (const text of samples) {
    const printed = toString(parse(text));
    assert.ok(same(printed, text), `${text} → ${printed}`);
  }
  assert.equal(toString(parse("(A·B)' + C")), "(A·B)' + C");
  assert.equal(toString(parse('(A+B)C')), '(A + B)·C');
});

test('wire trace: one step per gate, ending at the output', () => {
  const tree = parse("(A·B)' + C");
  const result = trace(tree, { A: 1, B: 1, C: 0 });
  assert.equal(result.steps.length, 2);
  assert.deepEqual(result.steps[0], {
    step: 1,
    gate: 'NAND',
    expression: "(A·B)'",
    inputs: [{ label: 'A', value: 1 }, { label: 'B', value: 1 }],
    output: 0,
  });
  assert.equal(result.steps[1].gate, 'OR');
  assert.deepEqual(result.steps[1].inputs, [{ label: 'step 1', value: 0 }, { label: 'C', value: 0 }]);
  assert.equal(result.steps.at(-1).output, result.output);
  assert.equal(result.output, evaluate(tree, { A: 1, B: 1, C: 0 }));
});

test('evaluate reports a missing input', () => {
  assert.throws(() => evaluate(parse('A·B'), { A: 1 }), /No value given for input B/);
});
