// Quiz generator and scoring.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generateQuestion, newScore, recordAnswer, checkAnswer, accuracy, isConstant } from '../js/quiz.js';
import { parse, evaluate, countGates } from '../js/parser.js';
import { equivalent } from '../js/minimize.js';
import { seededRandom } from './helpers.js';

test('1000 random questions are all valid, 2–3 gates, with correct answers', () => {
  const rng = seededRandom(7);
  let deMorganCount = 0;
  for (let i = 0; i < 1000; i++) {
    const q = generateQuestion(rng);
    const label = `question ${i}: ${q.expression}`;

    // The text shown to the user parses back to the same circuit.
    const reparsed = parse(q.expression);
    assert.ok(equivalent(reparsed, q.tree).equivalent, label);

    const gates = countGates(q.tree);
    assert.ok(gates >= 2 && gates <= 3, `${label} has ${gates} gates`);

    // Every input is 0 or 1, and the answer is correct.
    for (const value of Object.values(q.inputs)) assert.ok(value === 0 || value === 1, label);
    assert.equal(q.answer, evaluate(reparsed, q.inputs), label);

    // Wire trace: one step per gate, last step is the answer.
    assert.equal(q.steps.length, gates, label);
    assert.equal(q.steps.at(-1).output, q.answer, label);

    // At most one input wire repeats a variable.
    const leafCount = (q.expression.match(/[A-Z]/g) || []).length;
    assert.ok(leafCount - Object.keys(q.inputs).length <= 1, `${label} repeats variables`);

    // No gate inside the circuit is stuck at 0 or 1 (e.g. A·A').
    (function walk(n) {
      if (n.type !== 'gate') return;
      assert.ok(!isConstant(n), `${label} has a constant gate`);
      n.inputs.forEach(walk);
    })(q.tree);

    if (q.kind === 'demorgan') {
      deMorganCount++;
      assert.ok(q.law, label);
    }
  }
  // Roughly a third should be De Morgan forms.
  assert.ok(deMorganCount > 250 && deMorganCount < 420, `De Morgan count ${deMorganCount}`);
});

test('isConstant spots gates stuck at 0 or 1', () => {
  assert.ok(isConstant(parse("A·A'")));
  assert.ok(isConstant(parse("(A·A')' + B")));
  assert.ok(!isConstant(parse('A + B')));
});

test('both answers (0 and 1) come up', () => {
  const rng = seededRandom(3);
  const answers = new Set();
  for (let i = 0; i < 50; i++) answers.add(generateQuestion(rng).answer);
  assert.deepEqual([...answers].sort(), [0, 1]);
});

test('scoring counts correct, incorrect and total', () => {
  let score = newScore();
  score = recordAnswer(score, true);
  score = recordAnswer(score, true);
  score = recordAnswer(score, false);
  score = recordAnswer(score, true);
  assert.deepEqual(score, { correct: 3, incorrect: 1, total: 4, streak: 1, bestStreak: 2 });
  assert.equal(accuracy(score), 75);
  assert.equal(accuracy(newScore()), 0);
});

test('recordAnswer does not change the old score object', () => {
  const before = newScore();
  recordAnswer(before, true);
  assert.equal(before.total, 0);
});

test('checkAnswer accepts numbers or text', () => {
  const q = { answer: 1 };
  assert.ok(checkAnswer(q, 1));
  assert.ok(checkAnswer(q, '1'));
  assert.ok(!checkAnswer(q, 0));
});
