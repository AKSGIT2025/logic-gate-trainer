/**
 * combinational.js — combinational circuits built from the basic gates:
 * adders and subtractors (half, full, 4-bit parallel, BCD), comparators,
 * decoders, encoders (plain and priority), multiplexers, demultiplexers,
 * code converters (Gray, Excess-3, 7-segment) and parity generators/checkers.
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

import { AND, OR, NOT, XOR, XNOR } from './gates.js';

/** Read some bits as a binary number, first name = MSB: value(inputs, ['A1','A0']). */
export const value = (bits, names) => names.reduce((n, name) => n * 2 + bits[name], 0);

/** The bits of some names as text, e.g. "1011". */
const bitText = (bits, names) => names.map((n) => bits[n]).join('');

/** Names like A3 A2 A1 A0 for an n-bit number called `letter`. */
const word = (letter, n) => Array.from({ length: n }, (_, i) => `${letter}${n - 1 - i}`);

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

/** 1-to-4 demultiplexer: the data bit D goes to the output chosen by S1 S0. */
export function demux1to4({ D, S1, S0 }) {
  return {
    Y0: AND(AND(NOT(S1), NOT(S0)), D),
    Y1: AND(AND(NOT(S1), S0), D),
    Y2: AND(AND(S1, NOT(S0)), D),
    Y3: AND(AND(S1, S0), D),
  };
}

/* ------------------------------------------------------------------ */
/* Encoders                                                            */
/* ------------------------------------------------------------------ */

/**
 * 4-to-2 encoder: exactly one input line D0–D3 is 1; the output Y1 Y0 is
 * its number in binary.  Y1 = D2 + D3,  Y0 = D1 + D3
 */
export function encoder4to2({ D3, D2, D1, D0 }) {
  void D0; // D0 gives code 00, so no gate needs it
  return { Y1: OR(D2, D3), Y0: OR(D1, D3) };
}

/** 8-to-3 encoder (octal to binary): exactly one of D0–D7 is 1. */
export function encoder8to3({ D7, D6, D5, D4, D3, D2, D1 }) {
  return {
    Y2: OR(OR(D4, D5), OR(D6, D7)),
    Y1: OR(OR(D2, D3), OR(D6, D7)),
    Y0: OR(OR(D1, D3), OR(D5, D7)),
  };
}

/**
 * 4-to-2 priority encoder: several inputs may be 1; the highest-numbered
 * one wins (D3 has the highest priority). V = 1 means "some input is 1".
 *   Y1 = D3 + D2,   Y0 = D3 + D2'·D1,   V = D3 + D2 + D1 + D0
 */
export function priorityEncoder4to2({ D3, D2, D1, D0 }) {
  return {
    Y1: OR(D3, D2),
    Y0: OR(D3, AND(NOT(D2), D1)),
    V: OR(OR(D3, D2), OR(D1, D0)),
  };
}

/* ------------------------------------------------------------------ */
/* Comparators                                                         */
/* ------------------------------------------------------------------ */

/** 1-bit magnitude comparator: G (A > B), E (A = B), L (A < B). */
export function comparator1bit({ A, B }) {
  return { G: AND(A, NOT(B)), E: XNOR(A, B), L: AND(NOT(A), B) };
}

/**
 * 2-bit magnitude comparator: compares A1 A0 with B1 B0.
 * The higher bit decides first; the lower bit only matters when the
 * higher bits are equal (x1 = A1 ⊙ B1).
 */
export function comparator2bit({ A1, A0, B1, B0 }) {
  const x1 = XNOR(A1, B1);
  const x0 = XNOR(A0, B0);
  return {
    G: OR(AND(A1, NOT(B1)), AND(x1, AND(A0, NOT(B0)))),
    E: AND(x1, x0),
    L: OR(AND(NOT(A1), B1), AND(x1, AND(NOT(A0), B0))),
  };
}

