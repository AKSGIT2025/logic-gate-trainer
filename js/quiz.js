/**
 * quiz.js — random gate-quiz questions and scoring.
 *
 * A question is built directly as a gate tree (not as random text), so it
 * is always a valid expression. Each question uses 2 or 3 gates and random
 * 0/1 inputs. About one question in three is a De Morgan form.
 *
 * All randomness comes from an `rng` function (returns 0 ≤ x < 1). The app
 * uses Math.random; the tests pass a seeded generator so results repeat.
 *
 * Syllabus: RTU Digital Electronics, Units 1–2 (gates, De Morgan's laws).
 */

import { gate, negate, toString, trace, countGates, variables, evaluate } from './parser.js';

const BINARY_GATES = ['AND', 'OR', 'NAND', 'NOR', 'XOR'];
const VARIABLE_NAMES = ['A', 'B', 'C'];

/** Random whole number from 0 to n-1. */
const randomInt = (rng, n) => Math.floor(rng() * n);

/** Pick a random element of a list. */
const pick = (rng, list) => list[randomInt(rng, list.length)];

/** Shuffle a copy of a list (Fisher-Yates). */
function shuffled(rng, list) {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = randomInt(rng, i + 1);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

const v = (name) => ({ type: 'var', name });

/**
 * De Morgan templates. X, Y, Z are three different variables.
 * Each one uses 2 or 3 gates and comes with the law it practises.
 */
const DE_MORGAN_TEMPLATES = [
  { build: (X, Y) => gate('OR', gate('NOT', X), gate('NOT', Y)), law: "A' + B' = (A·B)'  (an OR of inverted inputs acts as a NAND)" },
  { build: (X, Y) => gate('AND', gate('NOT', X), gate('NOT', Y)), law: "A'·B' = (A + B)'  (an AND of inverted inputs acts as a NOR)" },
  { build: (X, Y) => gate('NAND', gate('NOT', X), gate('NOT', Y)), law: "(A'·B')' = A + B" },
  { build: (X, Y) => gate('NOR', gate('NOT', X), gate('NOT', Y)), law: "(A' + B')' = A·B" },
  { build: (X, Y, Z) => gate('OR', gate('NAND', X, Y), Z), law: "(A·B)' = A' + B'" },
  { build: (X, Y, Z) => gate('AND', gate('NOR', X, Y), Z), law: "(A + B)' = A'·B'" },
];

/**
 * Build a random tree with exactly `gateCount` gates.
 * NOT is never placed directly on top of AND/OR (that would be NAND/NOR)
 * or on another NOT (a double negation), so trees stay natural to read.
 */
function randomTree(rng, gateCount) {
  if (gateCount === 0) return v(pick(rng, VARIABLE_NAMES));

  const useNot = rng() < 0.25;
  if (useNot) {
    const child = randomTree(rng, gateCount - 1);
    const awkward = child.type === 'gate' && ['NOT', 'AND', 'OR'].includes(child.gate);
    if (!awkward) return gate('NOT', child);
    // NOT over AND/OR becomes NAND/NOR. That leaves one gate fewer, and
    // NOT over NOT is a double negation: isGoodTree() rejects both and we retry.
    return negate(child);
  }

  const name = pick(rng, BINARY_GATES);
  const remaining = gateCount - 1;
  const leftCount = randomInt(rng, remaining + 1);
  return gate(name, randomTree(rng, leftCount), randomTree(rng, remaining - leftCount));
}

/**
 * Rename the input wires so the first three are A, B, C in a random order
 * and only a fourth input (if any) may repeat one of them. This avoids
 * dull questions like (C + B)' + B + B.
 */
function spreadVariables(rng, tree) {
  const leaves = [];
  (function walk(n) {
    if (n.type === 'var') leaves.push(n);
    if (n.type === 'gate') n.inputs.forEach(walk);
  })(tree);
  const names = shuffled(rng, VARIABLE_NAMES);
  leaves.forEach((leaf, i) => {
    leaf.name = i < names.length ? names[i] : pick(rng, VARIABLE_NAMES);
  });
}

/** Rules every quiz tree must follow. */
function isGoodTree(tree, gateCount) {
  if (countGates(tree) !== gateCount) return false;
  if (variables(tree).length < 2) return false;
  let ok = true;
  (function walk(n) {
    if (n.type !== 'gate') return;
    // No gate whose two inputs are the same wire, e.g. A·A.
    if (n.inputs.length === 2 && n.inputs[0].type === 'var' && n.inputs[1].type === 'var' && n.inputs[0].name === n.inputs[1].name) ok = false;
    // No double negation: NOT directly on NOT, NAND or NOR reads as A'' or (A + B)''.
    if (n.gate === 'NOT' && n.inputs[0].type === 'gate' && ['NOT', 'NAND', 'NOR'].includes(n.inputs[0].gate)) ok = false;
    // No gate whose output never changes, e.g. A·A' (always 0) or A + A' (always 1).
    if (isConstant(n)) ok = false;
    n.inputs.forEach(walk);
  })(tree);
  return ok;
}

/** True if a (sub)tree gives the same output for every input combination. */
export function isConstant(tree) {
  const vars = variables(tree);
  const outputs = new Set();
  for (let i = 0; i < 2 ** vars.length; i++) {
    const inputs = {};
    vars.forEach((name, k) => { inputs[name] = (i >> k) & 1; });
    outputs.add(evaluate(tree, inputs));
  }
  return outputs.size === 1;
}

/** Random 0/1 value for each variable in the tree. */
function randomInputs(rng, tree) {
  const inputs = {};
  for (const name of variables(tree)) inputs[name] = randomInt(rng, 2);
  return inputs;
}

/**
 * Create one quiz question.
 * Returns { expression, tree, inputs, answer, steps, kind, law }.
 *   kind = 'demorgan' or 'random';  law = De Morgan hint (or null)
 */
export function generateQuestion(rng = Math.random) {
  let tree;
  let kind = 'random';
  let law = null;

  if (rng() < 1 / 3) {
    const template = pick(rng, DE_MORGAN_TEMPLATES);
    const [X, Y, Z] = shuffled(rng, VARIABLE_NAMES).map(v);
    tree = template.build(X, Y, Z);
    kind = 'demorgan';
    law = template.law;
  } else {
    const gateCount = 2 + randomInt(rng, 2); // 2 or 3 gates
    // Try until the tree follows the rules (almost always within a few tries).
    do {
      tree = randomTree(rng, gateCount);
      spreadVariables(rng, tree);
    } while (!isGoodTree(tree, gateCount));
  }

  const inputs = randomInputs(rng, tree);
  const { output, steps } = trace(tree, inputs);
  return { expression: toString(tree), tree, inputs, answer: output, steps, kind, law };
}

/* ------------------------------------------------------------------ */
/* Scoring                                                             */
/* ------------------------------------------------------------------ */

/** A fresh score. */
export function newScore() {
  return { correct: 0, incorrect: 0, total: 0, streak: 0, bestStreak: 0 };
}

/** Is the user's answer (0 or 1) right? */
export function checkAnswer(question, userAnswer) {
  return Number(userAnswer) === question.answer;
}

/** Return a NEW score object with one more attempt recorded. */
export function recordAnswer(score, isCorrect) {
  const streak = isCorrect ? score.streak + 1 : 0;
  return {
    correct: score.correct + (isCorrect ? 1 : 0),
    incorrect: score.incorrect + (isCorrect ? 0 : 1),
    total: score.total + 1,
    streak,
    bestStreak: Math.max(score.bestStreak, streak),
  };
}

/** Accuracy as a whole percentage (0 when nothing has been attempted). */
export function accuracy(score) {
  return score.total === 0 ? 0 : Math.round((100 * score.correct) / score.total);
}
