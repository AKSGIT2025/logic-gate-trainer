/**
 * circuit.js — the logic behind the circuit builder.
 *
 * A circuit is a list of parts joined by wires:
 *   part: { id, type, label, x, y, value }
 *         type is 'INPUT' (a switch), 'OUTPUT' (a lamp) or a gate name.
 *   wire: { id, from, to, pin }  — from a part's output to input `pin` of another part.
 *
 * Signals flow from INPUT switches, through gates, to OUTPUT lamps.
 * This file only does logic (no drawing), so it can be unit-tested.
 *
 * Syllabus: RTU Digital Electronics, Units 1–2 (gates, realising Boolean
 * expressions as circuits, universal gates).
 */

import { GATES, GATE_INPUTS } from './gates.js';
import { gate as gateNode, toString } from './parser.js';
import { equivalent } from './minimize.js';

export const PART_TYPES = ['INPUT', 'OUTPUT', 'AND', 'OR', 'NOT', 'NAND', 'NOR', 'XOR'];

const INPUT_LABELS = 'ABCDEFGH'.split('');
const OUTPUT_LABELS = ['Y', 'Z', 'W', 'V', 'U'];

/** How many input pins a part has. */
export function inputPinCount(type) {
  if (type === 'INPUT') return 0;
  if (type === 'OUTPUT') return 1;
  return GATE_INPUTS[type];
}

/** Does the part have an output pin? (Everything except a lamp.) */
export const hasOutput = (type) => type !== 'OUTPUT';

export function createCircuit() {
  return { parts: [], wires: [], nextId: 1 };
}

/** Add a part and return it. Switches and lamps get the next free letter. */
export function addPart(circuit, type, x = 0, y = 0) {
  if (!PART_TYPES.includes(type)) throw new Error(`Unknown part: ${type}`);
  const part = { id: circuit.nextId++, type, x, y };
  if (type === 'INPUT') {
    part.label = freeLabel(circuit, 'INPUT', INPUT_LABELS);
    part.value = 0;
  }
  if (type === 'OUTPUT') part.label = freeLabel(circuit, 'OUTPUT', OUTPUT_LABELS);
  circuit.parts.push(part);
  return part;
}

function freeLabel(circuit, type, labels) {
  const used = new Set(circuit.parts.filter((p) => p.type === type).map((p) => p.label));
  const label = labels.find((l) => !used.has(l));
  if (!label) throw new Error(`No more ${type === 'INPUT' ? 'switches' : 'lamps'} can be added`);
  return label;
}

export const findPart = (circuit, id) => circuit.parts.find((p) => p.id === id);

/** Remove a part and every wire attached to it. */
export function removePart(circuit, id) {
  circuit.parts = circuit.parts.filter((p) => p.id !== id);
  circuit.wires = circuit.wires.filter((w) => w.from !== id && w.to !== id);
}

export function removeWire(circuit, wireId) {
  circuit.wires = circuit.wires.filter((w) => w.id !== wireId);
}

/** Flip a switch between 0 and 1. */
export function toggleInput(circuit, id) {
  const part = findPart(circuit, id);
  if (part?.type === 'INPUT') part.value = part.value ? 0 : 1;
}

/** Can signals travel from part `startId` forward to part `targetId`? */
function reaches(circuit, startId, targetId) {
  const seen = new Set();
  const stack = [startId];
  while (stack.length) {
    const id = stack.pop();
    if (id === targetId) return true;
    if (seen.has(id)) continue;
    seen.add(id);
    for (const w of circuit.wires) if (w.from === id) stack.push(w.to);
  }
  return false;
}

/**
 * Connect the output of part `fromId` to input `pin` of part `toId`.
 * An input pin takes only one wire, so an old wire on that pin is replaced.
 * Returns { ok: true } or { ok: false, error } with a reason a student can read.
 */
export function connect(circuit, fromId, toId, pin) {
  const from = findPart(circuit, fromId);
  const to = findPart(circuit, toId);
  if (!from || !to) return { ok: false, error: 'That part no longer exists.' };
  if (!hasOutput(from.type)) return { ok: false, error: 'Start the wire from an output (the right side of a part).' };
  if (pin < 0 || pin >= inputPinCount(to.type)) return { ok: false, error: 'End the wire on an input (the left side of a part).' };
  if (fromId === toId) return { ok: false, error: 'A gate cannot feed its own input.' };
  if (reaches(circuit, toId, fromId)) {
    return { ok: false, error: 'That wire would make a loop. Circuits here are combinational: signals only flow forward.' };
  }
  circuit.wires = circuit.wires.filter((w) => !(w.to === toId && w.pin === pin));
  const wire = { id: circuit.nextId++, from: fromId, to: toId, pin };
  circuit.wires.push(wire);
  return { ok: true, wire };
}

