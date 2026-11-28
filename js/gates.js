/**
 * gates.js — the basic logic gates: AND, OR, NOT, NAND, NOR, XOR and XNOR.
 *
 * Every signal in this project is a number: 0 (LOW) or 1 (HIGH).
 * Each gate is a "pure function": it only looks at its inputs and
 * returns a new bit. It never changes anything else.
 *
 * Syllabus: RTU Digital Electronics, Unit 1 (logic gates).
 */

// AND: output is 1 only when BOTH inputs are 1.
export const AND = (a, b) => a & b;

// OR: output is 1 when AT LEAST ONE input is 1.
export const OR = (a, b) => a | b;

// NOT: flips the bit. 0 becomes 1 and 1 becomes 0.
export const NOT = (a) => a ^ 1;

// NAND = NOT(AND). Output is 0 only when both inputs are 1.
export const NAND = (a, b) => NOT(AND(a, b));

// NOR = NOT(OR). Output is 1 only when both inputs are 0.
export const NOR = (a, b) => NOT(OR(a, b));

// XOR (exclusive OR): output is 1 when the inputs are DIFFERENT.
export const XOR = (a, b) => a ^ b;

// XNOR = NOT(XOR), the "equality" gate: output is 1 when the inputs are the SAME.
export const XNOR = (a, b) => NOT(XOR(a, b));

/** Lookup table so other modules can apply a gate by its name. */
export const GATES = { AND, OR, NOT, NAND, NOR, XOR, XNOR };

/** How many inputs each gate takes. */
export const GATE_INPUTS = { AND: 2, OR: 2, NOT: 1, NAND: 2, NOR: 2, XOR: 2, XNOR: 2 };

/** The Boolean expression of each gate, as written in textbooks. */
export const GATE_FORMULAS = {
  AND: 'Y = A·B',
  OR: 'Y = A + B',
  NOT: "Y = A'",
  NAND: "Y = (A·B)'",
  NOR: "Y = (A + B)'",
  XOR: 'Y = A ⊕ B',
  XNOR: "Y = (A ⊕ B)'",
};

/**
 * Apply a gate by name, e.g. applyGate('NAND', [1, 1]) → 0.
 * Throws if the gate name or the number of inputs is wrong.
 */
export function applyGate(name, inputs) {
  const gate = GATES[name];
  if (!gate) throw new Error(`Unknown gate: ${name}`);
  if (inputs.length !== GATE_INPUTS[name]) {
    throw new Error(`${name} needs ${GATE_INPUTS[name]} input(s), got ${inputs.length}`);
  }
  return gate(...inputs);
}

/**
 * Build the truth table of one gate by trying every input combination.
 * Returns rows like { inputs: [0, 1], output: 1 }.
 */
export function gateTruthTable(name) {
  const n = GATE_INPUTS[name];
  const rows = [];
  for (let i = 0; i < 2 ** n; i++) {
    // Turn the row number into bits, most significant bit first.
    const inputs = [];
    for (let bit = n - 1; bit >= 0; bit--) inputs.push((i >> bit) & 1);
    rows.push({ inputs, output: applyGate(name, inputs) });
  }
  return rows;
}
