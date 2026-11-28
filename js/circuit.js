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
 * expressions as circuits, universal gates) and Unit 4 (building adders,
 * subtractors, decoders, multiplexers, comparators and code converters).
 */

import { GATES, GATE_INPUTS } from './gates.js';
import { gate as gateNode, toString } from './parser.js';
import { equivalent } from './minimize.js';

export const PART_TYPES = ['INPUT', 'OUTPUT', 'AND', 'OR', 'NOT', 'NAND', 'NOR', 'XOR', 'XNOR'];

/** At most 8 switches, so a truth table has at most 256 rows. */
export const MAX_INPUTS = 8;
const INPUT_LABELS = 'ABCDEFGH'.split('');
const OUTPUT_LABELS = ['Y', 'Z', 'W', 'V', 'U', 'T', 'R', 'Q'];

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

/**
 * Add a part and return it. Switches and lamps get the next free letter,
 * or the given `label` (a switch label is one letter, because it is the
 * variable name in the expression; a lamp label can be a short name like "Cout").
 */
export function addPart(circuit, type, x = 0, y = 0, label = null) {
  if (!PART_TYPES.includes(type)) throw new Error(`Unknown part: ${type}`);
  const isLabelled = type === 'INPUT' || type === 'OUTPUT';
  if (type === 'INPUT' && circuit.parts.filter((p) => p.type === 'INPUT').length >= MAX_INPUTS) {
    throw new Error(`No more switches can be added (the limit is ${MAX_INPUTS})`);
  }
  if (isLabelled && label !== null) {
    if (type === 'INPUT' && !/^[A-Z]$/.test(label)) throw new Error(`A switch label must be one capital letter, not "${label}"`);
    if (type === 'OUTPUT' && !/^[A-Za-z][A-Za-z0-9]{0,4}$/.test(label)) throw new Error(`Bad lamp label "${label}"`);
    if (circuit.parts.some((p) => p.type === type && p.label === label)) throw new Error(`There is already a ${type === 'INPUT' ? 'switch' : 'lamp'} called ${label}`);
  }
  const part = { id: circuit.nextId++, type, x, y };
  if (type === 'INPUT') {
    part.label = label ?? freeLabel(circuit, 'INPUT', INPUT_LABELS);
    part.value = 0;
  }
  if (type === 'OUTPUT') part.label = label ?? freeLabel(circuit, 'OUTPUT', OUTPUT_LABELS);
  circuit.parts.push(part);
  return part;
}

/**
 * Rebuild a circuit from saved data (e.g. from the browser's storage),
 * dropping anything broken: unknown parts, duplicate labels, and wires
 * that break the wiring rules. Returns null if the data is not a circuit.
 */
