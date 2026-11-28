/**
 * builder-ui.js — the drag-and-drop circuit builder.
 * All logic (wiring rules, simulation, expressions, checking) lives in
 * js/circuit.js; this file only draws the board and handles mouse and touch.
 *
 * How the pointer works:
 *   - Press on a dot (pin) and drag to another dot to draw a wire. Or tap
 *     one dot, then tap the other (easier on a phone).
 *   - Drag a wire's input end away to move it to another pin, or drop it on
 *     empty board to remove it.
 *   - Drag a part to move it. Tap a switch to flip it.
 *   - Drag the empty board to pan. Pinch, Ctrl + scroll or the +/− buttons zoom.
 * Pins are found by distance (not by the exact pixel under the finger), so
 * a wire snaps to the nearest suitable dot.
 */

import {
  createCircuit, addPart, connect, simulate, toggleInput, removePart, removeWire, findPart,
  describeOutputs, circuitTruthTable, checkChallenge, inputPinCount, hasOutput, restoreCircuit, CHALLENGES,
} from '../circuit.js';
import { parse } from '../parser.js';
import { el, bit, replaceChildren, hashParams } from './dom.js';
import { svgEl, gateShapes, gateSymbol, GATE_PINS } from './symbols.js';

const STORAGE_KEY = 'logic-trainer-circuit';
const TASK_KEY = 'logic-trainer-task';

// Parts are kept inside this area of the board.
const WORLD = { w: 2000, h: 1400 };
const GRID = 10;

// Size of each kind of part. Gates are 100 × 60 plus their name underneath.
const SIZE = { INPUT: [84, 44], OUTPUT: [110, 44] };
const sizeOf = (type) => SIZE[type] ?? [100, 60];
const boxOf = (type) => (SIZE[type] ? SIZE[type] : [100, 80]);

// How far (in screen pixels) a press may move before it counts as a drag,
// and how close to a pin a press must be to grab it.
const SLOP = { mouse: 5, pen: 8, touch: 10 };
const PIN_REACH = { mouse: 16, pen: 20, touch: 26 };
const MAX_PIN_REACH = 30; // board units: never let a pin swallow most of a part

const PALETTE = [
  { type: 'INPUT', label: 'Switch' },
  { type: 'OUTPUT', label: 'Lamp' },
  { type: 'AND', label: 'AND' },
  { type: 'OR', label: 'OR' },
  { type: 'NOT', label: 'NOT' },
  { type: 'NAND', label: 'NAND' },
  { type: 'NOR', label: 'NOR' },
  { type: 'XOR', label: 'XOR' },
  { type: 'XNOR', label: 'XNOR' },
];

/** Board position of a pin. pin is 'out' or an input number (0, 1). */
function pinPosition(part, pin) {
  const [w, h] = sizeOf(part.type);
  if (pin === 'out') return part.type === 'INPUT' ? [part.x + w, part.y + h / 2] : [part.x + 100, part.y + 30];
  if (part.type === 'OUTPUT') return [part.x, part.y + h / 2];
  const [px, py] = GATE_PINS.inputs[inputPinCount(part.type)][pin];
  return [part.x + px, part.y + py];
}

/** Every pin of every part: { partId, pin, x, y }. */
function allPins(circuit) {
  const pins = [];
  for (const p of circuit.parts) {
    for (let i = 0; i < inputPinCount(p.type); i++) pins.push({ partId: p.id, pin: i, ...xy(pinPosition(p, i)) });
    if (hasOutput(p.type)) pins.push({ partId: p.id, pin: 'out', ...xy(pinPosition(p, 'out')) });
  }
  return pins;
}
const xy = ([x, y]) => ({ x, y });
const samePin = (a, b) => a && b && a.partId === b.partId && a.pin === b.pin;

/** Can a wire join these two pins? (One output, one input, different parts.) */
const canJoin = (a, b) => a.partId !== b.partId && (a.pin === 'out') !== (b.pin === 'out');

/** A smooth wire from an output (left) to an input (right). */
function wirePath(x1, y1, x2, y2) {
  const dx = Math.max(30, Math.abs(x2 - x1) / 2);
  return `M${x1} ${y1}C${x1 + dx} ${y1} ${x2 - dx} ${y2} ${x2} ${y2}`;
}

/** An example to start with, so the board is never confusingly empty. */
function exampleCircuit() {
  const c = createCircuit();
  const a = addPart(c, 'INPUT', 20, 40);
  const b = addPart(c, 'INPUT', 20, 140);
  const g = addPart(c, 'AND', 200, 70);
  const y = addPart(c, 'OUTPUT', 380, 78);
  connect(c, a.id, g.id, 0);
  connect(c, b.id, g.id, 1);
  connect(c, g.id, y.id, 0);
  return c;
}

const clamp = (v, lo, hi) => Math.min(Math.max(v, lo), hi);

