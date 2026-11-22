/**
 * flipflops.js — flip-flops and counters (sequential circuits).
 *
 * "Sequential" means the output depends on the inputs AND on the stored
 * state Q. A flip-flop only changes Q on a clock edge; between edges it
 * remembers its value. Here, one call to nextQ = one clock edge.
 *
 * Syllabus: RTU Digital Electronics, Unit 5 (flip-flops, counters).
 */

import { AND, OR, NOT, XOR } from './gates.js';

/* ------------------------------------------------------------------ */
/* Flip-flops                                                          */
/* ------------------------------------------------------------------ */

/**
 * Characteristic equations (Q = present state, Q⁺ = next state):
 *   SR:  Q⁺ = S + R'·Q     (S = R = 1 is not allowed)
 *   JK:  Q⁺ = J·Q' + K'·Q
 *   D:   Q⁺ = D
 *   T:   Q⁺ = T ⊕ Q
 */
export const FLIP_FLOPS = {
  SR: {
    name: 'SR flip-flop',
    inputs: ['S', 'R'],
    equation: "Q⁺ = S + R'·Q   (S·R = 0)",
    about: 'S (set) makes Q = 1, R (reset) makes Q = 0. S = R = 1 is not allowed.',
    next: ({ S, R }, Q) => (S && R ? null : OR(S, AND(NOT(R), Q))),
  },
  JK: {
    name: 'JK flip-flop',
    inputs: ['J', 'K'],
    equation: "Q⁺ = J·Q' + K'·Q",
    about: 'Like SR, but J = K = 1 is allowed: it toggles Q.',
    next: ({ J, K }, Q) => OR(AND(J, NOT(Q)), AND(NOT(K), Q)),
  },
  D: {
    name: 'D flip-flop',
    inputs: ['D'],
    equation: 'Q⁺ = D',
    about: 'Q copies D at each clock edge. Used to store one bit.',
    next: ({ D }) => D,
  },
  T: {
    name: 'T flip-flop',
    inputs: ['T'],
    equation: 'Q⁺ = T ⊕ Q',
    about: 'T = 1 toggles Q at each clock edge; T = 0 keeps it.',
    next: ({ T }, Q) => XOR(T, Q),
  },
};

/**
 * Next state of a flip-flop after one clock edge.
 * Returns 0 or 1, or null for the forbidden SR input S = R = 1.
 */
export function nextQ(type, inputs, Q) {
  const ff = FLIP_FLOPS[type];
  if (!ff) throw new Error(`Unknown flip-flop: ${type}`);
  return ff.next(inputs, Q);
}

/** Describe what an edge did: Set, Reset, No change, Toggle or Invalid. */
export function actionName(before, after) {
  if (after === null) return 'Invalid';
  if (before === after) return 'No change';
  return after === 1 ? 'Set' : 'Reset';
}

/**
 * Characteristic table: every input combination with Q = 0 and Q = 1.
 * Rows: { inputs, Q, next, action }.
 */
export function characteristicTable(type) {
  const { inputs: names } = FLIP_FLOPS[type];
  const rows = [];
  for (let i = 0; i < 2 ** names.length; i++) {
    const inputs = {};
    names.forEach((name, k) => { inputs[name] = (i >> (names.length - 1 - k)) & 1; });
    for (const Q of [0, 1]) {
      const next = nextQ(type, inputs, Q);
      rows.push({ inputs, Q, next, action: actionName(Q, next) });
    }
  }
  return rows;
}

/**
 * Short summary table, as written in textbooks: for each input combination,
 * what happens to Q (e.g. JK 1 1 → "Toggle").
 */
export function summaryTable(type) {
  const { inputs: names } = FLIP_FLOPS[type];
  const rows = [];
  for (let i = 0; i < 2 ** names.length; i++) {
    const inputs = {};
    names.forEach((name, k) => { inputs[name] = (i >> (names.length - 1 - k)) & 1; });
    const from0 = nextQ(type, inputs, 0);
    const from1 = nextQ(type, inputs, 1);
    let result;
    if (from0 === null) result = 'Invalid';
    else if (from0 === 0 && from1 === 1) result = 'No change (Q)';
    else if (from0 === 1 && from1 === 0) result = "Toggle (Q')";
    else result = from0 === 1 ? 'Set (1)' : 'Reset (0)';
    rows.push({ inputs, result });
  }
  return rows;
}

/**
 * Run a flip-flop through a sequence of clock edges.
 * @param type     'SR' | 'JK' | 'D' | 'T'
 * @param q0       starting Q
 * @param sequence inputs at each clock edge, e.g. [{ J: 1, K: 0 }, ...]
 * @returns one entry per edge: { inputs, before, after, action }.
 *          After an invalid SR edge the state is unknown, so later
 *          entries have after = null as well.
 */
