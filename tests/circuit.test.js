// Circuit builder logic: wiring rules, simulation, expressions and challenges.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  createCircuit, addPart, connect, simulate, toggleInput, removePart, removeWire,
  describeOutputs, circuitTruthTable, checkChallenge, gateCounts,
} from '../js/circuit.js';
import { parse } from '../js/parser.js';

/** Build A, B → AND → lamp Y. */
function andCircuit() {
  const c = createCircuit();
  const a = addPart(c, 'INPUT');
  const b = addPart(c, 'INPUT');
  const g = addPart(c, 'AND');
  const y = addPart(c, 'OUTPUT');
  connect(c, a.id, g.id, 0);
  connect(c, b.id, g.id, 1);
  connect(c, g.id, y.id, 0);
  return { c, a, b, g, y };
}

test('switches and lamps get letters in order', () => {
  const c = createCircuit();
  assert.equal(addPart(c, 'INPUT').label, 'A');
  assert.equal(addPart(c, 'INPUT').label, 'B');
  assert.equal(addPart(c, 'OUTPUT').label, 'Y');
  assert.equal(addPart(c, 'OUTPUT').label, 'Z');
});

test('a removed letter is reused', () => {
  const c = createCircuit();
  const a = addPart(c, 'INPUT');
  addPart(c, 'INPUT');
  removePart(c, a.id);
  assert.equal(addPart(c, 'INPUT').label, 'A');
});

test('simulate follows the switches', () => {
  const { c, a, b, y } = andCircuit();
  assert.equal(simulate(c).get(y.id), 0);
  toggleInput(c, a.id);
  toggleInput(c, b.id);
  assert.equal(simulate(c).get(y.id), 1);
});

test('an unconnected pin gives no value (null)', () => {
  const c = createCircuit();
  const a = addPart(c, 'INPUT');
  const g = addPart(c, 'OR');
  const y = addPart(c, 'OUTPUT');
  connect(c, a.id, g.id, 0);
  connect(c, g.id, y.id, 0);
  assert.equal(simulate(c).get(y.id), null);
  assert.equal(describeOutputs(c)[0].expression, null);
});

test('wiring rules', () => {
  const { c, a, g, y } = andCircuit();
  assert.match(connect(c, y.id, g.id, 0).error, /output/); // lamps have no output
  assert.match(connect(c, a.id, a.id, 0).error, /input/); // switches have no input
  assert.match(connect(c, g.id, g.id, 0).error, /own input/);
  const not = addPart(c, 'NOT');
  connect(c, g.id, not.id, 0);
  assert.match(connect(c, not.id, g.id, 0).error, /loop/);
});

test('a new wire on a used input pin replaces the old one', () => {
  const { c, b, g } = andCircuit();
  const before = c.wires.length;
  assert.ok(connect(c, b.id, g.id, 0).ok);
  assert.equal(c.wires.length, before);
  assert.equal(describeOutputs(c)[0].expression, 'B·B');
});

test('removing a part removes its wires', () => {
  const { c, g } = andCircuit();
  removePart(c, g.id);
  assert.equal(c.wires.length, 0);
});

test('removeWire', () => {
  const { c } = andCircuit();
  removeWire(c, c.wires[0].id);
  assert.equal(c.wires.length, 2);
});

test('expression and truth table of the built circuit', () => {
  const { c } = andCircuit();
  assert.equal(describeOutputs(c)[0].expression, 'A·B');
  const table = circuitTruthTable(c);
  assert.deepEqual(table.inputs, ['A', 'B']);
  assert.deepEqual(table.rows.map((r) => r.outputs.Y), [0, 0, 0, 1]);
});

/** XOR from four NAND gates (classic universal-gate exercise). */
function xorFromNand() {
  const c = createCircuit();
  const a = addPart(c, 'INPUT');
  const b = addPart(c, 'INPUT');
  const [n1, n2, n3, n4] = [1, 2, 3, 4].map(() => addPart(c, 'NAND'));
  const y = addPart(c, 'OUTPUT');
  connect(c, a.id, n1.id, 0); connect(c, b.id, n1.id, 1);
  connect(c, a.id, n2.id, 0); connect(c, n1.id, n2.id, 1);
  connect(c, n1.id, n3.id, 0); connect(c, b.id, n3.id, 1);
  connect(c, n2.id, n4.id, 0); connect(c, n3.id, n4.id, 1);
  connect(c, n4.id, y.id, 0);
  return c;
}

test('XOR built from NAND gates behaves like XOR', () => {
  const c = xorFromNand();
  assert.deepEqual(circuitTruthTable(c).rows.map((r) => r.outputs.Y), [0, 1, 1, 0]);
  assert.deepEqual(gateCounts(c), { NAND: 4 });
});