/* ------------------------------------------------------------------ */
/* Code converters                                                     */
/* ------------------------------------------------------------------ */

/** 4-bit binary to Gray code: keep the MSB, then XOR each pair of neighbours. */
export function binaryToGray({ B3, B2, B1, B0 }) {
  return { G3: B3, G2: XOR(B3, B2), G1: XOR(B2, B1), G0: XOR(B1, B0) };
}

/** 4-bit Gray code to binary: keep the MSB, then XOR each binary bit with the next Gray bit. */
export function grayToBinary({ G3, G2, G1, G0 }) {
  const B3 = G3;
  const B2 = XOR(B3, G2);
  const B1 = XOR(B2, G1);
  const B0 = XOR(B1, G0);
  return { B3, B2, B1, B0 };
}

/**
 * BCD to Excess-3: output = input + 3 (inputs 0–9 only).
 *   E3 = B3 + B2·(B1 + B0)     E2 = B2'·(B1 + B0) + B2·B1'·B0'
 *   E1 = (B1 ⊕ B0)'            E0 = B0'
 */
export function bcdToExcess3({ B3, B2, B1, B0 }) {
  const b1OrB0 = OR(B1, B0);
  return {
    E3: OR(B3, AND(B2, b1OrB0)),
    E2: OR(AND(NOT(B2), b1OrB0), AND(B2, AND(NOT(B1), NOT(B0)))),
    E1: XNOR(B1, B0),
    E0: NOT(B0),
  };
}

/* ------------------------------------------------------------------ */
/* Parity                                                              */
/* ------------------------------------------------------------------ */

/** Even parity generator: P makes the total number of 1s (A, B, C, P) even. */
export function evenParityGenerator({ A, B, C }) {
  return { P: XOR(XOR(A, B), C) };
}

/** Even parity checker: E = 1 flags an error (an odd number of 1s arrived). */
export function evenParityChecker({ A, B, C, P }) {
  return { E: XOR(XOR(A, B), XOR(C, P)) };
}

/* ------------------------------------------------------------------ */
/* Multi-bit adders                                                    */
/* ------------------------------------------------------------------ */

/**
 * 4-bit parallel (ripple-carry) adder: four full adders in a chain. The
 * carry out of each column is the carry in of the next column.
 */
export function rippleAdder4({ A3, A2, A1, A0, B3, B2, B1, B0, Cin }) {
  const c0 = fullAdder({ A: A0, B: B0, Cin });
  const c1 = fullAdder({ A: A1, B: B1, Cin: c0.Cout });
  const c2 = fullAdder({ A: A2, B: B2, Cin: c1.Cout });
  const c3 = fullAdder({ A: A3, B: B3, Cin: c2.Cout });
  return { Cout: c3.Cout, S3: c3.S, S2: c2.S, S1: c1.S, S0: c0.S };
}

/**
 * BCD adder: adds two BCD digits (0–9).
 * 1. A 4-bit adder gives the binary sum K Z3 Z2 Z1 Z0.
 * 2. If the sum is above 9 (C = K + Z3·Z2 + Z3·Z1), a second adder adds
 *    0110 (six) to skip the six unused codes, and C is the decimal carry.
 */