export function simulateFlipFlop(type, q0, sequence) {
  const steps = [];
  let Q = q0;
  for (const inputs of sequence) {
    const after = Q === null ? null : nextQ(type, inputs, Q);
    steps.push({ inputs, before: Q, after, action: Q === null ? 'Unknown' : actionName(Q, after) });
    Q = after;
  }
  return steps;
}

/** Random flip-flop trace question with `pulses` clock edges. */
export function generateFlipFlopQuestion(type, rng = Math.random, pulses = 6) {
  const { inputs: names } = FLIP_FLOPS[type];
  const bit = () => (rng() < 0.5 ? 0 : 1);
  const sequence = [];
  while (sequence.length < pulses) {
    const inputs = {};
    for (const name of names) inputs[name] = bit();
    if (type === 'SR' && inputs.S && inputs.R) continue; // never ask the forbidden input
    sequence.push(inputs);
  }
  const q0 = bit();
  const steps = simulateFlipFlop(type, q0, sequence);
  return { type, q0, sequence, answer: steps.map((s) => s.after), steps };
}

/* ------------------------------------------------------------------ */
/* Counters                                                            */
/* ------------------------------------------------------------------ */

/** Number of flip-flops needed for a mod-n counter: smallest b with 2^b ≥ n. */
export function bitsFor(modulus) {
  return Math.max(1, Math.ceil(Math.log2(modulus)));
}

/** Number → binary string with a fixed number of bits, e.g. (5, 4) → '0101'. */
export function toBinary(n, bits) {
  return n.toString(2).padStart(bits, '0');
}

/**
 * Next state of a counter (the arithmetic view).
 *   up:   0 → 1 → … → n−1 → 0
 *   down: n−1 → … → 1 → 0 → n−1
 */
export function nextCount(state, { modulus, direction }) {
  if (direction === 'up') return (state + 1) % modulus;
  return (state - 1 + modulus) % modulus;
}

/** The full counting sequence starting from 0 (or n−1 for a down counter). */
export function countSequence({ modulus, direction }) {
  const states = [];
  let s = direction === 'up' ? 0 : modulus - 1;
  for (let i = 0; i < modulus; i++) {
    states.push(s);
    s = nextCount(s, { modulus, direction });
  }
  return states;
}

/**
 * Next state worked out the way the hardware does it: a synchronous
 * counter built from T flip-flops (this is the gate-level view).
 *
 *   Up counter:   flip-flop i toggles when ALL lower bits are 1.
 *   Down counter: flip-flop i toggles when ALL lower bits are 0.
 *   Mod-n:        up — when the count would reach n, clear to 0;
 *                 down — when the count leaves 0, load n−1.
 */
export function nextCountFromFlipFlops(state, { modulus, direction }) {
  const bits = bitsFor(modulus);
  const Q = [];
  for (let i = 0; i < bits; i++) Q.push((state >> i) & 1); // Q[0] = least significant bit

  const next = [];
  let allLower = 1; // AND of the lower bits (or of their complements)
  for (let i = 0; i < bits; i++) {
    const T = allLower; // bit 0 always toggles
    next.push(XOR(T, Q[i]));
    allLower = AND(allLower, direction === 'up' ? Q[i] : NOT(Q[i]));
  }
  let value = next.reduce((sum, bit, i) => sum + (bit << i), 0);

  if (direction === 'up' && value >= modulus) value = 0; // clear
  if (direction === 'down' && state === 0) value = modulus - 1; // load n−1
  return value;
}

/** Name of a counter as students would say it. */
export function counterName({ modulus, direction }) {
  const bits = bitsFor(modulus);
  const word = direction === 'up' ? 'up' : 'down';
  if (2 ** bits === modulus) return `${bits}-bit binary ${word} counter`;
  if (modulus === 10) return `Mod-10 (decade) ${word} counter`;
  return `Mod-${modulus} ${word} counter`;
}

const COUNTER_KINDS = [
  { modulus: 8, direction: 'up' },
  { modulus: 8, direction: 'down' },
  { modulus: 16, direction: 'up' },
  { modulus: 16, direction: 'down' },
  { modulus: 4, direction: 'up' },
  { modulus: 5, direction: 'up' },
  { modulus: 6, direction: 'up' },
  { modulus: 6, direction: 'down' },
  { modulus: 10, direction: 'up' },
  { modulus: 10, direction: 'down' },
  { modulus: 12, direction: 'up' },
];

/**
 * Random counter question: given the present state, predict the next
 * `steps` states. Pass `kind` to choose the counter, or leave it random.
 */
export function generateCounterQuestion(rng = Math.random, kind = null, steps = 3) {
  const counter = kind ?? COUNTER_KINDS[Math.floor(rng() * COUNTER_KINDS.length)];
  const start = Math.floor(rng() * counter.modulus);
  const answer = [];
  let s = start;
  for (let i = 0; i < steps; i++) {
    s = nextCount(s, counter);
    answer.push(s);
  }
  return { counter, bits: bitsFor(counter.modulus), start, answer, name: counterName(counter) };
}

export { COUNTER_KINDS };
