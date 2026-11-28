/**
 * ff-ui.js — flip-flop trace exercise with a timing diagram.
 * Logic lives in js/flipflops.js.
 */

import { FLIP_FLOPS, summaryTable, generateFlipFlopQuestion } from '../flipflops.js';
import { el, bit, replaceChildren, bitToggle, toggleValue, markToggle, miniScore, picker, hashParams } from './dom.js';
import { svgEl } from './symbols.js';

const PULSES = 6;

export function initFlipFlops() {
  const $ = (id) => document.getElementById(id);
  const score = miniScore($('ff-score'));
  let type = 'JK';
  let question = null;
  let toggles = [];
  let checked = false;

  const select = picker($('ff-picker'), Object.keys(FLIP_FLOPS).map((t) => ({ value: t, label: FLIP_FLOPS[t].name })), (t) => {
    type = t;
    showStudyCard();
    newQuestion();
  });

  function showStudyCard() {
    const ff = FLIP_FLOPS[type];
    replaceChildren($('ff-study'),
      el('h2', {}, ff.name),
      el('p', {}, ff.about),
      el('p', { class: 'equation mono' }, ff.equation),
      el('table', { class: 'truth-table compact' },
        el('caption', { class: 'subtle' }, 'What each input does at a clock edge'),
        el('thead', {}, el('tr', {}, ff.inputs.map((n) => el('th', { scope: 'col' }, n)), el('th', { scope: 'col', class: 'out-col' }, 'Q⁺'))),
        el('tbody', {}, summaryTable(type).map((r) => el('tr', {},
          ff.inputs.map((n) => el('td', {}, String(r.inputs[n]))),
          el('td', { class: 'out-col action-cell' }, r.result))))));
  }

  function newQuestion() {
    question = generateFlipFlopQuestion(type, Math.random, PULSES);
    checked = false;
    const ff = FLIP_FLOPS[type];
    $('ff-question').textContent = `${ff.name}: Q starts at ${question.q0}. What is Q after each clock pulse?`;

    toggles = question.sequence.map((_, i) => bitToggle('', 0, `Q after pulse ${i + 1}`));

    replaceChildren($('ff-table'), el('table', { class: 'sequence-table' },
      el('thead', {}, el('tr', {},
        el('th', { scope: 'col' }, 'Clock pulse'),
        question.sequence.map((_, i) => el('th', { scope: 'col' }, String(i + 1))))),
      el('tbody', {},
        ff.inputs.map((name) => el('tr', {},
          el('th', { scope: 'row' }, name),
          question.sequence.map((inputs) => el('td', {}, bit(inputs[name]))))),
        el('tr', { class: 'answer-row-q' },
          el('th', { scope: 'row' }, 'Q after'),
          toggles.map((t) => el('td', {}, t))),
        el('tr', { class: 'action-row-ff', hidden: true, id: 'ff-actions' },
          el('th', { scope: 'row' }, 'What happened'),
          question.steps.map((s) => el('td', { class: 'action-cell' }, s.action))))));

    replaceChildren($('ff-feedback'));
    replaceChildren($('ff-timing'), timingDiagram(question, false));
    $('ff-check').disabled = false;
  }

  function check() {
    if (checked) return;
    checked = true;
    let right = 0;
    toggles.forEach((t, i) => {
      const ok = toggleValue(t) === question.answer[i];
      if (ok) right++;
      markToggle(t, ok);
    });
    const allRight = right === toggles.length;
    score.record(allRight);
    $('ff-check').disabled = true;
    $('ff-actions').hidden = false;

    replaceChildren($('ff-feedback'), el('div', { class: `result-box ${allRight ? 'is-correct' : 'is-wrong'}` },
      el('p', { class: 'verdict' }, allRight ? 'Correct: Q matches at every pulse.' : `${right} of ${toggles.length} correct.`),
      allRight ? null : el('p', {}, 'Correct Q sequence: ', question.answer.map((q, i) => [i ? ' → ' : '', bit(q)])),
      el('p', { class: 'subtle' }, 'Remember: Q only changes at the clock edge, using the inputs present at that moment.')));
    replaceChildren($('ff-timing'), timingDiagram(question, true));
  }

  $('ff-check').addEventListener('click', check);
  $('ff-new').addEventListener('click', newQuestion);

  // A link like #flipflops?ff=SR opens that flip-flop.
  const { page: startPage, params: startParams } = hashParams();
  if (startPage === 'flipflops' && FLIP_FLOPS[startParams.ff]) type = startParams.ff;
  window.addEventListener('hashchange', () => {
    const { page, params } = hashParams();
    if (page === 'flipflops' && FLIP_FLOPS[params.ff] && params.ff !== type) select(params.ff, true);
  });
  select(type);
  showStudyCard();
  newQuestion();
}