/** The wire plugged into a given input pin, if any. */
const wireInto = (circuit, partId, pin) => circuit.wires.find((w) => w.to === partId && w.pin === pin);

/**
 * Work out the signal on every part's output (and every lamp).
 * Returns a Map: part id → 0, 1, or null when an input pin is unconnected.
 */
export function simulate(circuit, inputOverrides = null) {
  const values = new Map();

  function valueOf(part) {
    if (values.has(part.id)) return values.get(part.id);
    let result;
    if (part.type === 'INPUT') {
      result = inputOverrides ? inputOverrides[part.label] : part.value;
    } else {
      const ins = [];
      for (let pin = 0; pin < inputPinCount(part.type); pin++) {
        const w = wireInto(circuit, part.id, pin);
        ins.push(w ? valueOf(findPart(circuit, w.from)) : null);
      }
      if (ins.some((v) => v === null || v === undefined)) result = null;
      else result = part.type === 'OUTPUT' ? ins[0] : GATES[part.type](...ins);
    }
    values.set(part.id, result);
    return result;
  }

  circuit.parts.forEach(valueOf);
  return values;
}

/**
 * The Boolean expression tree feeding a part, or null if some pin on the
 * way is unconnected. A lamp's expression is the expression of its wire.
 */
export function expressionTree(circuit, partId) {
  const part = findPart(circuit, partId);
  if (part.type === 'INPUT') return { type: 'var', name: part.label };
  const children = [];
  for (let pin = 0; pin < inputPinCount(part.type); pin++) {
    const w = wireInto(circuit, part.id, pin);
    if (!w) return null;
    const child = expressionTree(circuit, w.from);
    if (!child) return null;
    children.push(child);
  }
  if (part.type === 'OUTPUT') return children[0];
  return gateNode(part.type, ...children);
}

/**
 * Describe each lamp: its label, expression text (or null if incomplete)
 * and its tree. Lamps are listed in label order.
 */
export function describeOutputs(circuit) {
  return circuit.parts
    .filter((p) => p.type === 'OUTPUT')
    .sort((a, b) => a.label.localeCompare(b.label))
    .map((p) => {
      const tree = expressionTree(circuit, p.id);
      return { id: p.id, label: p.label, tree, expression: tree ? toString(tree) : null };
    });
}

/**
 * Truth table of the whole circuit over its switches.
 * Returns { inputs: ['A', 'B'], outputs: ['Y'], rows: [{ inputs, outputs }] }
 * Only complete lamps are included.
 */
export function circuitTruthTable(circuit) {
  const inputLabels = circuit.parts.filter((p) => p.type === 'INPUT').map((p) => p.label).sort();
  const lamps = describeOutputs(circuit).filter((o) => o.tree);
  const rows = [];
  for (let i = 0; i < 2 ** inputLabels.length; i++) {
    const inputs = {};
    inputLabels.forEach((name, k) => { inputs[name] = (i >> (inputLabels.length - 1 - k)) & 1; });
    const values = simulate(circuit, inputs);
    const outputs = {};
    for (const lamp of lamps) outputs[lamp.label] = values.get(lamp.id);
    rows.push({ inputs, outputs });
  }
  return { inputs: inputLabels, outputs: lamps.map((l) => l.label), rows };
}

/** Count the gates in the circuit by type, e.g. { NAND: 4 }. */
export function gateCounts(circuit) {
  const counts = {};
  for (const p of circuit.parts) {
    if (p.type === 'INPUT' || p.type === 'OUTPUT') continue;
    counts[p.type] = (counts[p.type] || 0) + 1;
  }
  return counts;
}

/**
 * Check a circuit against a challenge:
 *   { targets: { Y: tree, Z: tree }, allowedGates: ['NAND'] | null }
 * Returns { ok, messages } — messages explain exactly what is missing or wrong.
 */
