/**
 * builder-ui.js — the drag-and-drop circuit builder.
 * All logic (wiring rules, simulation, expressions, checking) lives in
 * js/circuit.js; this file only draws the board and handles the mouse.
 */

import {
  createCircuit, addPart, connect, simulate, toggleInput, removePart, removeWire, findPart,
  describeOutputs, circuitTruthTable, checkChallenge, inputPinCount, CHALLENGES,
} from '../circuit.js';
import { parse } from '../parser.js';
import { el, bit, replaceChildren } from './dom.js';
import { svgEl, gateShapes, gateSymbol, GATE_PINS } from './symbols.js';

const BOARD_W = 900;
const BOARD_H = 520;
const STORAGE_KEY = 'logic-trainer-circuit';

// Size of each kind of part on the board.
const SIZE = { INPUT: [76, 44], OUTPUT: [84, 44] };
const sizeOf = (type) => SIZE[type] ?? [100, 60];

const PALETTE = [
  { type: 'INPUT', label: 'Switch' },
  { type: 'OUTPUT', label: 'Lamp' },
  { type: 'AND', label: 'AND' },
  { type: 'OR', label: 'OR' },
  { type: 'NOT', label: 'NOT' },
  { type: 'NAND', label: 'NAND' },
  { type: 'NOR', label: 'NOR' },
  { type: 'XOR', label: 'XOR' },
];

/** Board position of a pin. pin is 'out' or an input number (0, 1). */
function pinPosition(part, pin) {
  const [w, h] = sizeOf(part.type);
  if (pin === 'out') {
    return part.type === 'INPUT' ? [part.x + w, part.y + h / 2] : [part.x + 100, part.y + 30];
  }
  if (part.type === 'OUTPUT') return [part.x, part.y + h / 2];
  const [px, py] = GATE_PINS.inputs[inputPinCount(part.type)][pin];
  return [part.x + px, part.y + py];
}

/** A smooth wire from an output (left) to an input (right). */
function wirePath(x1, y1, x2, y2) {
  const dx = Math.max(30, Math.abs(x2 - x1) / 2);
  return `M${x1} ${y1}C${x1 + dx} ${y1} ${x2 - dx} ${y2} ${x2} ${y2}`;
}

/** An example to start with, so the board is never confusingly empty. */
function exampleCircuit() {
  const c = createCircuit();
  const a = addPart(c, 'INPUT', 40, 150);
  const b = addPart(c, 'INPUT', 40, 270);
  const g = addPart(c, 'AND', 330, 200);
  const y = addPart(c, 'OUTPUT', 640, 208);
  connect(c, a.id, g.id, 0);
  connect(c, b.id, g.id, 1);
  connect(c, g.id, y.id, 0);
  return c;
}