test('challenge check: accepts a correct circuit, explains a wrong one', () => {
  const challenge = { targets: { Y: parse('A ^ B') }, allowedGates: ['NAND'] };
  assert.deepEqual(checkChallenge(xorFromNand(), challenge), { ok: true, messages: [] });

  const { c } = andCircuit();
  const result = checkChallenge(c, challenge);
  assert.equal(result.ok, false);
  assert.match(result.messages[0], /Only NAND/);
  assert.match(result.messages[1], /Lamp Y is wrong when A=0, B=1/);

  const empty = createCircuit();
  assert.match(checkChallenge(empty, challenge).messages[0], /Add a lamp labelled Y/);
});

test('every builder task has a valid target expression', async () => {
  const { CHALLENGES } = await import('../js/circuit.js');
  for (const ch of CHALLENGES) {
    for (const text of Object.values(ch.targets ?? {})) assert.doesNotThrow(() => parse(text), ch.id);
  }
});

test('every builder task: its switches cover the variables in its targets', async () => {
  const { CHALLENGES } = await import('../js/circuit.js');
  const { variables } = await import('../js/parser.js');
  for (const ch of CHALLENGES) {
    if (!ch.targets) continue;
    for (const text of Object.values(ch.targets)) {
      for (const name of variables(parse(text))) assert.ok(ch.inputs.includes(name), `${ch.id}: ${name}`);
    }
    // The board for the task can actually be set up.
    const c = createCircuit();
    for (const label of ch.inputs) addPart(c, 'INPUT', 0, 0, label);
    for (const label of Object.keys(ch.targets)) addPart(c, 'OUTPUT', 0, 0, label);
  }
});

test('custom labels: one letter for switches, short names for lamps, no duplicates', () => {
  const c = createCircuit();
  assert.equal(addPart(c, 'INPUT', 0, 0, 'S').label, 'S');
  assert.equal(addPart(c, 'OUTPUT', 0, 0, 'Cout').label, 'Cout');
  assert.throws(() => addPart(c, 'INPUT', 0, 0, 'S'), /already/);
  assert.throws(() => addPart(c, 'INPUT', 0, 0, 'S1'), /one capital letter/);
  assert.equal(addPart(c, 'INPUT').label, 'A'); // automatic letters still work
});

test('at most 8 switches', () => {
  const c = createCircuit();
  for (let i = 0; i < 8; i++) addPart(c, 'INPUT');
  assert.throws(() => addPart(c, 'INPUT'), /limit/);
});

test('XNOR parts work in the builder', () => {
  const c = createCircuit();
  const a = addPart(c, 'INPUT');
  const b = addPart(c, 'INPUT');
  const g = addPart(c, 'XNOR');
  const y = addPart(c, 'OUTPUT');
  connect(c, a.id, g.id, 0); connect(c, b.id, g.id, 1); connect(c, g.id, y.id, 0);
  assert.equal(describeOutputs(c)[0].expression, "(A ⊕ B)'");
  assert.deepEqual(circuitTruthTable(c).rows.map((r) => r.outputs.Y), [1, 0, 0, 1]);
});

test('restoreCircuit keeps a good save and drops broken parts and wires', async () => {
  const { restoreCircuit } = await import('../js/circuit.js');
  const { c } = andCircuit();
  const copy = restoreCircuit(JSON.parse(JSON.stringify(c)));
  assert.equal(describeOutputs(copy)[0].expression, 'A·B');
  assert.ok(copy.nextId > Math.max(...copy.parts.map((p) => p.id)));

  const broken = {
    parts: [
      { id: 1, type: 'INPUT', label: 'A', x: 10, y: 10, value: 1 },
      { id: 1, type: 'INPUT', label: 'B' }, // duplicate id
      { id: 2, type: 'LASER', x: 0, y: 0 }, // unknown part
      { id: 3, type: 'NOT', x: 'oops', y: null },
      { id: 4, type: 'OUTPUT', label: 'Y' },
    ],
    wires: [{ from: 1, to: 3, pin: 0 }, { from: 3, to: 4, pin: 0 }, { from: 4, to: 3, pin: 0 }, { from: 9, to: 3, pin: 0 }],
  };
  const r = restoreCircuit(broken);
  assert.deepEqual(r.parts.map((p) => p.id), [1, 3, 4]);
  assert.equal(r.parts[1].x, 0);
  assert.equal(r.wires.length, 2);
  assert.equal(describeOutputs(r)[0].expression, "A'");
  assert.equal(restoreCircuit(null), null);
  assert.equal(restoreCircuit({ parts: 'x' }), null);
});