export function restoreCircuit(data) {
  if (!data || !Array.isArray(data.parts) || !Array.isArray(data.wires)) return null;
  const circuit = createCircuit();
  const num = (v) => (Number.isFinite(v) ? Math.round(v) : 0);
  for (const p of data.parts) {
    if (!p || !PART_TYPES.includes(p.type) || !Number.isInteger(p.id) || p.id < 1 || findPart(circuit, p.id)) continue;
    const labelled = p.type === 'INPUT' || p.type === 'OUTPUT';
    if (labelled && (typeof p.label !== 'string' || circuit.parts.some((q) => q.type === p.type && q.label === p.label))) continue;
    if (p.type === 'INPUT' && (!/^[A-Z]$/.test(p.label) || circuit.parts.filter((q) => q.type === 'INPUT').length >= MAX_INPUTS)) continue;
    const part = { id: p.id, type: p.type, x: num(p.x), y: num(p.y) };
    if (labelled) part.label = p.label.slice(0, 5);
    if (p.type === 'INPUT') part.value = p.value ? 1 : 0;
    circuit.parts.push(part);
  }
  circuit.nextId = Math.max(0, ...circuit.parts.map((p) => p.id)) + 1;
  for (const w of data.wires) {
    if (w && Number.isInteger(w.from) && Number.isInteger(w.to) && Number.isInteger(w.pin)) connect(circuit, w.from, w.to, w.pin);
  }
  return circuit;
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
      messages.push(`Add a lamp labelled ${label}. "Set up the board" adds every switch and lamp this task needs.`);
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
 * Tasks for the circuit builder.
 *   inputs       the switches the task uses (one letter each), top to bottom
 *   targets      lamp label → the expression it must show (lamps in order)
 *   allowedGates limits the gates (null = any)
 * "Set up the board" places exactly these switches and lamps.
 */
export const CHALLENGES = [
  {
    id: 'free', group: 'Practice', title: 'Free build',
    task: 'Build anything you like. The expression and truth table below update as you go.',
  },

  /* ---------- Units 1–2: universal gates and Boolean algebra ---------- */
  {
    id: 'not-from-nand', group: 'Units 1–2: universal gates', title: 'NOT from a NAND gate',
    task: 'Using only NAND gates, make lamp Y show NOT A.',
    inputs: ['A'], targets: { Y: "A'" }, allowedGates: ['NAND'],
    hint: "Connect switch A to BOTH inputs of one NAND gate: (A·A)' = A'.",
  },
  {
    id: 'and-from-nand', group: 'Units 1–2: universal gates', title: 'AND from NAND gates',
    task: 'Using only NAND gates, make lamp Y show A·B.',
    inputs: ['A', 'B'], targets: { Y: 'A·B' }, allowedGates: ['NAND'],
    hint: 'A NAND gate gives (A·B)\'. Invert it with a second NAND used as a NOT.',
  },
  {
    id: 'or-from-nand', group: 'Units 1–2: universal gates', title: 'OR from NAND gates',
    task: 'Using only NAND gates, make lamp Y show A + B.',
    inputs: ['A', 'B'], targets: { Y: 'A + B' }, allowedGates: ['NAND'],
    hint: "De Morgan: A + B = (A'·B')'. Invert A and B first, then feed both into a NAND.",
  },
  {
    id: 'xor-from-nand', group: 'Units 1–2: universal gates', title: 'XOR from NAND gates',
    task: 'Using only NAND gates, make lamp Y show A ⊕ B.',
    inputs: ['A', 'B'], targets: { Y: 'A ^ B' }, allowedGates: ['NAND'],
    hint: 'It needs four NAND gates. Gate 1 takes A and B; gates 2 and 3 each take gate 1 and one input; gate 4 joins gates 2 and 3.',
  },
  {
    id: 'not-from-nor', group: 'Units 1–2: universal gates', title: 'NOT from a NOR gate',
    task: 'Using only NOR gates, make lamp Y show NOT A.',
    inputs: ['A'], targets: { Y: "A'" }, allowedGates: ['NOR'],
    hint: "Connect switch A to both inputs of one NOR gate: (A + A)' = A'.",
  },
  {
    id: 'or-from-nor', group: 'Units 1–2: universal gates', title: 'OR from NOR gates',
    task: 'Using only NOR gates, make lamp Y show A + B.',
    inputs: ['A', 'B'], targets: { Y: 'A + B' }, allowedGates: ['NOR'],
    hint: "A NOR gate gives (A + B)'. Invert it with a second NOR used as a NOT.",
  },
  {
    id: 'and-from-nor', group: 'Units 1–2: universal gates', title: 'AND from NOR gates',
    task: 'Using only NOR gates, make lamp Y show A·B.',
    inputs: ['A', 'B'], targets: { Y: 'A·B' }, allowedGates: ['NOR'],
    hint: "De Morgan: A·B = (A' + B')'. Invert A and B with two NORs, then feed both into a third NOR.",
  },
  {
    id: 'de-morgan', group: 'Units 1–2: universal gates', title: "De Morgan's law",
    task: "Using only AND and NOT gates, make lamp Y show (A + B)'.",
    inputs: ['A', 'B'], targets: { Y: "(A + B)'" }, allowedGates: ['AND', 'NOT'],
    hint: "(A + B)' = A'·B'. Invert each input, then AND them.",
  },
  {
    id: 'majority', group: 'Units 1–2: universal gates', title: 'Majority vote',
    task: 'Lamp Y lights when at least two of the switches A, B, C are 1.',
    inputs: ['A', 'B', 'C'], targets: { Y: 'AB + BC + AC' }, allowedGates: null,
    hint: 'Y = A·B + B·C + A·C: three AND gates feeding two OR gates.',
  },

  /* ---------- Unit 4: combinational circuits ---------- */
  {
    id: 'half-adder', group: 'Unit 4: combinational circuits', title: 'Half adder',
    task: 'Add the bits A and B: lamp S is the sum, lamp C is the carry.',
    inputs: ['A', 'B'], targets: { S: 'A ^ B', C: 'A·B' }, allowedGates: null,
    hint: 'S = A ⊕ B (one XOR gate). C = A·B (one AND gate).',
  },
  {
    id: 'full-adder', group: 'Unit 4: combinational circuits', title: 'Full adder',
    task: 'Add A, B and a carry-in C: lamp S is the sum, lamp Cout is the carry out.',
    inputs: ['A', 'B', 'C'], targets: { S: 'A ^ B ^ C', Cout: 'AB + C(A ^ B)' }, allowedGates: null,
    hint: 'Use two half adders. XOR 1 gives A ⊕ B; XOR 2 adds C to get S. Cout = A·B + C·(A ⊕ B): two AND gates and an OR gate.',
  },
  {
    id: 'half-subtractor', group: 'Unit 4: combinational circuits', title: 'Half subtractor',
    task: 'Work out A − B: lamp D is the difference, lamp Bo is the borrow.',
    inputs: ['A', 'B'], targets: { D: 'A ^ B', Bo: "A'B" }, allowedGates: null,
    hint: "D = A ⊕ B. Bo = A'·B: invert A with a NOT gate, then AND it with B.",
  },
  {
    id: 'full-subtractor', group: 'Unit 4: combinational circuits', title: 'Full subtractor',
    task: 'Work out A − B − C (C is the borrow in): lamp D is the difference, lamp Bout is the borrow out.',
    inputs: ['A', 'B', 'C'], targets: { D: 'A ^ B ^ C', Bout: "A'B + C(A ^ B)'" }, allowedGates: null,
    hint: "D = A ⊕ B ⊕ C. Bout = A'·B + C·(A ⊕ B)': the XNOR gate gives (A ⊕ B)' in one step.",
  },
  {
    id: 'mux', group: 'Unit 4: combinational circuits', title: '2-to-1 multiplexer',
    task: 'Switch S chooses the data: when S = 0, lamp Y copies A; when S = 1, Y copies B.',
    inputs: ['S', 'A', 'B'], targets: { Y: "S'A + SB" }, allowedGates: null,
    hint: "Y = S'·A + S·B: one NOT, two AND gates and one OR gate.",
  },
  {
    id: 'demux', group: 'Unit 4: combinational circuits', title: '1-to-4 demultiplexer',
    task: 'Send the data bit D to the lamp chosen by A B (a 2-bit number): AB = 00 → Y0, 01 → Y1, 10 → Y2, 11 → Y3. The other lamps stay 0.',
    inputs: ['D', 'A', 'B'], targets: { Y0: "A'B'D", Y1: "A'BD", Y2: "AB'D", Y3: 'ABD' }, allowedGates: null,
    hint: "Build the 2-to-4 decoder first (two NOTs and four ANDs), then AND each decoder output with D.",
  },
  {
    id: 'decoder', group: 'Unit 4: combinational circuits', title: '2-to-4 decoder',
    task: 'Exactly one lamp lights: the one numbered by A B. AB = 00 → Y0, 01 → Y1, 10 → Y2, 11 → Y3.',
    inputs: ['A', 'B'], targets: { Y0: "A'B'", Y1: "A'B", Y2: "AB'", Y3: 'AB' }, allowedGates: null,
    hint: "Two NOT gates give A' and B'. Then four AND gates: Y0 = A'·B', Y1 = A'·B, Y2 = A·B', Y3 = A·B.",
  },
  {
    id: 'comparator', group: 'Unit 4: combinational circuits', title: '1-bit comparator',
    task: 'Compare A and B: lamp G lights when A > B, E when A = B, L when A < B.',
    inputs: ['A', 'B'], targets: { G: "AB'", E: "(A ^ B)'", L: "A'B" }, allowedGates: null,
    hint: "G = A·B', L = A'·B and E = (A ⊕ B)', which is one XNOR gate.",
  },
  {
    id: 'parity-gen', group: 'Unit 4: combinational circuits', title: 'Even parity generator',
    task: 'Lamp P is the even parity bit of A, B, C: A, B, C and P together must contain an even number of 1s.',
    inputs: ['A', 'B', 'C'], targets: { P: 'A ^ B ^ C' }, allowedGates: null,
    hint: 'P = A ⊕ B ⊕ C: two XOR gates in a chain.',
  },
  {
    id: 'parity-check', group: 'Unit 4: combinational circuits', title: 'Even parity checker',
    task: 'A, B, C arrive with parity bit P. Lamp E lights (an error) when the four bits contain an odd number of 1s.',
    inputs: ['A', 'B', 'C', 'P'], targets: { E: 'A ^ B ^ C ^ P' }, allowedGates: null,
    hint: 'E = A ⊕ B ⊕ C ⊕ P: three XOR gates.',
  },
  {
    id: 'binary-gray', group: 'Unit 4: combinational circuits', title: 'Binary to Gray code (3-bit)',
    task: 'A B C is a binary number (A is the MSB). Lamps G2 G1 G0 show its Gray code.',
    inputs: ['A', 'B', 'C'], targets: { G2: 'A', G1: 'A ^ B', G0: 'B ^ C' }, allowedGates: null,
    hint: 'G2 = A (a plain wire), G1 = A ⊕ B, G0 = B ⊕ C.',
  },
  {
    id: 'gray-binary', group: 'Unit 4: combinational circuits', title: 'Gray to binary code (3-bit)',
    task: 'A B C is a Gray code (A is the MSB). Lamps Y2 Y1 Y0 show the binary number.',
    inputs: ['A', 'B', 'C'], targets: { Y2: 'A', Y1: 'A ^ B', Y0: 'A ^ B ^ C' }, allowedGates: null,
    hint: 'Y2 = A. Each next bit = the binary bit before it ⊕ the next Gray bit: Y1 = Y2 ⊕ B, Y0 = Y1 ⊕ C.',
  },
];