export function initBuilder() {
  const $ = (id) => document.getElementById(id);
  const board = $('board');
  // Everything is drawn into `content`, which is redrawn on every change.
  // Presses land on `overlay`, a transparent sheet on top that is never
  // replaced: if the element under a finger were removed mid-touch, the
  // browser would lose the touch (and the next tap could be ignored).
  // What was pressed is worked out from the geometry instead.
  const content = svgEl('g', { class: 'board-content' });
  const overlay = svgEl('rect', { class: 'board-overlay', x: -10000, y: -10000, width: 20000, height: 20000 });
  board.replaceChildren(content, overlay);
  let hoverPin = null; // pin under the mouse, for highlighting
  const page = $('page-builder');

  let circuit = loadCircuit();
  let selected = null; // { part: id } or { wire: id }
  let pending = null; // a pin tapped once, waiting for the second tap
  let gesture = null; // what the pointer is doing right now
  let view = { x: 0, y: 0, w: 900, h: 520 }; // the visible part of the board (SVG viewBox)
  const pointers = new Map(); // pointerId → { x, y } in screen pixels, for pinch zoom
  const history = { undo: [], redo: [] };

  /* ---------------- saving and undo ---------------- */

  function loadCircuit() {
    try {
      const saved = restoreCircuit(JSON.parse(localStorage.getItem(STORAGE_KEY)));
      if (saved) return saved;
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

  const snapshot = () => JSON.stringify(circuit);

  /** Remember the circuit as it was before a change, so Undo can bring it back. */
  function remember(before = snapshot()) {
    history.undo.push(before);
    if (history.undo.length > 80) history.undo.shift();
    history.redo.length = 0;
  }

  function undo() {
    if (!history.undo.length) return status('Nothing to undo.');
    history.redo.push(snapshot());
    circuit = restoreCircuit(JSON.parse(history.undo.pop()));
    selected = null;
    pending = null;
    status('Undone.');
    changed();
  }

  function redo() {
    if (!history.redo.length) return status('Nothing to redo.');
    history.undo.push(snapshot());
    circuit = restoreCircuit(JSON.parse(history.redo.pop()));
    selected = null;
    pending = null;
    status('Redone.');
    changed();
  }

  /* ---------------- view: pan and zoom ---------------- */

  /** Screen pixels per board unit. */
  function scale() {
    const width = board.clientWidth || 1;
    return width / view.w;
  }

  function aspect() {
    return (board.clientHeight || 1) / (board.clientWidth || 1);
  }

  /** Limit the zoom: at most 2.5× bigger than 1:1, and never smaller than the whole board. */
  const clampWidth = (w) => clamp(w, Math.max(160, (board.clientWidth || 600) / 2.5), WORLD.w * 1.2);

  function setView(x, y, w) {
    w = clampWidth(w);
    const h = w * aspect();
    view = {
      x: clamp(x, -200, WORLD.w - w / 2),
      y: clamp(y, -200, WORLD.h - h / 2),
      w,
      h,
    };
    board.setAttribute('viewBox', `${view.x} ${view.y} ${view.w} ${view.h}`);
  }

  /** Zoom by `factor` (>1 zooms in) keeping the board point (px, py) still. */
  function zoomAt(factor, px = view.x + view.w / 2, py = view.y + view.h / 2) {
    const old = { ...view };
    const w = clampWidth(old.w / factor);
    const k = w / old.w;
    setView(px - (px - old.x) * k, py - (py - old.y) * k, w);
    render();
  }

  /** Show the whole circuit. */
  function fitView() {
    let minX = 0, minY = 0, maxX = 700, maxY = 360;
    if (circuit.parts.length) {
      minX = Math.min(...circuit.parts.map((p) => p.x));
      minY = Math.min(...circuit.parts.map((p) => p.y));
      maxX = Math.max(...circuit.parts.map((p) => p.x + boxOf(p.type)[0]));
      maxY = Math.max(...circuit.parts.map((p) => p.y + boxOf(p.type)[1]));
    }
    const pad = 30;
    const bw = maxX - minX + pad * 2;
    const bh = maxY - minY + pad * 2;
    // Do not zoom in further than 1:1 on a big screen when the circuit is small.
    const w = Math.max(bw, bh / aspect(), Math.min(board.clientWidth || 900, 900));
    const h = w * aspect();
    setView(minX - pad - (w - bw) / 2, minY - pad - (h - bh) / 2, w);
    render();
  }

  // Keep the board's shape when the window (or phone) is resized or rotated.
  let lastWidth = 0;
  new ResizeObserver(() => {
    if (!board.clientWidth) return; // page hidden
    if (!lastWidth) {
      lastWidth = board.clientWidth;
      fitView();
      return;
    }
    const ratio = board.clientWidth / lastWidth;
    lastWidth = board.clientWidth;
    setView(view.x, view.y, view.w * ratio);
    render();
  }).observe(board);

  /** Pointer position in board units. */
  function toBoard(clientX, clientY) {
    const pt = board.createSVGPoint();
    pt.x = clientX;
    pt.y = clientY;
    const p = pt.matrixTransform(board.getScreenCTM().inverse());
    return { x: p.x, y: p.y };
  }

  /* ---------------- finding things under the pointer ---------------- */

  const reach = (pointerType) => Math.min((PIN_REACH[pointerType] ?? 16) / scale(), MAX_PIN_REACH);

  /** The nearest pin within `radius` board units that passes `accept`. */
  function nearestPin(pt, radius, accept = () => true) {
    let best = null;
    let bestDist = radius;
    for (const pin of allPins(circuit)) {
      const d = Math.hypot(pin.x - pt.x, pin.y - pt.y);
      if (d <= bestDist && accept(pin)) {
        best = pin;
        bestDist = d;
      }
    }
    return best;
  }

  /** The top-most part whose box contains the point. */
  function partAt(pt) {
    for (let i = circuit.parts.length - 1; i >= 0; i--) {
      const p = circuit.parts[i];
      const [w, h] = boxOf(p.type);
      if (pt.x >= p.x - 4 && pt.x <= p.x + w + 4 && pt.y >= p.y - 4 && pt.y <= p.y + h + 4) return p;
    }
    return null;
  }

  const wireInto = (pin) => circuit.wires.find((w) => w.to === pin.partId && w.pin === pin.pin);

  /** The wire passing closest to the point (within a few pixels), if any. */
  function wireAt(pt) {
    const limit = Math.max(8, 10 / scale());
    let best = null;
    let bestDist = limit;
    for (const w of circuit.wires) {
      const [x1, y1] = pinPosition(findPart(circuit, w.from), 'out');
      const [x2, y2] = pinPosition(findPart(circuit, w.to), w.pin);
      const dx = Math.max(30, Math.abs(x2 - x1) / 2);
      // Points along the same curve as wirePath() draws.
      for (let i = 0; i <= 32; i++) {
        const t = i / 32, u = 1 - t;
        const x = u * u * u * x1 + 3 * u * u * t * (x1 + dx) + 3 * u * t * t * (x2 - dx) + t * t * t * x2;
        const y = u * u * u * y1 + 3 * u * u * t * y1 + 3 * u * t * t * y2 + t * t * t * y2;
        const d = Math.hypot(x - pt.x, y - pt.y);
        if (d < bestDist) {
          best = w;
          bestDist = d;
        }
      }
    }
    return best;
  }

  /** Mouse hover: highlight the pin under the pointer and pick a fitting cursor. */
  function hover(pt) {
    let pin = nearestPin(pt, reach('mouse'));
    const part = partAt(pt);
    if (pin && part && insideBody(part, pt) && Math.hypot(pin.x - pt.x, pin.y - pt.y) > 14) pin = null;
    overlay.style.cursor = pin ? 'crosshair' : part?.type === 'INPUT' ? 'pointer' : part ? 'move' : wireAt(pt) ? 'pointer' : '';
    if (!samePin(pin, hoverPin) && (pin || hoverPin)) {
      hoverPin = pin;
      render();
    }
  }

  /** Is the point well inside a part's body (not on its edge where the pins are)? */
  function insideBody(part, pt) {
    const [w, h] = sizeOf(part.type);
    return pt.x > part.x && pt.x < part.x + w && pt.y > part.y && pt.y < part.y + h;
  }

  /**
   * Where a wire from `from` should end if released at `pt`: the nearest
   * suitable pin close by, or else the best pin of the part under the
   * pointer (an empty input first), so dropping anywhere on a gate works.
   */
  function snapTarget(from, pt, pointerType) {
    const near = nearestPin(pt, Math.max(reach(pointerType) * 1.3, 18), (p) => canJoin(from, p));
    if (near) return near;
    const part = partAt(pt);
    if (!part || part.id === from.partId) return null;
    const options = allPins(circuit).filter((p) => p.partId === part.id && canJoin(from, p));
    if (!options.length) return null;
    const free = options.filter((p) => p.pin === 'out' || !wireInto(p));
    const pool = free.length ? free : options;
    return pool.reduce((best, p) => (Math.hypot(p.x - pt.x, p.y - pt.y) < Math.hypot(best.x - pt.x, best.y - pt.y) ? p : best));
  }

  /* ---------------- drawing ---------------- */

  let frame = 0;
  function render() {
    if (frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      draw();
    });
  }

  function draw() {
    const values = simulate(circuit);
    const layer = [];

    // The wire being drawn (if any): where it starts, and which pins it could end on.
    const draft = gesture?.kind === 'pin' && gesture.from ? gesture : null;
    const source = draft?.from ?? pending;
    const hidden = draft?.hiddenWire;

    // Dotted background drawn inside the board, so it pans and zooms with the parts.
    layer.push(
      svgEl('defs', {}, svgEl('pattern', { id: 'board-grid', width: GRID * 2, height: GRID * 2, patternUnits: 'userSpaceOnUse' },
        svgEl('circle', { cx: GRID, cy: GRID, r: 1.2, class: 'grid-dot' }))),
      svgEl('rect', { x: -1000, y: -1000, width: WORLD.w + 2000, height: WORLD.h + 2000, fill: 'url(#board-grid)' }),
    );

    for (const w of circuit.wires) {
      if (w.id === hidden) continue;
      const from = findPart(circuit, w.from);
      const to = findPart(circuit, w.to);
      const [x1, y1] = pinPosition(from, 'out');
      const [x2, y2] = pinPosition(to, w.pin);
      const d = wirePath(x1, y1, x2, y2);
      const v = values.get(from.id);
      const isSelected = selected?.wire === w.id;
      layer.push(svgEl('g', { class: `wire wire-${v ?? 'none'}${isSelected ? ' is-selected' : ''}`, 'data-wire': w.id },
        svgEl('path', { d, class: 'wire-line' })));
    }

    for (const p of circuit.parts) layer.push(drawPart(p, values, source));

    if (draft) {
      const start = findPart(circuit, draft.from.partId);
      const [sx, sy] = pinPosition(start, draft.from.pin);
      const end = draft.snap ? [draft.snap.x, draft.snap.y] : [draft.point.x, draft.point.y];
      const d = draft.from.pin === 'out' ? wirePath(sx, sy, ...end) : wirePath(...end, sx, sy);
      layer.push(svgEl('path', { d, class: `wire-draft${draft.snap ? ' is-snapped' : ''}` }));
    }

    content.replaceChildren(...layer);
    renderSummary();
    $('builder-delete').disabled = !selected;
    $('builder-undo').disabled = !history.undo.length;
    $('builder-redo').disabled = !history.redo.length;
    page.classList.toggle('is-wiring', Boolean(source));
  }

  function pinEl(part, pinName, x, y, value, source) {
    const me = { partId: part.id, pin: pinName };
    let cls = `pin pin-${pinName === 'out' ? 'out' : 'in'}`;
    if (source && samePin(source, me)) cls += ' is-source';
    else if (source && canJoin(source, me)) cls += ' is-target';
    if (gesture?.snap && samePin(gesture.snap, me)) cls += ' is-snap';
    if (!source && samePin(hoverPin, me)) cls += ' is-hover';
    return svgEl('g', { class: cls, 'data-part': part.id, 'data-pin': pinName },
      svgEl('circle', { cx: x, cy: y, r: 14, class: 'pin-ring' }),
      svgEl('circle', { cx: x, cy: y, r: 6, class: `pin-dot pin-${value ?? 'none'}` }));
  }

  function drawPart(p, values, source) {
    const v = values.get(p.id);
    const isSelected = selected?.part === p.id;
    const [w, h] = sizeOf(p.type);
    const children = [];

    if (isSelected) children.push(svgEl('rect', { x: -8, y: -8, width: w + 16, height: (p.type in SIZE ? h : 80) + 12, rx: 10, class: 'select-ring' }));

    if (p.type === 'INPUT') {
      children.push(
        svgEl('rect', { x: 0, y: 0, width: w, height: h, rx: 10, class: `switch switch-${p.value}` }),
        svgEl('text', { x: 14, y: 29, class: 'part-label' }, p.label),
        svgEl('rect', { x: 36, y: 12, width: 30, height: 20, rx: 10, class: `toggle-track toggle-${p.value}` }),
        svgEl('circle', { cx: p.value ? 56 : 46, cy: 22, r: 7, class: 'toggle-knob' }),
        pinEl(p, 'out', w, h / 2, v, source),
      );
    } else if (p.type === 'OUTPUT') {
      children.push(
        svgEl('rect', { x: 0, y: 0, width: w, height: h, rx: 10, class: 'part-hit' }),
        svgEl('path', { d: `M0 ${h / 2}H20`, class: 'wire-stub' }),
        svgEl('circle', { cx: 38, cy: h / 2, r: 16, class: `lamp lamp-${v ?? 'none'}` }),
        svgEl('text', { x: 38, y: h / 2 + 5, class: 'led-text' }, v === null || v === undefined ? '?' : String(v)),
        svgEl('text', { x: 62, y: h / 2 + 6, class: 'part-label' }, p.label),
        pinEl(p, 0, 0, h / 2, v, source),
      );
    } else {
      children.push(
        svgEl('rect', { x: 0, y: 0, width: 100, height: 80, class: 'part-hit' }),
        ...gateShapes(p.type),
        svgEl('text', { x: 50, y: 76, class: 'gate-name' }, p.type),
      );
      for (let i = 0; i < inputPinCount(p.type); i++) {
        const [x, y] = GATE_PINS.inputs[inputPinCount(p.type)][i];
        const wire = circuit.wires.find((wr) => wr.to === p.id && wr.pin === i);
        children.push(pinEl(p, i, x, y, wire ? values.get(wire.from) : null, source));
      }
      children.push(pinEl(p, 'out', 100, 30, v, source));
    }

    return svgEl('g', {
      class: `part part-${p.type.toLowerCase()}${isSelected ? ' is-selected' : ''}`,
      transform: `translate(${p.x} ${p.y})`,
      'data-part': p.id,
    }, children);
  }

  /** Expressions of the lamps and the circuit's truth table. */
  let lastSummary = '';
  function renderSummary() {
    // The summary only depends on the circuit's logic, not on where parts are.
    const key = JSON.stringify([circuit.wires, circuit.parts.map((p) => [p.id, p.type, p.label, p.value])]);
    if (key === lastSummary) return;
    lastSummary = key;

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
    const tableEl = el('div', { class: 'table-scroll' }, el('table', { class: 'truth-table' },
      el('thead', {}, el('tr', {},
        table.inputs.map((n) => el('th', { scope: 'col' }, n)),
        table.outputs.map((n, i) => el('th', { scope: 'col', class: i === 0 ? 'out-col' : null }, n)))),
      el('tbody', {}, table.rows.map((r) => {
        const rowKey = table.inputs.map((n) => r.inputs[n]).join('');
        return el('tr', { class: rowKey === current ? 'row-current' : null },
          table.inputs.map((n) => el('td', {}, String(r.inputs[n]))),
          table.outputs.map((n, i) => el('td', { class: i === 0 ? 'out-col' : null }, bit(r.outputs[n]))));
      }))));
    replaceChildren($('builder-table'),
      el('p', { class: 'subtle' }, 'Truth table of your circuit. The highlighted row matches the switches right now.'),
      table.rows.length > 32 ? el('details', {}, el('summary', {}, `Show all ${table.rows.length} rows`), tableEl) : tableEl);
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
   * A free spot for a new part inside the visible board: switches towards
   * the left, lamps towards the right, gates in the middle.
   */
  function placeFor(type) {
    const [w, h] = boxOf(type);
    // Inside the visible area, and never off the edge of the board.
    const left = clamp(view.x + 20, 0, WORLD.w - w);
    const right = clamp(view.x + view.w - w - 20, left, WORLD.w - w);
    const top = clamp(view.y + 20, 0, WORLD.h - h);
    const bottom = clamp(view.y + view.h - h - 10, top, WORLD.h - h);
    const want = {
      x: type === 'INPUT' ? left : type === 'OUTPUT' ? right : view.x + view.w / 2 - w / 2,
      y: type === 'INPUT' || type === 'OUTPUT' ? top : view.y + view.h / 3,
    };
    // Leave room between parts for the wires.
    const gapX = type === 'INPUT' || type === 'OUTPUT' ? 16 : 50;
    const overlaps = (x, y) => circuit.parts.some((p) => {
      const [pw, ph] = boxOf(p.type);
      return x < p.x + pw + gapX && p.x < x + w + gapX && y < p.y + ph + 14 && p.y < y + h + 14;
    });
    const spots = [];
    for (let y = top; y <= Math.max(top, bottom); y += 20) {
      for (let x = left; x <= Math.max(left, right); x += 20) spots.push([x, y]);
    }
    spots.sort((a, b) => Math.hypot(a[0] - want.x, (a[1] - want.y) * 0.5) - Math.hypot(b[0] - want.x, (b[1] - want.y) * 0.5));
    const spot = spots.find(([x, y]) => !overlaps(x, y)) ?? [want.x + 20 * (circuit.parts.length % 5), want.y + 20 * (circuit.parts.length % 5)];
    return spot.map((n) => Math.round(n / GRID) * GRID);
  }

  function add(type) {
    const before = snapshot();
    const [x, y] = placeFor(type);
    let part;
    try {
      part = addPart(circuit, type, x, y);
    } catch (err) {
      status(err.message, true);
      return;
    }
    remember(before);
    selected = { part: part.id };
    pending = null;
    const name = type === 'INPUT' ? `switch ${part.label}` : type === 'OUTPUT' ? `lamp ${part.label}` : `${type} gate`;
    status(`Added ${name}. Drag it into place, then wire it up.`);
    changed();
  }

  function deleteSelected() {
    if (!selected) return;
    remember();
    if (selected.part) removePart(circuit, selected.part);
    if (selected.wire) removeWire(circuit, selected.wire);
    status(selected.part ? 'Part removed.' : 'Wire removed.');
    selected = null;
    pending = null;
    changed();
  }

  /** Join two pins with a wire (in either order). */
  function join(a, b, before = snapshot()) {
    const [from, to] = a.pin === 'out' ? [a, b] : [b, a];
    const replaced = wireInto(to);
    const result = connect(circuit, from.partId, to.partId, to.pin);
    if (result.ok) {
      remember(before);
      status(replaced ? 'Wire connected (it replaced the wire that was on that input).' : 'Wire connected.');
    } else {
      status(result.error, true);
    }
    return result.ok;
  }

  /** What a pin is called in messages, e.g. "the output of switch A". */
  function pinName(pin) {
    const part = findPart(circuit, pin.partId);
    const what = part.type === 'INPUT' ? `switch ${part.label}` : part.type === 'OUTPUT' ? `lamp ${part.label}` : `the ${part.type} gate`;
    return pin.pin === 'out' ? `the output of ${what}` : `an input of ${what}`;
  }

  /** A tap on a pin: the first tap starts a wire, the second finishes it. */
  function tapPin(pin) {
    if (pending && samePin(pending, pin)) {
      pending = null;
      status('Wire cancelled.');
    } else if (pending && canJoin(pending, pin)) {
      join(pending, pin);
      pending = null;
      save();
    } else {
      pending = { partId: pin.partId, pin: pin.pin };
      selected = null;
      status(`Wire started from ${pinName(pin)}. Now tap a ${pin.pin === 'out' ? 'left (input)' : 'right (output)'} dot on another part. Tap empty board to cancel.`);
    }
    render();
  }

  /* ---------------- mouse, pen and touch ---------------- */

  function startPinch() {
    // A part that was being dragged stays where it is (and can be undone).
    if (gesture?.kind === 'part' && gesture.moved) {
      remember(gesture.before);
      save();
    }
    const [a, b] = [...pointers.values()];
    const mid = toBoard((a.x + b.x) / 2, (a.y + b.y) / 2);
    // A wire that was being dragged is simply dropped (nothing changes).
    gesture = { kind: 'pinch', dist: Math.hypot(a.x - b.x, a.y - b.y), mid, view: { ...view } };
  }

  board.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    board.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    e.preventDefault();

    if (pointers.size === 2) {
      startPinch();
      render();
      return;
    }
    if (pointers.size > 2) return;

    const pt = toBoard(e.clientX, e.clientY);
    const base = { start: { x: e.clientX, y: e.clientY }, point: pt, moved: false, type: e.pointerType };
    let pin = nearestPin(pt, reach(e.pointerType));
    const part = partAt(pt);
    // A press well inside a part grabs the part, unless it is right on a pin.
    if (pin && part && insideBody(part, pt) && Math.hypot(pin.x - pt.x, pin.y - pt.y) > 14) pin = null;
    // With a wire waiting for its second end, a tap on another part picks its best pin.
    if (!pin && part && pending && part.id !== pending.partId) pin = snapTarget(pending, pt, e.pointerType);
    const wire = part ? null : wireAt(pt);

    if (pin) {
      gesture = { kind: 'pin', pin, ...base };
    } else if (part) {
      gesture = { kind: 'part', part, dx: pt.x - part.x, dy: pt.y - part.y, before: snapshot(), ...base };
    } else if (wire) {
      gesture = { kind: 'wire', wire: wire.id, view: { ...view }, ...base };
    } else {
      gesture = { kind: 'pan', view: { ...view }, ...base };
    }
  });

  board.addEventListener('pointermove', (e) => {
    if (!pointers.has(e.pointerId)) {
      if (e.pointerType === 'mouse' && !gesture) hover(toBoard(e.clientX, e.clientY));
      return;
    }
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (!gesture) return;

    if (gesture.kind === 'pinch') {
      if (pointers.size < 2) return;
      const [a, b] = [...pointers.values()];
      const dist = Math.hypot(a.x - b.x, a.y - b.y);
      const factor = dist / gesture.dist;
      const w = clampWidth(gesture.view.w / factor);
      // Keep the board point that was between the fingers between the fingers.
      const rect = board.getBoundingClientRect();
      const fx = ((a.x + b.x) / 2 - rect.left) / rect.width;
      const fy = ((a.y + b.y) / 2 - rect.top) / rect.height;
      setView(gesture.mid.x - fx * w, gesture.mid.y - fy * w * aspect(), w);
      render();
      return;
    }

    const travel = Math.hypot(e.clientX - gesture.start.x, e.clientY - gesture.start.y);
    if (!gesture.moved && travel < (SLOP[gesture.type] ?? 6)) return;
    gesture.moved = true;
    const pt = toBoard(e.clientX, e.clientY);
    gesture.point = pt;

    if (gesture.kind === 'pin') {
      if (!gesture.from) {
        // Decide what the drag means once it starts moving.
        const existing = gesture.pin.pin !== 'out' ? wireInto(gesture.pin) : null;
        if (existing) {
          // Dragging the end of a wire off an input: pick the wire up.
          gesture.from = { partId: existing.from, pin: 'out' };
          gesture.hiddenWire = existing.id;
        } else {
          gesture.from = { partId: gesture.pin.partId, pin: gesture.pin.pin };
        }
        pending = null;
        selected = null;
      }
      gesture.snap = snapTarget(gesture.from, pt, gesture.type);
    } else if (gesture.kind === 'part') {
      const [w, h] = boxOf(gesture.part.type);
      gesture.part.x = Math.round(clamp(pt.x - gesture.dx, 0, WORLD.w - w));
      gesture.part.y = Math.round(clamp(pt.y - gesture.dy, 0, WORLD.h - h));
      selected = { part: gesture.part.id };
    } else if (gesture.kind === 'pan' || gesture.kind === 'wire') {
      const s = gesture.view.w / (board.clientWidth || 1);
      setView(gesture.view.x - (e.clientX - gesture.start.x) * s, gesture.view.y - (e.clientY - gesture.start.y) * s, gesture.view.w);
    }
    render();
  });

  function endGesture(e, cancelled) {
    if (!pointers.has(e.pointerId)) return;
    pointers.delete(e.pointerId);
    const g = gesture;
    if (!g) return;

    if (g.kind === 'pinch') {
      if (pointers.size === 0) gesture = null;
      return;
    }
    gesture = null;

    if (cancelled) {
      if (g.kind === 'part' && g.moved) circuit = restoreCircuit(JSON.parse(g.before));
      render();
      return;
    }

    if (g.kind === 'pin') {
      if (!g.moved) {
        tapPin(g.pin);
      } else if (g.snap) {
        const before = snapshot();
        if (g.hiddenWire) removeWire(circuit, g.hiddenWire);
        if (!join(g.from, g.snap, before) && g.hiddenWire) circuit = restoreCircuit(JSON.parse(before));
        changed();
      } else if (g.hiddenWire) {
        remember();
        removeWire(circuit, g.hiddenWire);
        status('Wire removed.');
        changed();
      } else {
        status(`Drop the wire on a ${g.from.pin === 'out' ? 'left (input)' : 'right (output)'} dot of another part. The suitable dots are highlighted.`, true);
        render();
      }
      return;
    }

    if (g.kind === 'part') {
      if (g.moved) {
        g.part.x = Math.round(g.part.x / GRID) * GRID;
        g.part.y = Math.round(g.part.y / GRID) * GRID;
        remember(g.before);
      } else if (g.part.type === 'INPUT') {
        toggleInput(circuit, g.part.id);
        status(`Switch ${g.part.label} is now ${g.part.value}.`);
      } else {
        status(`${g.part.type === 'OUTPUT' ? `Lamp ${g.part.label}` : `${g.part.type} gate`} selected. Drag to move it, or press Delete to remove it.`);
      }
      selected = { part: g.part.id };
      pending = null;
      changed();
      return;
    }

    if (g.kind === 'wire' && !g.moved) {
      selected = { wire: g.wire };
      pending = null;
      status('Wire selected. Press Delete to remove it, or drag its end off the input dot.');
      render();
      return;
    }

    // A tap on empty board clears the selection and any half-made wire.
    if (!g.moved) {
      if (pending) status('Wire cancelled.');
      selected = null;
      pending = null;
    }
    render();
  }

  board.addEventListener('pointerup', (e) => endGesture(e, false));
  board.addEventListener('pointerleave', () => {
    if (hoverPin) {
      hoverPin = null;
      render();
    }
  });
  board.addEventListener('pointercancel', (e) => endGesture(e, true));
  board.addEventListener('lostpointercapture', (e) => endGesture(e, true));

  // Ctrl + scroll (and pinch on a laptop touchpad) zooms; plain scrolling scrolls the page.
  board.addEventListener('wheel', (e) => {
    if (!e.ctrlKey && !e.metaKey) return;
    e.preventDefault();
    const pt = toBoard(e.clientX, e.clientY);
    zoomAt(Math.exp(-e.deltaY * 0.0025), pt.x, pt.y);
  }, { passive: false });

  // Keyboard shortcuts work whenever the builder page is showing.
  document.addEventListener('keydown', (e) => {
    if (page.hidden) return;
    const tag = e.target.tagName;
    if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
    const mod = e.ctrlKey || e.metaKey;
    if (mod && e.key.toLowerCase() === 'z') {
      e.preventDefault();
      if (e.shiftKey) redo(); else undo();
    } else if (mod && e.key.toLowerCase() === 'y') {
      e.preventDefault();
      redo();
    } else if ((e.key === 'Delete' || e.key === 'Backspace') && selected) {
      e.preventDefault();
      deleteSelected();
    } else if (e.key === 'Escape' && (selected || pending)) {
      selected = null;
      pending = null;
      status('');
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
  $('builder-undo').addEventListener('click', undo);
  $('builder-redo').addEventListener('click', redo);
  $('builder-clear').addEventListener('click', () => {
    if (!circuit.parts.length) return;
    remember();
    circuit = createCircuit();
    selected = null;
    pending = null;
    status('Board cleared. Start by adding switches, or press Undo to get it back.');
    changed();
  });
  $('zoom-in').addEventListener('click', () => zoomAt(1.25));
  $('zoom-out').addEventListener('click', () => zoomAt(0.8));
  $('zoom-fit').addEventListener('click', fitView);

  /* ---------------- tasks ---------------- */

  const select = $('challenge-select');
  const groups = [];
  for (const c of CHALLENGES) {
    let g = groups.find((x) => x.name === c.group);
    if (!g) groups.push(g = { name: c.group, items: [] });
    g.items.push(c);
  }
  replaceChildren(select, groups.map((g) => el('optgroup', { label: g.name },
    g.items.map((c) => el('option', { value: c.id }, c.title)))));

  const currentTask = () => CHALLENGES.find((c) => c.id === select.value) ?? CHALLENGES[0];

  /** Clear the board and place the switches and lamps the task needs. */
  function setUpBoard(task) {
    if (!task.inputs) return;
    remember();
    circuit = createCircuit();
    const lamps = Object.keys(task.targets);
    const rows = Math.max(task.inputs.length, lamps.length);
    const spacing = 90;
    const height = (rows - 1) * spacing;
    task.inputs.forEach((label, i) => {
      const y = 40 + (height - (task.inputs.length - 1) * spacing) / 2 + i * spacing;
      addPart(circuit, 'INPUT', 40, Math.round(y / GRID) * GRID, label);
    });
    // Room for two columns of gates (three for bigger tasks) between switches and lamps.
    const lampX = 124 + 170 * (rows > 3 ? 3 : 2);
    lamps.forEach((label, i) => {
      const y = 40 + (height - (lamps.length - 1) * spacing) / 2 + i * spacing;
      addPart(circuit, 'OUTPUT', lampX, Math.round(y / GRID) * GRID, label);
    });
    selected = null;
    pending = null;
    status(`Board set up with switches ${task.inputs.join(', ')} and lamps ${lamps.join(', ')}. Add gates between them and wire them up.`);
    changed();
    fitView();
  }

  function showChallenge(autoSetUp) {
    const ch = currentTask();
    $('challenge-text').textContent = ch.task;
    const hint = $('challenge-hint');
    hint.hidden = !ch.hint;
    hint.open = false;
    hint.querySelector('p').textContent = ch.hint ?? '';
    $('challenge-check').hidden = !ch.targets;
    $('challenge-setup').hidden = !ch.targets;
    replaceChildren($('challenge-result'));
    try {
      localStorage.setItem(TASK_KEY, ch.id);
    } catch {
      /* storage may be disabled */
    }
    // Set the board up straight away if that loses nothing (no gates yet).
    if (autoSetUp && ch.targets && !circuit.parts.some((p) => p.type !== 'INPUT' && p.type !== 'OUTPUT')) setUpBoard(ch);
  }

  select.addEventListener('change', () => showChallenge(true));
  $('challenge-setup').addEventListener('click', () => setUpBoard(currentTask()));

  $('challenge-check').addEventListener('click', () => {
    const ch = currentTask();
    const targets = Object.fromEntries(Object.entries(ch.targets).map(([k, v]) => [k, parse(v)]));
    const result = checkChallenge(circuit, { targets, allowedGates: ch.allowedGates });
    replaceChildren($('challenge-result'), result.ok
      ? el('div', { class: 'result-box is-correct' }, el('p', { class: 'verdict' }, 'Well done: your circuit is correct for every input.'))
      : el('div', { class: 'result-box is-wrong' },
        el('p', { class: 'verdict' }, 'Not yet.'),
        el('ul', {}, result.messages.map((m) => el('li', {}, m)))));
  });

  try {
    const savedTask = localStorage.getItem(TASK_KEY);
    if (CHALLENGES.some((c) => c.id === savedTask)) select.value = savedTask;
  } catch {
    /* storage may be disabled */
  }
  showChallenge(false);

  // A link like #builder?task=full-adder opens that task (and sets the board up if that loses nothing).
  function fromAddress() {
    const { page, params } = hashParams();
    if (page !== 'builder' || !CHALLENGES.some((c) => c.id === params.task) || select.value === params.task) return;
    select.value = params.task;
    showChallenge(true);
  }
  window.addEventListener('hashchange', fromAddress);
  fromAddress();
  setView(0, 0, 900);
  render();
}