export function initBuilder() {
  const $ = (id) => document.getElementById(id);
  const board = $('board');

  let circuit = loadCircuit();
  let selected = null; // { part: id } or { wire: id }
  let drag = null; // what the pointer is doing right now

  /* ---------------- saving ---------------- */

  function loadCircuit() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
      if (saved && Array.isArray(saved.parts) && Array.isArray(saved.wires)) return saved;
    } catch {
      /* ignore broken saved data */
    }
    return exampleCircuit();
  }

  function save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(circuit));
    } catch {
      /* storage may be disabled */
    }
  }

  /* ---------------- drawing ---------------- */

  function render() {
    const values = simulate(circuit);
    const layer = [];

    for (const w of circuit.wires) {
      const from = findPart(circuit, w.from);
      const to = findPart(circuit, w.to);
      const [x1, y1] = pinPosition(from, 'out');
      const [x2, y2] = pinPosition(to, w.pin);
      const d = wirePath(x1, y1, x2, y2);
      const v = values.get(from.id);
      const isSelected = selected?.wire === w.id;
      layer.push(svgEl('g', { class: `wire wire-${v ?? 'none'}${isSelected ? ' is-selected' : ''}`, 'data-wire': w.id },
        svgEl('path', { d, class: 'wire-hit' }),
        svgEl('path', { d, class: 'wire-line' })));
    }

    for (const p of circuit.parts) layer.push(drawPart(p, values));

    if (drag?.kind === 'wire') {
      const start = findPart(circuit, drag.partId);
      const [sx, sy] = pinPosition(start, drag.pin === 'out' ? 'out' : Number(drag.pin));
      const d = drag.pin === 'out' ? wirePath(sx, sy, drag.x, drag.y) : wirePath(drag.x, drag.y, sx, sy);
      layer.push(svgEl('path', { d, class: 'wire-draft' }));
    }

    board.replaceChildren(...layer);
    renderSummary(values);
    $('builder-delete').disabled = !selected;
  }

  function pin(partId, pinName, x, y, value) {
    return svgEl('g', { class: `pin pin-${pinName === 'out' ? 'out' : 'in'}`, 'data-part': partId, 'data-pin': pinName },
      svgEl('circle', { cx: x, cy: y, r: 13, class: 'pin-hit' }),
      svgEl('circle', { cx: x, cy: y, r: 6, class: `pin-dot pin-${value ?? 'none'}` }));
  }

  function drawPart(p, values) {
    const v = values.get(p.id);
    const isSelected = selected?.part === p.id;
    const [w, h] = sizeOf(p.type);
    const children = [];

    if (isSelected) children.push(svgEl('rect', { x: -8, y: -8, width: w + 16, height: h + 16, rx: 10, class: 'select-ring' }));

    if (p.type === 'INPUT') {
      children.push(
        svgEl('rect', { x: 0, y: 0, width: w, height: h, rx: 10, class: `switch switch-${p.value}` }),
        svgEl('text', { x: 16, y: 28, class: 'part-label' }, p.label),
        svgEl('circle', { cx: 50, cy: 22, r: 12, class: `led led-${p.value}` }),
        svgEl('text', { x: 50, y: 27, class: 'led-text' }, String(p.value)),
        pin(p.id, 'out', w, h / 2, v),
      );
    } else if (p.type === 'OUTPUT') {
      children.push(
        svgEl('rect', { x: 0, y: 0, width: w, height: h, rx: 10, class: 'part-hit' }),
        svgEl('path', { d: `M0 ${h / 2}H20`, class: 'wire-stub' }),
        svgEl('circle', { cx: 38, cy: h / 2, r: 17, class: `lamp lamp-${v ?? 'none'}` }),
        svgEl('text', { x: 38, y: h / 2 + 5, class: 'led-text' }, v === null || v === undefined ? '?' : String(v)),
        svgEl('text', { x: 64, y: h / 2 + 6, class: 'part-label' }, p.label),
        pin(p.id, 0, 0, h / 2, v),
      );
    } else {
      children.push(
        svgEl('rect', { x: 0, y: 0, width: 100, height: 60, class: 'part-hit' }),
        ...gateShapes(p.type),
        svgEl('text', { x: 50, y: 76, class: 'gate-name' }, p.type),
      );
      for (let i = 0; i < inputPinCount(p.type); i++) {
        const [x, y] = GATE_PINS.inputs[inputPinCount(p.type)][i];
        const wire = circuit.wires.find((wr) => wr.to === p.id && wr.pin === i);
        children.push(pin(p.id, i, x, y, wire ? values.get(wire.from) : null));
      }
      children.push(pin(p.id, 'out', 100, 30, v));
    }

    return svgEl('g', {
      class: `part part-${p.type.toLowerCase()}${isSelected ? ' is-selected' : ''}`,
      transform: `translate(${p.x} ${p.y})`,
      'data-part': p.id,
    }, children);
  }

  /** Expressions of the lamps and the circuit's truth table. */
  function renderSummary() {
    const outputs = describeOutputs(circuit);
    const inputs = circuit.parts.filter((p) => p.type === 'INPUT');

    const lines = outputs.length
      ? outputs.map((o) => el('p', { class: 'circuit-expr' },
        el('span', { class: 'mono' }, `${o.label} = `),
        o.expression ? el('span', { class: 'mono' }, o.expression) : el('span', { class: 'subtle' }, 'not fully connected yet')))
      : [el('p', { class: 'subtle' }, 'Add a lamp and wire it up to see its Boolean expression here.')];
    replaceChildren($('builder-expressions'), lines);

    const table = circuitTruthTable(circuit);
    if (!inputs.length || !table.outputs.length) {
      replaceChildren($('builder-table'));
      return;
    }
    // Highlight the row that matches the switches right now.
    const current = inputs.slice().sort((a, b) => a.label.localeCompare(b.label)).map((p) => p.value).join('');
    replaceChildren($('builder-table'),
      el('p', { class: 'subtle' }, 'Truth table of your circuit. The highlighted row matches the switches right now.'),
      el('table', { class: 'truth-table' },
      el('thead', {}, el('tr', {},
        table.inputs.map((n) => el('th', { scope: 'col' }, n)),
        table.outputs.map((n, i) => el('th', { scope: 'col', class: i === 0 ? 'out-col' : null }, n)))),
      el('tbody', {}, table.rows.map((r) => {
        const key = table.inputs.map((n) => r.inputs[n]).join('');
        return el('tr', { class: key === current ? 'row-current' : null },
          table.inputs.map((n) => el('td', {}, String(r.inputs[n]))),
          table.outputs.map((n, i) => el('td', { class: i === 0 ? 'out-col' : null }, bit(r.outputs[n]))));
      }))));
  }

  function status(message, isError = false) {
    const s = $('builder-status');
    s.textContent = message;
    s.className = `builder-status${isError ? ' is-error' : ''}`;
  }

  function changed() {
    save();
    render();
  }

  /* ---------------- adding and removing ---------------- */

  /**
   * Pick the first free spot for a new part: switches in the left column,
   * lamps in the right column, gates in the columns between.
   */
  function placeFor(type) {
    const [w, h] = sizeOf(type);
    const spots = [];
    if (type === 'INPUT') for (let y = 20; y + h <= BOARD_H - 10; y += 62) spots.push([24, y]);
    else if (type === 'OUTPUT') for (let y = 40; y + h <= BOARD_H - 10; y += 80) spots.push([790, y]);
    else for (let x = 170; x <= 620; x += 150) for (let y = 30; y + 80 <= BOARD_H; y += 100) spots.push([x, y]);

    const overlaps = ([x, y], p) => {
      const [pw, ph] = sizeOf(p.type);
      return x < p.x + pw + 12 && p.x < x + w + 12 && y < p.y + ph + 18 && p.y < y + h + 18;
    };
    return spots.find((spot) => !circuit.parts.some((p) => overlaps(spot, p))) ?? spots[circuit.parts.length % spots.length];
  }

  function add(type) {
    const [x, y] = placeFor(type);
    let part;
    try {
      part = addPart(circuit, type, x, y);
    } catch (err) {
      status(err.message, true);
      return;
    }
    selected = { part: part.id };
    const name = type === 'INPUT' ? `switch ${part.label}` : type === 'OUTPUT' ? `lamp ${part.label}` : `${type} gate`;
    status(`Added ${name}. Drag it into place, then wire it up.`);
    changed();
  }

  function deleteSelected() {
    if (!selected) return;
    if (selected.part) removePart(circuit, selected.part);
    if (selected.wire) removeWire(circuit, selected.wire);
    status(selected.part ? 'Part removed.' : 'Wire removed.');
    selected = null;
    changed();
  }

  /* ---------------- mouse / touch ---------------- */

  /** Pointer position in board coordinates. */
  function toBoard(e) {
    const pt = board.createSVGPoint();
    pt.x = e.clientX;
    pt.y = e.clientY;
    const p = pt.matrixTransform(board.getScreenCTM().inverse());
    return { x: p.x, y: p.y };
  }

  board.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    const pt = toBoard(e);
    const pinEl = e.target.closest('[data-pin]');
    const partEl = e.target.closest('[data-part]');
    const wireEl = e.target.closest('[data-wire]');
    board.setPointerCapture(e.pointerId);
    e.preventDefault();
    board.focus({ preventScroll: true });

    if (pinEl) {
      drag = { kind: 'wire', partId: Number(pinEl.dataset.part), pin: pinEl.dataset.pin, x: pt.x, y: pt.y };
    } else if (partEl) {
      const part = findPart(circuit, Number(partEl.dataset.part));
      selected = { part: part.id };
      drag = { kind: 'move', part, dx: pt.x - part.x, dy: pt.y - part.y, sx: pt.x, sy: pt.y, moved: false };
    } else if (wireEl) {
      selected = { wire: Number(wireEl.dataset.wire) };
      status('Wire selected. Press Delete to remove it.');
    } else {
      selected = null;
    }
    render();
  });

  board.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const pt = toBoard(e);
    if (drag.kind === 'move') {
      if (Math.hypot(pt.x - drag.sx, pt.y - drag.sy) > 4) drag.moved = true;
      const [w, h] = sizeOf(drag.part.type);
      drag.part.x = Math.round(Math.min(Math.max(pt.x - drag.dx, 0), BOARD_W - w));
      drag.part.y = Math.round(Math.min(Math.max(pt.y - drag.dy, 0), BOARD_H - h - 16));
    } else {
      drag.x = pt.x;
      drag.y = pt.y;
    }
    render();
  });

  board.addEventListener('pointerup', (e) => {
    if (!drag) return;
    const current = drag;
    drag = null;

    if (current.kind === 'move') {
      // A click without dragging on a switch flips it.
      if (!current.moved && current.part.type === 'INPUT') {
        toggleInput(circuit, current.part.id);
        status(`Switch ${current.part.label} is now ${current.part.value}.`);
      }
      changed();
      return;
    }

    const target = document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-pin]');
    if (!target) {
      render();
      return;
    }
    const end = { partId: Number(target.dataset.part), pin: target.dataset.pin };
    let from;
    let to;
    if (current.pin === 'out' && end.pin !== 'out') [from, to] = [current, end];
    else if (current.pin !== 'out' && end.pin === 'out') [from, to] = [end, current];
    else {
      status('A wire joins an output dot (right side) to an input dot (left side).', true);
      render();
      return;
    }
    const result = connect(circuit, from.partId, to.partId, Number(to.pin));
    status(result.ok ? 'Wire connected.' : result.error, !result.ok);
    changed();
  });

  board.addEventListener('keydown', (e) => {
    if (e.key === 'Delete' || e.key === 'Backspace') {
      e.preventDefault();
      deleteSelected();
    }
    if (e.key === 'Escape') {
      selected = null;
      render();
    }
  });

  /* ---------------- toolbar ---------------- */

  replaceChildren($('builder-palette'), PALETTE.map(({ type, label }) => {
    let icon;
    if (type === 'INPUT') icon = el('span', { class: 'palette-icon switch-icon', 'aria-hidden': 'true' }, '0/1');
    else if (type === 'OUTPUT') icon = el('span', { class: 'palette-icon lamp-icon', 'aria-hidden': 'true' });
    else icon = gateSymbol(type, 'palette-gate');
    return el('button', { type: 'button', class: 'palette-btn', onclick: () => add(type), title: `Add ${label}` }, icon, label);
  }));
  $('builder-delete').addEventListener('click', deleteSelected);
  $('builder-clear').addEventListener('click', () => {
    circuit = createCircuit();
    selected = null;
    status('Board cleared. Start by adding switches.');
    changed();
  });

  /* ---------------- tasks ---------------- */

  const select = $('challenge-select');
  replaceChildren(select, CHALLENGES.map((c) => el('option', { value: c.id }, c.title)));

  function showChallenge() {
    const ch = CHALLENGES.find((c) => c.id === select.value);
    $('challenge-text').textContent = ch.task;
    const hint = $('challenge-hint');
    hint.hidden = !ch.hint;
    hint.open = false;
    hint.querySelector('p').textContent = ch.hint ?? '';
    $('challenge-check').hidden = !ch.targets;
    replaceChildren($('challenge-result'));
  }
  select.addEventListener('change', showChallenge);

  $('challenge-check').addEventListener('click', () => {
    const ch = CHALLENGES.find((c) => c.id === select.value);
    const targets = Object.fromEntries(Object.entries(ch.targets).map(([k, v]) => [k, parse(v)]));
    const result = checkChallenge(circuit, { targets, allowedGates: ch.allowedGates });
    replaceChildren($('challenge-result'), result.ok
      ? el('div', { class: 'result-box is-correct' }, el('p', { class: 'verdict' }, 'Well done: your circuit is correct for every input.'))
      : el('div', { class: 'result-box is-wrong' },
        el('p', { class: 'verdict' }, 'Not yet.'),
        el('ul', {}, result.messages.map((m) => el('li', {}, m)))));
  });

  showChallenge();
  render();
}