/**
 * Timing diagram: CLK, each input and Q as square waves.
 * Each clock period is P wide; the rising edge is in the middle of it.
 * Inputs are steady around the edge. Q changes exactly at each edge.
 */
function timingDiagram(question, showQ) {
  const names = FLIP_FLOPS[question.type].inputs;
  const P = 64; // width of one clock period
  const LEFT = 52; // space for the signal names
  const ROW = 44;
  const HIGH = 8;
  const LOW = 32;
  const n = question.sequence.length;
  const width = LEFT + n * P + 16;
  const rows = ['CLK', ...names, 'Q'];
  const height = rows.length * ROW + 24;
  const edgeX = (i) => LEFT + i * P + P / 2;

  /** Square wave through levels: [[xStart, value], ...] up to xEnd. */
  function wave(levels, top, xEnd) {
    const y = (v) => top + (v ? HIGH : LOW);
    let d = `M${levels[0][0]} ${y(levels[0][1])}`;
    for (let i = 1; i < levels.length; i++) {
      d += `H${levels[i][0]}V${y(levels[i][1])}`;
    }
    return d + `H${xEnd}`;
  }

  const parts = [];
  const end = LEFT + n * P;

  // Dashed guide lines at each rising edge, with the pulse number on top.
  for (let i = 0; i < n; i++) {
    parts.push(svgEl('line', { x1: edgeX(i), y1: 14, x2: edgeX(i), y2: height - 4, class: 'edge-line' }));
    parts.push(svgEl('text', { x: edgeX(i), y: 11, class: 'edge-label' }, String(i + 1)));
  }

  rows.forEach((name, r) => {
    const top = 18 + r * ROW;
    parts.push(svgEl('text', { x: 6, y: top + 26, class: 'signal-name' }, name));
    let levels;
    if (name === 'CLK') {
      levels = [];
      for (let i = 0; i < n; i++) levels.push([LEFT + i * P, 0], [edgeX(i), 1]);
    } else if (name === 'Q') {
      if (!showQ) {
        parts.push(svgEl('text', { x: LEFT + 8, y: top + 26, class: 'signal-hidden' }, 'Q appears here after you check'));
        return;
      }
      levels = [[LEFT, question.q0], ...question.answer.map((q, i) => [edgeX(i), q])];
    } else {
      levels = question.sequence.map((inputs, i) => [LEFT + i * P, inputs[name]]);
    }
    parts.push(svgEl('path', { d: wave(levels, top, end), class: `signal signal-${name === 'Q' ? 'q' : name === 'CLK' ? 'clk' : 'in'}` }));
  });

  return el('figure', { class: 'timing' },
    el('figcaption', {}, 'Timing diagram. Dashed lines mark the rising clock edges.'),
    el('div', { class: 'table-scroll' },
      svgEl('svg', { viewBox: `0 0 ${width} ${height}`, width, height, class: 'timing-svg', role: 'img', 'aria-label': 'Timing diagram of clock, inputs and Q' }, parts)));
}
