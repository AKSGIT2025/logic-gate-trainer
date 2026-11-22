/**
 * comb-ui.js — combinational circuits quiz (adders, subtractors, decoders,
 * multiplexers, BCD to 7-segment). Logic lives in js/combinational.js.
 */

import { CIRCUITS, SEGMENTS, circuitTable, generateCombinationalQuestion, checkOutputs } from '../combinational.js';
import { el, bit, replaceChildren, bitToggle, toggleValue, markToggle, miniScore, picker } from './dom.js';

export function initCombinational() {
  const $ = (id) => document.getElementById(id);
  const score = miniScore($('comb-score'));

  let circuit = CIRCUITS[0];
  let question = null;
  let answerInputs = {}; // output name → toggle button
  let checked = false;

  const select = picker($('comb-picker'), CIRCUITS.map((c) => ({ value: c.id, label: c.name })), (id) => {
    circuit = CIRCUITS.find((c) => c.id === id);
    newQuestion();
  });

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

    if (circuit.id === 'bcd-7seg') {
      const digit = circuit.inputs.reduce((n, name) => n * 2 + question.inputs[name], 0);
      inputsCol.append(el('p', { class: 'bd-note' }, `Binary ${circuit.inputs.map((n) => question.inputs[n]).join('')} = digit ${digit}`));
    }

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
        truthTable()));
  }

  /** The circuit's truth table with the asked row highlighted. */
  function truthTable() {
    const rows = circuitTable(circuit);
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
