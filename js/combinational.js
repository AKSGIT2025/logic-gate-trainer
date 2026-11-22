/**
 * combinational.js — combinational circuits built from the basic gates:
 * adders, subtractors, decoders, multiplexers and a BCD-to-7-segment decoder.
 *
 * "Combinational" means the outputs depend ONLY on the present inputs
 * (no memory, no clock).
 *
 * Every circuit is a pure function: inputs object in, outputs object out.
 * Bits are numbers 0/1. In multi-bit inputs the FIRST input listed is the
 * most significant bit (MSB).
 *
 * Syllabus: RTU Digital Electronics, Unit 4 (combinational circuits).
 */

import { AND, OR, NOT, XOR } from './gates.js';

/* ------------------------------------------------------------------ */
/* Adders and subtractors                                              */
/* ------------------------------------------------------------------ */

/** Half adder: adds two bits.  S = A ⊕ B,  C = A·B */
export function halfAdder({ A, B }) {
  return { S: XOR(A, B), C: AND(A, B) };
}

/**
 * Full adder: adds two bits and a carry-in.
 *   S    = A ⊕ B ⊕ Cin
 *   Cout = A·B + Cin·(A ⊕ B)
 */
export function fullAdder({ A, B, Cin }) {
  const halfSum = XOR(A, B);
  return { S: XOR(halfSum, Cin), Cout: OR(AND(A, B), AND(Cin, halfSum)) };
}

/** Half subtractor: A − B.  D = A ⊕ B,  Bo = A'·B (borrow) */
export function halfSubtractor({ A, B }) {
  return { D: XOR(A, B), Bo: AND(NOT(A), B) };
}

/**
 * Full subtractor: A − B − Bin.
 *   D    = A ⊕ B ⊕ Bin
 *   Bout = A'·B + Bin·(A ⊕ B)'
 */
export function fullSubtractor({ A, B, Bin }) {
  const halfDiff = XOR(A, B);
  return { D: XOR(halfDiff, Bin), Bout: OR(AND(NOT(A), B), AND(Bin, NOT(halfDiff))) };
}

/* ------------------------------------------------------------------ */
/* Decoders                                                            */
/* ------------------------------------------------------------------ */

/** 2-to-4 decoder: exactly one output is 1, the one numbered by AB. */
export function decoder2to4({ A, B }) {
  return {
    Y0: AND(NOT(A), NOT(B)),
    Y1: AND(NOT(A), B),
    Y2: AND(A, NOT(B)),
    Y3: AND(A, B),
  };
}

/** 3-to-8 decoder: output Yn is 1 when ABC (in binary) equals n. */
export function decoder3to8({ A, B, C }) {
  const outputs = {};
  for (let n = 0; n < 8; n++) {
    // Each output is an AND of the three inputs, each either plain or inverted.
    const a = (n >> 2) & 1 ? A : NOT(A);
    const b = (n >> 1) & 1 ? B : NOT(B);
    const c = n & 1 ? C : NOT(C);
    outputs[`Y${n}`] = AND(AND(a, b), c);
  }
  return outputs;
}

/* ------------------------------------------------------------------ */
/* Multiplexers                                                        */
/* ------------------------------------------------------------------ */

/** 2-to-1 multiplexer: the select line S picks I0 or I1.  Y = S'·I0 + S·I1 */
export function mux2to1({ S, I0, I1 }) {
  return { Y: OR(AND(NOT(S), I0), AND(S, I1)) };
}

/** 4-to-1 multiplexer: select lines S1 S0 pick one of I0–I3. */
export function mux4to1({ S1, S0, I0, I1, I2, I3 }) {
  const y = OR(
    OR(AND(AND(NOT(S1), NOT(S0)), I0), AND(AND(NOT(S1), S0), I1)),
    OR(AND(AND(S1, NOT(S0)), I2), AND(AND(S1, S0), I3)),
  );
  return { Y: y };
}

/* ------------------------------------------------------------------ */
/* BCD to 7-segment                                                    */
/* ------------------------------------------------------------------ */

/**
 * Segment layout:      a
 *                    f   b
 *                      g
 *                    e   c
 *                      d
 * Common-cathode display: 1 = segment lit. Each string lists a b c d e f g.
 * Codes 10–15 are not valid BCD, so every segment stays off.
 */
export const SEGMENTS = ['a', 'b', 'c', 'd', 'e', 'f', 'g'];
const SEVEN_SEGMENT_TABLE = [
  '1111110', // 0
  '0110000', // 1
  '1101101', // 2
  '1111001', // 3
  '0110011', // 4
  '1011011', // 5
  '1011111', // 6
  '1110000', // 7
  '1111111', // 8
  '1111011', // 9
];

/** BCD (B3 B2 B1 B0, B3 = MSB) → segments a–g. */
export function bcdTo7Segment({ B3, B2, B1, B0 }) {
  const digit = B3 * 8 + B2 * 4 + B1 * 2 + B0;
  const pattern = SEVEN_SEGMENT_TABLE[digit] ?? '0000000';
  const outputs = {};
  SEGMENTS.forEach((seg, i) => { outputs[seg] = Number(pattern[i]); });
  return outputs;
}

/* ------------------------------------------------------------------ */
/* Catalogue used by the quiz                                          */
/* ------------------------------------------------------------------ */

