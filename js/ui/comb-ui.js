/**
 * comb-ui.js — combinational circuits quiz (adders, subtractors, decoders,
 * multiplexers, BCD to 7-segment). Logic lives in js/combinational.js.
 */

import { CIRCUITS, SEGMENTS, circuitTable, circuitGroups, generateCombinationalQuestion, checkOutputs } from '../combinational.js';
import { el, bit, replaceChildren, bitToggle, toggleValue, markToggle, miniScore, hashParams } from './dom.js';

// Truth tables longer than this are not drawn; the worked steps explain the row instead.
const MAX_TABLE_ROWS = 64;

export function initCombinational() {
  const $ = (id) => document.getElementById(id);
  const score = miniScore($('comb-score'));

  let circuit = CIRCUITS[0];
  let question = null;
  let answerInputs = {}; // output name → toggle button
  let checked = false;

  /* Circuit picker: one row of buttons per group (adders, comparators, ...). */
  const pickButtons = new Map();
  function select(id) {
    for (const [cid, b] of pickButtons) b.setAttribute('aria-pressed', String(cid === id));
    dropdown.value = id;
  }
  // On small screens the buttons take too much room, so a drop-down list is shown instead.
  const dropdown = el('select', { id: 'comb-select', 'aria-label': 'Choose a circuit' },
    circuitGroups().map(({ group, circuits }) => el('optgroup', { label: group },
      circuits.map((c) => el('option', { value: c.id }, c.name)))));
  dropdown.addEventListener('change', () => {
    const picked = CIRCUITS.find((c) => c.id === dropdown.value);
    if (!picked) return;
    circuit = picked;
    select(circuit.id);
    newQuestion();
  });
  replaceChildren($('comb-select-wrap'), el('label', { for: 'comb-select' }, 'Circuit'), dropdown);
  replaceChildren($('comb-picker'), circuitGroups().map(({ group, circuits }) =>
    el('div', { class: 'pick-group', role: 'group', 'aria-label': group },
      el('p', { class: 'pick-group-name' }, group),
      el('div', { class: 'pick-row' }, circuits.map((c) => {
        const b = el('button', {
          type: 'button', class: 'pick', 'aria-pressed': 'false',
          onclick: () => {
            circuit = c;
            select(c.id);
            newQuestion();
            $('comb-name').scrollIntoView({ block: 'nearest', behavior: 'smooth' });
          },
        }, c.name);
        pickButtons.set(c.id, b);
        return b;
      })))));

  function newQuestion() {
    question = generateCombinationalQuestion(circuit);
    checked = false;
    $('comb-name').textContent = circuit.name;
    $('comb-about').textContent = circuit.about;

    // Inputs (given) on the left.
    const inputsCol = el('div', { class: 'bd-side bd-inputs' },
      el('p', { class: 'bd-heading' }, 'Inputs'),
      circuit.inputs.map((name) => el('div', { class: 'bd-pin' },
        el('span', { class: 'bd-name' }, name), bit(question.inputs[name]))));

    if (circuit.note) inputsCol.append(el('p', { class: 'bd-note' }, circuit.note(question.inputs)));
    if (circuit.inputs.length > 5) inputsCol.classList.add('is-wide');

    // Outputs (the student's answer) on the right.
    let outputsCol;
    answerInputs = {};
    if (circuit.id === 'bcd-7seg') {
      outputsCol = el('div', { class: 'bd-side bd-outputs' },
        el('p', { class: 'bd-heading' }, 'Click the segments that light up'),
        sevenSegment(answerInputs));
    } else {
      outputsCol = el('div', { class: 'bd-side bd-outputs' },
        el('p', { class: 'bd-heading' }, 'Outputs (click to set)'),
        circuit.outputs.map((name) => {
          const t = bitToggle(name, 0);
          answerInputs[name] = t;
          return t;
        }));
    }

    replaceChildren($('comb-diagram'),
      inputsCol,
      el('div', { class: 'bd-box', 'aria-hidden': 'true' }, el('span', {}, circuit.name)),
      outputsCol);
    replaceChildren($('comb-feedback'));
    $('comb-check').disabled = false;
  }

  function check() {
    if (checked) return;
    checked = true;
    const given = {};
    for (const [name, control] of Object.entries(answerInputs)) given[name] = toggleValue(control);
    const { allCorrect, results } = checkOutputs(question.expected, given);
    score.record(allCorrect);
    for (const [name, control] of Object.entries(answerInputs)) markToggle(control, results[name]);
    $('comb-check').disabled = true;

    const wrong = Object.keys(results).filter((n) => !results[n]);
    const isSegments = circuit.id === 'bcd-7seg';
    replaceChildren($('comb-feedback'),
      el('div', { class: `result-box ${allCorrect ? 'is-correct' : 'is-wrong'}` },
        el('p', { class: 'verdict' }, allCorrect ? 'Correct: every output matches.' : 'Not quite.'),
        allCorrect ? null : el('p', {},
          isSegments ? 'Segments to fix: ' : 'Outputs to fix: ',
          wrong.map((n, i) => [i ? ', ' : '', `${n} should be `, bit(question.expected[n])]))),
      el('div', { class: 'working' },
        el('h3', {}, 'How it works'),
        el('ul', { class: 'equations' }, circuit.equations.map((eq) => el('li', { class: 'mono' }, eq))),
        circuit.explain ? el('div', { class: 'worked' },
          el('h3', {}, 'For these inputs'),
          el('ol', {}, circuit.explain(question.inputs, question.expected).map((line) => el('li', {}, line)))) : null,
        truthTable()));
  }

  /** The circuit's truth table with the asked row highlighted. */
  function truthTable() {
    const rows = circuitTable(circuit);
    if (rows.length > MAX_TABLE_ROWS) {
      return el('p', { class: 'subtle' }, `The full truth table has ${rows.length} rows, too many to list. The steps above work out your row.`);
    }
    const key = (inputs) => circuit.inputs.map((n) => inputs[n]).join('');
    const current = key(question.inputs);
    const table = el('table', { class: 'truth-table compact' },
      el('thead', {}, el('tr', {},
        circuit.inputs.map((n) => el('th', { scope: 'col' }, n)),
        circuit.outputs.map((n, i) => el('th', { scope: 'col', class: i === 0 ? 'out-col' : null }, n)))),
      el('tbody', {}, rows.map((r) => el('tr', { class: key(r.inputs) === current ? 'row-current' : null },
        circuit.inputs.map((n) => el('td', {}, String(r.inputs[n]))),
        circuit.outputs.map((n, i) => el('td', { class: i === 0 ? 'out-col' : null }, String(r.outputs[n])))))));
    const wrap = el('div', { class: 'table-scroll' }, table);
    if (rows.length <= 16) return [el('p', { class: 'subtle' }, 'Truth table (your row is highlighted):'), wrap];
    return el('details', {}, el('summary', {}, `Show the full truth table (${rows.length} rows)`), wrap);
  }

  $('comb-check').addEventListener('click', check);
  $('comb-new').addEventListener('click', newQuestion);

  select(circuit.id);
  newQuestion();

  // A link like #combinational?c=binary-gray opens that circuit.
  function fromAddress() {
    const { page, params } = hashParams();
    const wanted = page === 'combinational' && CIRCUITS.find((c) => c.id === params.c);
    if (!wanted || wanted === circuit) return;
    circuit = wanted;
    select(circuit.id);
    newQuestion();
  }
  window.addEventListener('hashchange', fromAddress);
  fromAddress();
}

/**
 * A 7-segment display whose segments are buttons. Clicking a segment
 * lights it (1) or turns it off (0). Fills `controls` with segment → button.
 */
function sevenSegment(controls) {
  const display = el('div', { class: 'seven-seg' });
  for (const seg of SEGMENTS) {
    const button = el('button', {
      type: 'button',
      class: `seg seg-${seg}`,
      'data-value': 0,
      'aria-pressed': 'false',
      'aria-label': `Segment ${seg}`,
    }, el('span', {}, seg));
    button.addEventListener('click', () => {
      const next = button.dataset.value === '1' ? 0 : 1;
      button.dataset.value = next;
      button.setAttribute('aria-pressed', String(next === 1));
    });
    controls[seg] = button;
    display.append(button);
  }
  return display;
}
