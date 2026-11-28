/**
 * symbols.js — standard (ANSI) logic gate symbols drawn as SVG.
 * Each drawing is 100 × 60: inputs enter on the left, the output leaves
 * on the right. A small circle ("bubble") on the output means NOT.
 */

const SVG_NS = 'http://www.w3.org/2000/svg';

const AND_BODY = 'M20 10H48A20 20 0 0 1 48 50H20Z';
const OR_BODY = 'M16 10Q34 30 16 50Q52 50 70 30Q52 10 16 10Z';
const XOR_EXTRA = 'M8 10Q26 30 8 50';

// Wires: two inputs at y=20 and y=40, output at y=30.
const twoInputs = (endX) => `M0 20H${endX}M0 40H${endX}`;

export const SHAPES = {
  AND: { wires: `${twoInputs(20)}M68 30H100`, body: AND_BODY },
  NAND: { wires: `${twoInputs(20)}M78 30H100`, body: AND_BODY, bubble: 73 },
  OR: { wires: `${twoInputs(24)}M70 30H100`, body: OR_BODY },
  NOR: { wires: `${twoInputs(24)}M80 30H100`, body: OR_BODY, bubble: 75 },
  XOR: { wires: `${twoInputs(24)}M70 30H100`, body: OR_BODY, extra: XOR_EXTRA },
  XNOR: { wires: `${twoInputs(24)}M80 30H100`, body: OR_BODY, extra: XOR_EXTRA, bubble: 75 },
  NOT: { wires: 'M0 30H26M76 30H100', body: 'M26 12L26 48L66 30Z', bubble: 71 },
};

/** Where the pins of a gate are, in its own 100 × 60 drawing. */
export const GATE_PINS = {
  inputs: { 1: [[0, 30]], 2: [[0, 20], [0, 40]] },
  output: [100, 30],
};

/** Create an SVG element with attributes. */
export function svgEl(tag, attrs = {}, ...children) {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) if (v != null) node.setAttribute(k, v);
  for (const child of children.flat()) {
    if (child == null) continue;
    node.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
  return node;
}

/** The parts of a gate drawing (wires, body, bubble) as SVG elements. */
export function gateShapes(name) {
  const s = SHAPES[name];
  return [
    svgEl('path', { d: s.wires, class: 'wire-stub' }),
    s.extra ? svgEl('path', { d: s.extra, class: 'outline' }) : null,
    svgEl('path', { d: s.body, class: 'body' }),
    s.bubble ? svgEl('circle', { cx: s.bubble, cy: 30, r: 5, class: 'body' }) : null,
  ].filter(Boolean);
}

/** Return a standalone <svg> element for the gate. */
export function gateSymbol(name, className = 'gate-symbol') {
  return svgEl('svg', { viewBox: '0 0 100 60', class: className, role: 'img', 'aria-label': `${name} gate symbol` },
    gateShapes(name));
}
