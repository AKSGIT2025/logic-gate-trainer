/**
 * gates-ui.js — the gate reference cards. Each truth table is generated
 * by calling the real gate functions from js/gates.js.
 */

import { gateTruthTable, GATE_FORMULAS, GATE_INPUTS } from '../gates.js';
import { el, bit } from './dom.js';
import { gateSymbol } from './symbols.js';

const DESCRIPTIONS = {
  AND: 'Output is 1 only when every input is 1.',
  OR: 'Output is 1 when at least one input is 1.',
  NOT: 'Output is the opposite of the input.',
  NAND: 'AND followed by NOT. Output is 0 only when every input is 1. A universal gate.',
  NOR: 'OR followed by NOT. Output is 1 only when every input is 0. A universal gate.',
  XOR: 'Output is 1 when the inputs are different.',
  XNOR: 'XOR followed by NOT. Output is 1 when the inputs are equal, which is why comparators use it.',
};

export function initGateReference() {
  const grid = document.getElementById('gate-grid');
  for (const name of Object.keys(DESCRIPTIONS)) {
    const inputNames = GATE_INPUTS[name] === 1 ? ['A'] : ['A', 'B'];
    const table = el('table', { class: 'mini-table' },
      el('thead', {}, el('tr', {}, inputNames.map((n) => el('th', { scope: 'col' }, n)), el('th', { scope: 'col' }, 'Y'))),
      el('tbody', {}, gateTruthTable(name).map((row) =>
        el('tr', {}, row.inputs.map((v) => el('td', {}, String(v))), el('td', {}, bit(row.output))))));

    grid.append(el('article', { class: 'gate-card' },
      gateSymbol(name),
      el('h2', {}, name),
      el('p', { class: 'mono formula' }, GATE_FORMULAS[name]),
      el('p', { class: 'gate-desc' }, DESCRIPTIONS[name]),
      table));
  }
}