export function bcdAdder({ A3, A2, A1, A0, B3, B2, B1, B0 }) {
  const z = rippleAdder4({ A3, A2, A1, A0, B3, B2, B1, B0, Cin: 0 });
  const C = OR(z.Cout, OR(AND(z.S3, z.S2), AND(z.S3, z.S1)));
  const fixed = rippleAdder4({ A3: z.S3, A2: z.S2, A1: z.S1, A0: z.S0, B3: 0, B2: C, B1: C, B0: 0, Cin: 0 });
  return { C, S3: fixed.S3, S2: fixed.S2, S1: fixed.S1, S0: fixed.S0 };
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

/** True when exactly one of the named inputs is 1 (allowed rows of a plain encoder). */
const oneHot = (names) => (bits) => names.filter((n) => bits[n] === 1).length === 1;

/** True when the named bits form a BCD digit (0–9). */
const isBcd = (names) => (bits) => value(bits, names) <= 9;

const A4 = word('A', 4);
const B4 = word('B', 4);
const S4 = word('S', 4);

/**
 * Each entry: name, what it does, input and output names, the function,
 * and the textbook equations shown after an answer. Optional:
 *   validInputs(inputs)   which input rows the quiz may ask (others are invalid)
 *   note(inputs)          a line shown with the question, e.g. "A = 1011 = 11"
 *   explain(inputs, out)  worked steps shown after checking
 */
export const CIRCUITS = [
  /* ---------- Adders and subtractors ---------- */
  {
    id: 'half-adder', name: 'Half adder', group: 'Adders and subtractors',
    about: 'Adds two bits. S is the sum bit, C is the carry.',
    inputs: ['A', 'B'], outputs: ['S', 'C'], run: halfAdder,
    equations: ['S = A ⊕ B', 'C = A·B'],
    explain: (i, o) => [`${i.A} + ${i.B} = ${i.A + i.B} in decimal = ${o.C}${o.S} in binary, so C = ${o.C} and S = ${o.S}.`],
  },
  {
    id: 'full-adder', name: 'Full adder', group: 'Adders and subtractors',
    about: 'Adds two bits plus a carry-in from the previous column.',
    inputs: ['A', 'B', 'Cin'], outputs: ['S', 'Cout'], run: fullAdder,
    equations: ['S = A ⊕ B ⊕ Cin', 'Cout = A·B + Cin·(A ⊕ B)'],
    explain: (i, o) => [`${i.A} + ${i.B} + ${i.Cin} = ${i.A + i.B + i.Cin} in decimal = ${o.Cout}${o.S} in binary, so Cout = ${o.Cout} and S = ${o.S}.`],
  },
  {
    id: 'half-subtractor', name: 'Half subtractor', group: 'Adders and subtractors',
    about: 'Works out A − B. D is the difference, Bo is the borrow.',
    inputs: ['A', 'B'], outputs: ['D', 'Bo'], run: halfSubtractor,
    equations: ['D = A ⊕ B', "Bo = A'·B"],
    explain: (i, o) => [i.A < i.B
      ? `${i.A} − ${i.B} needs a borrow: (2 + ${i.A}) − ${i.B} = ${o.D}, so D = ${o.D} and Bo = 1.`
      : `${i.A} − ${i.B} = ${o.D} with no borrow, so D = ${o.D} and Bo = 0.`],
  },
  {
    id: 'full-subtractor', name: 'Full subtractor', group: 'Adders and subtractors',
    about: 'Works out A − B − Bin, where Bin is a borrow from the previous column.',
    inputs: ['A', 'B', 'Bin'], outputs: ['D', 'Bout'], run: fullSubtractor,
    equations: ['D = A ⊕ B ⊕ Bin', "Bout = A'·B + Bin·(A ⊕ B)'"],
    explain: (i, o) => [`${i.A} − ${i.B} − ${i.Bin} = ${i.A - i.B - i.Bin}.`,
      o.Bout ? `That is below 0, so borrow 2: ${i.A - i.B - i.Bin} + 2 = ${o.D}. D = ${o.D}, Bout = 1.` : `No borrow needed: D = ${o.D}, Bout = 0.`],
  },
  {
    id: 'ripple-adder-4', name: '4-bit parallel adder', group: 'Adders and subtractors',
    about: 'Four full adders in a chain (ripple carry). Adds A3–A0, B3–B0 and a carry-in.',
    inputs: [...A4, ...B4, 'Cin'], outputs: ['Cout', ...S4], run: rippleAdder4,
    equations: ['Column k: Sk = Ak ⊕ Bk ⊕ Ck', 'Carry to the next column: Ck+1 = Ak·Bk + Ck·(Ak ⊕ Bk)', 'C0 = Cin, Cout = C4'],
    note: (i) => `A = ${bitText(i, A4)} (${value(i, A4)}),  B = ${bitText(i, B4)} (${value(i, B4)}),  Cin = ${i.Cin}`,
    explain: (i, o) => {
      const steps = [];
      let carry = i.Cin;
      for (let k = 0; k < 4; k++) {
        const a = i[`A${k}`], b = i[`B${k}`];
        const total = a + b + carry;
        steps.push(`Column ${k}: ${a} + ${b} + carry ${carry} = ${total} → S${k} = ${total & 1}, carry ${total >> 1}`);
        carry = total >> 1;
      }
      steps.push(`Check: ${value(i, A4)} + ${value(i, B4)} + ${i.Cin} = ${value(o, ['Cout', ...S4])} = ${bitText(o, ['Cout', ...S4])} in binary.`);
      return steps;
    },
  },
  {
    id: 'bcd-adder', name: 'BCD adder', group: 'Adders and subtractors',
    about: 'Adds two BCD digits (0–9). If the binary sum is more than 9, it adds 0110 to correct it.',
    inputs: [...A4, ...B4], outputs: ['C', ...S4], run: bcdAdder,
    equations: ['1. Binary sum: K Z3 Z2 Z1 Z0 = A + B', 'Correction needed when C = K + Z3·Z2 + Z3·Z1', '2. If C = 1, add 0110 to Z3 Z2 Z1 Z0'],
    validInputs: (i) => isBcd(A4)(i) && isBcd(B4)(i),
    note: (i) => `A = ${bitText(i, A4)} (digit ${value(i, A4)}),  B = ${bitText(i, B4)} (digit ${value(i, B4)})`,
    explain: (i, o) => {
      const sum = value(i, A4) + value(i, B4);
      const bin = sum.toString(2).padStart(5, '0');
      return [
        `Binary sum: ${value(i, A4)} + ${value(i, B4)} = ${sum} = ${bin}.`,
        sum > 9 ? `${sum} is more than 9, so add 0110: ${bin} + 0110 → C = 1, S = ${bitText(o, S4)} (digits 1 and ${sum - 10}).`
          : `${sum} is 9 or less, so no correction: C = 0, S = ${bitText(o, S4)}.`,
      ];
    },
  },

  /* ---------- Comparators ---------- */
  {
    id: 'comparator-1', name: '1-bit comparator', group: 'Comparators',
    about: 'Compares two bits. G means A > B, E means A = B, L means A < B.',
    inputs: ['A', 'B'], outputs: ['G', 'E', 'L'], run: comparator1bit,
    equations: ["G = A·B'", "E = (A ⊕ B)' = A ⊙ B", "L = A'·B"],
    explain: (i) => [`A = ${i.A} and B = ${i.B}, so ${i.A > i.B ? 'A > B: G = 1' : i.A === i.B ? 'A = B: E = 1' : 'A < B: L = 1'}, and the other two outputs are 0.`],
  },
  {
    id: 'comparator-2', name: '2-bit comparator', group: 'Comparators',
    about: 'Compares the 2-bit numbers A1 A0 and B1 B0. G: A > B, E: A = B, L: A < B.',
    inputs: ['A1', 'A0', 'B1', 'B0'], outputs: ['G', 'E', 'L'], run: comparator2bit,
    equations: ["x1 = (A1 ⊕ B1)', x0 = (A0 ⊕ B0)'  (1 when the bits are equal)", "G = A1·B1' + x1·A0·B0'", 'E = x1·x0', "L = A1'·B1 + x1·A0'·B0"],
    note: (i) => `A = ${i.A1}${i.A0} (${value(i, ['A1', 'A0'])}),  B = ${i.B1}${i.B0} (${value(i, ['B1', 'B0'])})`,
    explain: (i) => {
      const a = value(i, ['A1', 'A0']), b = value(i, ['B1', 'B0']);
      const first = i.A1 !== i.B1 ? `The high bits differ (A1 = ${i.A1}, B1 = ${i.B1}), so they decide.` : `The high bits are equal (${i.A1}), so the low bits A0 = ${i.A0}, B0 = ${i.B0} decide.`;
      return [first, `${a} ${a > b ? '>' : a === b ? '=' : '<'} ${b}, so ${a > b ? 'G' : a === b ? 'E' : 'L'} = 1.`];
    },
  },

  /* ---------- Decoders and encoders ---------- */
  {
    id: 'decoder-2-4', name: '2-to-4 decoder', group: 'Decoders and encoders',
    about: 'Turns a 2-bit number AB into one active output line out of four.',
    inputs: ['A', 'B'], outputs: ['Y0', 'Y1', 'Y2', 'Y3'], run: decoder2to4,
    equations: ["Y0 = A'·B'", "Y1 = A'·B", "Y2 = A·B'", 'Y3 = A·B'],
    explain: (i) => [`AB = ${i.A}${i.B} = ${value(i, ['A', 'B'])}, so only Y${value(i, ['A', 'B'])} is 1.`],
  },
  {
    id: 'decoder-3-8', name: '3-to-8 decoder', group: 'Decoders and encoders',
    about: 'Turns a 3-bit number ABC into one active output line out of eight.',
    inputs: ['A', 'B', 'C'], outputs: ['Y0', 'Y1', 'Y2', 'Y3', 'Y4', 'Y5', 'Y6', 'Y7'], run: decoder3to8,
    equations: ["Y0 = A'·B'·C'", "Y1 = A'·B'·C", '…', 'Y7 = A·B·C', 'Each output is one minterm of A, B, C'],
    explain: (i) => [`ABC = ${bitText(i, ['A', 'B', 'C'])} = ${value(i, ['A', 'B', 'C'])}, so only Y${value(i, ['A', 'B', 'C'])} is 1.`],
  },
  {
    id: 'encoder-4-2', name: '4-to-2 encoder', group: 'Decoders and encoders',
    about: 'The reverse of a decoder: exactly one input line is 1, and the output Y1 Y0 gives its number.',
    inputs: ['D3', 'D2', 'D1', 'D0'], outputs: ['Y1', 'Y0'], run: encoder4to2,
    equations: ['Y1 = D2 + D3', 'Y0 = D1 + D3'],
    validInputs: oneHot(['D3', 'D2', 'D1', 'D0']),
    explain: (i, o) => {
      const n = [0, 1, 2, 3].find((k) => i[`D${k}`]);
      return [`Line D${n} is active, and ${n} in binary is ${o.Y1}${o.Y0}.`];
    },
  },
  {
    id: 'encoder-8-3', name: '8-to-3 encoder', group: 'Decoders and encoders',
    about: 'Octal to binary: exactly one of D0–D7 is 1, and Y2 Y1 Y0 gives its number.',
    inputs: word('D', 8), outputs: ['Y2', 'Y1', 'Y0'], run: encoder8to3,
    equations: ['Y2 = D4 + D5 + D6 + D7', 'Y1 = D2 + D3 + D6 + D7', 'Y0 = D1 + D3 + D5 + D7'],
    validInputs: oneHot(word('D', 8)),
    explain: (i, o) => {
      const n = [0, 1, 2, 3, 4, 5, 6, 7].find((k) => i[`D${k}`]);
      return [`Line D${n} is active, and ${n} in binary is ${o.Y2}${o.Y1}${o.Y0}.`];
    },
  },
  {
    id: 'priority-encoder', name: '4-to-2 priority encoder', group: 'Decoders and encoders',
    about: 'Several inputs may be 1 at once; the highest-numbered one wins (D3 first). V = 1 means at least one input is 1.',
    inputs: ['D3', 'D2', 'D1', 'D0'], outputs: ['Y1', 'Y0', 'V'], run: priorityEncoder4to2,
    equations: ['Y1 = D3 + D2', "Y0 = D3 + D2'·D1", 'V = D3 + D2 + D1 + D0'],
    explain: (i, o) => {
      const n = [3, 2, 1, 0].find((k) => i[`D${k}`]);
      return n === undefined
        ? ['No input is 1, so V = 0 (and Y1 Y0 = 00 means nothing).']
        : [`The highest active line is D${n}, so Y1 Y0 = ${o.Y1}${o.Y0} (${n}) and V = 1. Lower lines are ignored.`];
    },
  },

  /* ---------- Multiplexers and demultiplexers ---------- */
  {
    id: 'mux-2-1', name: '2-to-1 multiplexer', group: 'Multiplexers and demultiplexers',
    about: 'A data selector: when S = 0 the output copies I0, when S = 1 it copies I1.',
    inputs: ['S', 'I0', 'I1'], outputs: ['Y'], run: mux2to1,
    equations: ["Y = S'·I0 + S·I1"],
    explain: (i, o) => [`S = ${i.S} selects I${i.S}, which is ${o.Y}. So Y = ${o.Y}.`],
  },
  {
    id: 'mux-4-1', name: '4-to-1 multiplexer', group: 'Multiplexers and demultiplexers',
    about: 'The select lines S1 S0 (a 2-bit number) choose which of I0–I3 reaches the output.',
    inputs: ['S1', 'S0', 'I0', 'I1', 'I2', 'I3'], outputs: ['Y'], run: mux4to1,
    equations: ["Y = S1'·S0'·I0 + S1'·S0·I1 + S1·S0'·I2 + S1·S0·I3"],
    explain: (i, o) => [`S1 S0 = ${i.S1}${i.S0} = ${value(i, ['S1', 'S0'])}, which selects I${value(i, ['S1', 'S0'])} = ${o.Y}. So Y = ${o.Y}.`],
  },
  {
    id: 'demux-1-4', name: '1-to-4 demultiplexer', group: 'Multiplexers and demultiplexers',
    about: 'The reverse of a multiplexer: the data bit D is sent to the output line chosen by S1 S0. The other lines stay 0.',
    inputs: ['D', 'S1', 'S0'], outputs: ['Y0', 'Y1', 'Y2', 'Y3'], run: demux1to4,
    equations: ["Y0 = S1'·S0'·D", "Y1 = S1'·S0·D", "Y2 = S1·S0'·D", 'Y3 = S1·S0·D'],
    explain: (i) => [`S1 S0 = ${i.S1}${i.S0} = ${value(i, ['S1', 'S0'])}, so D = ${i.D} goes to Y${value(i, ['S1', 'S0'])}; every other output is 0.`],
  },

  /* ---------- Code converters ---------- */
  {
    id: 'binary-gray', name: 'Binary to Gray code', group: 'Code converters',
    about: 'Converts a 4-bit binary number to Gray code, where neighbouring numbers differ in only one bit.',
    inputs: word('B', 4), outputs: word('G', 4), run: binaryToGray,
    equations: ['G3 = B3', 'G2 = B3 ⊕ B2', 'G1 = B2 ⊕ B1', 'G0 = B1 ⊕ B0'],
    note: (i) => `Binary ${bitText(i, word('B', 4))} = ${value(i, word('B', 4))}`,
    explain: (i, o) => [`Copy the MSB: G3 = ${o.G3}.`, `Then XOR each pair of neighbours: ${i.B3}⊕${i.B2} = ${o.G2}, ${i.B2}⊕${i.B1} = ${o.G1}, ${i.B1}⊕${i.B0} = ${o.G0}.`,
      `Gray code: ${bitText(o, word('G', 4))}`],
  },
  {
    id: 'gray-binary', name: 'Gray to binary code', group: 'Code converters',
    about: 'Converts 4-bit Gray code back to binary.',
    inputs: word('G', 4), outputs: word('B', 4), run: grayToBinary,
    equations: ['B3 = G3', 'B2 = B3 ⊕ G2', 'B1 = B2 ⊕ G1', 'B0 = B1 ⊕ G0'],
    explain: (i, o) => [`Copy the MSB: B3 = ${o.B3}.`, `Each next binary bit = previous binary bit ⊕ next Gray bit: ${o.B3}⊕${i.G2} = ${o.B2}, ${o.B2}⊕${i.G1} = ${o.B1}, ${o.B1}⊕${i.G0} = ${o.B0}.`,
      `Binary ${bitText(o, word('B', 4))} = ${value(o, word('B', 4))}`],
  },
  {
    id: 'bcd-excess3', name: 'BCD to Excess-3', group: 'Code converters',
    about: 'Excess-3 code is the BCD digit plus 3 (0011). Inputs are digits 0–9.',
    inputs: word('B', 4), outputs: word('E', 4), run: bcdToExcess3,
    equations: ['E3 = B3 + B2·(B1 + B0)', "E2 = B2'·(B1 + B0) + B2·B1'·B0'", "E1 = (B1 ⊕ B0)'", "E0 = B0'"],
    validInputs: isBcd(word('B', 4)),
    note: (i) => `BCD ${bitText(i, word('B', 4))} = digit ${value(i, word('B', 4))}`,
    explain: (i, o) => [`${value(i, word('B', 4))} + 3 = ${value(o, word('E', 4))} = ${bitText(o, word('E', 4))} in binary.`],
  },
  {
    id: 'bcd-7seg', name: 'BCD to 7-segment', group: 'Code converters',
    about: 'Lights the segments a–g that draw the decimal digit given in BCD.',
    inputs: ['B3', 'B2', 'B1', 'B0'], outputs: SEGMENTS, run: bcdTo7Segment,
    equations: ['Digits 0–9 only; codes 1010–1111 are invalid BCD'],
    validInputs: isBcd(['B3', 'B2', 'B1', 'B0']),
    note: (i) => `Binary ${bitText(i, word('B', 4))} = digit ${value(i, word('B', 4))}`,
  },

  /* ---------- Parity ---------- */
  {
    id: 'parity-gen', name: 'Even parity generator', group: 'Parity',
    about: 'Makes the parity bit P so that A, B, C and P together contain an even number of 1s.',
    inputs: ['A', 'B', 'C'], outputs: ['P'], run: evenParityGenerator,
    equations: ['P = A ⊕ B ⊕ C'],
    explain: (i, o) => {
      const ones = i.A + i.B + i.C;
      return [`A, B, C contain ${ones} one${ones === 1 ? '' : 's'}, which is ${ones % 2 ? 'odd' : 'even'}, so P = ${o.P} to make the total even.`];
    },
  },
  {
    id: 'parity-check', name: 'Even parity checker', group: 'Parity',
    about: 'Receives A, B, C and the parity bit P. E = 1 means an error: the number of 1s is odd.',
    inputs: ['A', 'B', 'C', 'P'], outputs: ['E'], run: evenParityChecker,
    equations: ['E = A ⊕ B ⊕ C ⊕ P'],
    explain: (i, o) => {
      const ones = i.A + i.B + i.C + i.P;
      return [`The four bits contain ${ones} one${ones === 1 ? '' : 's'} (${ones % 2 ? 'odd' : 'even'}), so E = ${o.E}${o.E ? ': an error' : ': no error'}.`];
    },
  },
];

/** The groups of the catalogue, in order: [{ group, circuits }]. */
export function circuitGroups() {
  const groups = [];
  for (const c of CIRCUITS) {
    let g = groups.find((x) => x.group === c.group);
    if (!g) groups.push(g = { group: c.group, circuits: [] });
    g.circuits.push(c);
  }
  return groups;
}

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