/**
 * Each entry: name, what it does, input and output names, the function,
 * and the textbook equations shown after an answer.
 * validInputs (optional) limits which input rows the quiz may ask.
 */
export const CIRCUITS = [
  {
    id: 'half-adder', name: 'Half adder', group: 'Adders and subtractors',
    about: 'Adds two bits. S is the sum bit, C is the carry.',
    inputs: ['A', 'B'], outputs: ['S', 'C'], run: halfAdder,
    equations: ['S = A ⊕ B', 'C = A·B'],
  },
  {
    id: 'full-adder', name: 'Full adder', group: 'Adders and subtractors',
    about: 'Adds two bits plus a carry-in from the previous column.',
    inputs: ['A', 'B', 'Cin'], outputs: ['S', 'Cout'], run: fullAdder,
    equations: ['S = A ⊕ B ⊕ Cin', 'Cout = A·B + Cin·(A ⊕ B)'],
  },
  {
    id: 'half-subtractor', name: 'Half subtractor', group: 'Adders and subtractors',
    about: 'Works out A − B. D is the difference, Bo is the borrow.',
    inputs: ['A', 'B'], outputs: ['D', 'Bo'], run: halfSubtractor,
    equations: ['D = A ⊕ B', "Bo = A'·B"],
  },
  {
    id: 'full-subtractor', name: 'Full subtractor', group: 'Adders and subtractors',
    about: 'Works out A − B − Bin, where Bin is a borrow from the previous column.',
    inputs: ['A', 'B', 'Bin'], outputs: ['D', 'Bout'], run: fullSubtractor,
    equations: ['D = A ⊕ B ⊕ Bin', "Bout = A'·B + Bin·(A ⊕ B)'"],
  },
  {
    id: 'decoder-2-4', name: '2-to-4 decoder', group: 'Decoders',
    about: 'Turns a 2-bit number AB into one active output line out of four.',
    inputs: ['A', 'B'], outputs: ['Y0', 'Y1', 'Y2', 'Y3'], run: decoder2to4,
    equations: ["Y0 = A'·B'", "Y1 = A'·B", "Y2 = A·B'", 'Y3 = A·B'],
  },
  {
    id: 'decoder-3-8', name: '3-to-8 decoder', group: 'Decoders',
    about: 'Turns a 3-bit number ABC into one active output line out of eight.',
    inputs: ['A', 'B', 'C'], outputs: ['Y0', 'Y1', 'Y2', 'Y3', 'Y4', 'Y5', 'Y6', 'Y7'], run: decoder3to8,
    equations: ["Y0 = A'·B'·C'", "Y1 = A'·B'·C", '…', 'Y7 = A·B·C'],
  },
  {
    id: 'mux-2-1', name: '2-to-1 multiplexer', group: 'Multiplexers',
    about: 'A data selector: when S = 0 the output copies I0, when S = 1 it copies I1.',
    inputs: ['S', 'I0', 'I1'], outputs: ['Y'], run: mux2to1,
    equations: ["Y = S'·I0 + S·I1"],
  },
  {
    id: 'mux-4-1', name: '4-to-1 multiplexer', group: 'Multiplexers',
    about: 'The select lines S1 S0 (a 2-bit number) choose which of I0–I3 reaches the output.',
    inputs: ['S1', 'S0', 'I0', 'I1', 'I2', 'I3'], outputs: ['Y'], run: mux4to1,
    equations: ["Y = S1'·S0'·I0 + S1'·S0·I1 + S1·S0'·I2 + S1·S0·I3"],
  },
  {
    id: 'bcd-7seg', name: 'BCD to 7-segment', group: 'Display decoder',
    about: 'Lights the segments a–g that draw the decimal digit given in BCD.',
    inputs: ['B3', 'B2', 'B1', 'B0'], outputs: SEGMENTS, run: bcdTo7Segment,
    equations: ['Digits 0–9 only; codes 1010–1111 are invalid BCD'],
    validInputs: (inputs) => inputs.B3 * 8 + inputs.B2 * 4 + inputs.B1 * 2 + inputs.B0 <= 9,
  },
];

export function getCircuit(id) {
  const circuit = CIRCUITS.find((c) => c.id === id);
  if (!circuit) throw new Error(`Unknown circuit: ${id}`);
  return circuit;
}

/** Full truth table of a catalogue circuit: rows of { inputs, outputs }. */
export function circuitTable(circuit) {
  const n = circuit.inputs.length;
  const rows = [];
  for (let i = 0; i < 2 ** n; i++) {
    const inputs = {};
    circuit.inputs.forEach((name, k) => { inputs[name] = (i >> (n - 1 - k)) & 1; });
    if (circuit.validInputs && !circuit.validInputs(inputs)) continue;
    rows.push({ inputs, outputs: circuit.run(inputs) });
  }
  return rows;
}

/** A random quiz question for one circuit. */
export function generateCombinationalQuestion(circuit, rng = Math.random) {
  const rows = circuitTable(circuit);
  const row = rows[Math.floor(rng() * rows.length)];
  return { circuit, inputs: row.inputs, expected: row.outputs };
}

/** Compare the user's outputs with the expected ones, output by output. */
export function checkOutputs(expected, given) {
  const results = {};
  let allCorrect = true;
  for (const [name, value] of Object.entries(expected)) {
    results[name] = Number(given[name]) === value;
    if (!results[name]) allCorrect = false;
  }
  return { allCorrect, results };
}