export function checkChallenge(circuit, challenge) {
  const messages = [];
  const outputs = describeOutputs(circuit);

  if (challenge.allowedGates) {
    const used = Object.keys(gateCounts(circuit));
    const notAllowed = used.filter((g) => !challenge.allowedGates.includes(g));
    if (notAllowed.length) messages.push(`Only ${challenge.allowedGates.join(' and ')} gates are allowed here. Remove: ${notAllowed.join(', ')}.`);
  }

  for (const [label, target] of Object.entries(challenge.targets)) {
    const lamp = outputs.find((o) => o.label === label);
    if (!lamp) {
      messages.push(`Add a lamp labelled ${label}.`);
      continue;
    }
    if (!lamp.tree) {
      messages.push(`Lamp ${label} is not fully connected yet.`);
      continue;
    }
    const result = equivalent(lamp.tree, target);
    if (!result.equivalent) {
      const { inputs, a, b } = result.counterexample;
      const where = Object.entries(inputs).map(([k, v]) => `${k}=${v}`).join(', ');
      messages.push(`Lamp ${label} is wrong when ${where}: it shows ${a}, but it should be ${b}.`);
    }
  }
  return { ok: messages.length === 0, messages };
}

/* ------------------------------------------------------------------ */
/* Builder tasks                                                       */
/* ------------------------------------------------------------------ */

/**
 * Tasks for the circuit builder. `targets` maps a lamp label to the
 * expression it must show; `allowedGates` limits the gates (null = any).
 */
export const CHALLENGES = [
  {
    id: 'free', title: 'Free build',
    task: 'Build anything you like. The expression and truth table below update as you go.',
  },
  {
    id: 'not-from-nand', title: 'NOT from a NAND gate',
    task: 'Using only NAND gates, make lamp Y show NOT A.',
    targets: { Y: "A'" }, allowedGates: ['NAND'],
    hint: "Connect switch A to BOTH inputs of one NAND gate: (A·A)' = A'.",
  },
  {
    id: 'and-from-nand', title: 'AND from NAND gates',
    task: 'Using only NAND gates, make lamp Y show A·B.',
    targets: { Y: 'A·B' }, allowedGates: ['NAND'],
    hint: 'A NAND gate gives (A·B)\'. Invert it with a second NAND used as a NOT.',
  },
  {
    id: 'or-from-nand', title: 'OR from NAND gates',
    task: 'Using only NAND gates, make lamp Y show A + B.',
    targets: { Y: 'A + B' }, allowedGates: ['NAND'],
    hint: "De Morgan: A + B = (A'·B')'. Invert A and B first, then feed both into a NAND.",
  },
  {
    id: 'xor-from-nand', title: 'XOR from NAND gates',
    task: 'Using only NAND gates, make lamp Y show A ⊕ B.',
    targets: { Y: 'A ^ B' }, allowedGates: ['NAND'],
    hint: 'It needs four NAND gates. Gate 1 takes A and B; gates 2 and 3 each take gate 1 and one input; gate 4 joins gates 2 and 3.',
  },
  {
    id: 'de-morgan', title: "De Morgan's law",
    task: "Using only AND and NOT gates, make lamp Y show (A + B)'.",
    targets: { Y: "(A + B)'" }, allowedGates: ['AND', 'NOT'],
    hint: "(A + B)' = A'·B'. Invert each input, then AND them.",
  },
  {
    id: 'half-adder', title: 'Half adder',
    task: 'Make lamp Y the SUM and lamp Z the CARRY of adding A and B.',
    targets: { Y: 'A ^ B', Z: 'A·B' }, allowedGates: null,
    hint: 'Sum = A ⊕ B (one XOR gate). Carry = A·B (one AND gate).',
  },
  {
    id: 'mux', title: '2-to-1 multiplexer',
    task: 'Switch A chooses the data: when A = 0, Y copies B; when A = 1, Y copies C.',
    targets: { Y: "A'B + AC" }, allowedGates: null,
    hint: "Y = A'·B + A·C: one NOT, two AND gates and one OR gate.",
  },
  {
    id: 'majority', title: 'Majority vote',
    task: 'Lamp Y lights when at least two of the switches A, B, C are 1.',
    targets: { Y: 'AB + BC + AC' }, allowedGates: null,
    hint: 'Y = A·B + B·C + A·C: three AND gates feeding OR gates.',
  },
];
