/**
 * counter-ui.js — counter next-state exercise with a state diagram.
 * Logic lives in js/flipflops.js.
 */

import { COUNTER_KINDS, counterName, countSequence, generateCounterQuestion, nextCount, toBinary } from '../flipflops.js';
import { el, replaceChildren, bitToggle, toggleValue, markToggle, miniScore } from './dom.js';
import { svgEl } from './symbols.js';

const STEPS = 3;

export function initCounters() {
  const $ = (id) => document.getElementById(id);
  const score = miniScore($('counter-score'));
  const select = $('counter-select');
  let question = null;
  let rows = []; // per step: { toggles, decimal }
  let checked = false;

  replaceChildren(select,
    el('option', { value: 'random' }, 'A different counter each time'),
    COUNTER_KINDS.map((k, i) => el('option', { value: String(i) }, counterName(k))));
  select.addEventListener('change', newQuestion);

  function newQuestion() {
    const kind = select.value === 'random' ? null : COUNTER_KINDS[Number(select.value)];
    question = generateCounterQuestion(Math.random, kind, STEPS);
    checked = false;
    const { bits, start, name } = question;

    replaceChildren($('counter-question'),
      `${name}. Present state: `,
      el('span', { class: 'mono state-chip' }, toBinary(start, bits)),
      ` (${start}). What are the next ${STEPS} states?`);

    const qNames = Array.from({ length: bits }, (_, i) => `Q${bits - 1 - i}`);
    rows = [];
    const table = el('table', { class: 'sequence-table counter-table' },
      el('thead', {}, el('tr', {},
        el('th', { scope: 'col' }, 'After clock'),
        qNames.map((q) => el('th', { scope: 'col' }, q)),
        el('th', { scope: 'col' }, 'Decimal'))),
      el('tbody', {}, Array.from({ length: STEPS }, (_, s) => {
        const toggles = qNames.map((q) => bitToggle('', 0, `${q} after clock ${s + 1}`));
        const decimal = el('td', { class: 'mono decimal' }, '0');
        rows.push({ toggles, decimal });
        return el('tr', {}, el('th', { scope: 'row' }, String(s + 1)), toggles.map((t) => el('td', {}, t)), decimal);
      })));
    table.addEventListener('bitchange', updateDecimals);
    replaceChildren($('counter-answers'), table);
    replaceChildren($('counter-feedback'));
    $('counter-check').disabled = false;
    drawDiagram(false);
  }

  const valueOf = (row) => row.toggles.reduce((n, t) => n * 2 + toggleValue(t), 0);

  function updateDecimals() {
    for (const row of rows) row.decimal.textContent = String(valueOf(row));
  }

  function check() {
    if (checked) return;
    checked = true;
    let right = 0;
    rows.forEach((row, s) => {
      const expected = toBinary(question.answer[s], question.bits);
      row.toggles.forEach((t, b) => markToggle(t, toggleValue(t) === Number(expected[b])));
      if (valueOf(row) === question.answer[s]) right++;
    });
    const allRight = right === STEPS;
    score.record(allRight);
    $('counter-check').disabled = true;

    const { counter, bits, start } = question;
    const rule = counter.direction === 'up'
      ? `Add 1 each clock. After ${toBinary(counter.modulus - 1, bits)} (${counter.modulus - 1}) it goes back to ${toBinary(0, bits)}.`
      : `Subtract 1 each clock. After ${toBinary(0, bits)} it goes back to ${toBinary(counter.modulus - 1, bits)} (${counter.modulus - 1}).`;
    const path = [start, ...question.answer].map((s) => `${toBinary(s, bits)} (${s})`).join(' → ');
    replaceChildren($('counter-feedback'), el('div', { class: `result-box ${allRight ? 'is-correct' : 'is-wrong'}` },
      el('p', { class: 'verdict' }, allRight ? 'Correct: all three states match.' : `${right} of ${STEPS} states correct.`),
      el('p', { class: 'mono' }, path),
      el('p', {}, rule)));
    drawDiagram(true);
  }

  /** States around a circle, one arrow per clock pulse. */
  function drawDiagram(showAnswer) {
    const { counter, bits, start, answer } = question;
    const states = countSequence(counter);
    const n = states.length;
    const R = n <= 6 ? 95 : n <= 10 ? 125 : 155;
    const r = bits === 4 ? 25 : 22;
    const size = 2 * R + 2 * r + 30;
    const c = size / 2;
    const pos = (k) => {
      const angle = -Math.PI / 2 + (2 * Math.PI * k) / n;
      return [c + R * Math.cos(angle), c + R * Math.sin(angle)];
    };
    const indexOf = new Map(states.map((s, k) => [s, k]));
    const onPath = showAnswer ? [start, ...answer] : [start];

    const parts = [
      svgEl('defs', {},
        svgEl('marker', { id: 'arrow', viewBox: '0 0 10 10', refX: 9, refY: 5, markerWidth: 9, markerHeight: 9, markerUnits: 'userSpaceOnUse', orient: 'auto-start-reverse' },
          svgEl('path', { d: 'M0 0L10 5L0 10Z', class: 'arrow-head' })),
        svgEl('marker', { id: 'arrow-hot', viewBox: '0 0 10 10', refX: 9, refY: 5, markerWidth: 9, markerHeight: 9, markerUnits: 'userSpaceOnUse', orient: 'auto-start-reverse' },
          svgEl('path', { d: 'M0 0L10 5L0 10Z', class: 'arrow-head-hot' }))),
    ];

    // Arrows: each state to its next state.
    states.forEach((s, k) => {
      const next = nextCount(s, counter);
      const [x1, y1] = pos(k);
      const [x2, y2] = pos(indexOf.get(next));
      const len = Math.hypot(x2 - x1, y2 - y1);
      const ux = (x2 - x1) / len;
      const uy = (y2 - y1) / len;
      const step = onPath.indexOf(s);
      const hot = showAnswer && step >= 0 && step < onPath.length - 1 && onPath[step + 1] === next;
      parts.push(svgEl('line', {
        x1: x1 + ux * (r + 2), y1: y1 + uy * (r + 2), x2: x2 - ux * (r + 4), y2: y2 - uy * (r + 4),
        class: hot ? 'arrow-line hot' : 'arrow-line',
        'marker-end': hot ? 'url(#arrow-hot)' : 'url(#arrow)',
      }));
    });

    // State circles.
    states.forEach((s, k) => {
      const [x, y] = pos(k);
      let cls = 'state';
      if (s === start) cls += ' state-start';
      else if (showAnswer && answer.includes(s)) cls += ' state-answer';
      parts.push(svgEl('g', { class: cls },
        svgEl('circle', { cx: x, cy: y, r }),
        svgEl('text', { x, y: y + 4, class: 'state-bits' }, toBinary(s, bits))));
      if (showAnswer && answer.includes(s) && s !== start) {
        const order = answer.indexOf(s) + 1;
        parts.push(svgEl('text', { x: x + r - 2, y: y - r + 6, class: 'state-step' }, String(order)));
      }
    });

    replaceChildren($('counter-diagram'), svgEl('svg', {
      viewBox: `0 0 ${size} ${size}`, class: 'state-svg', role: 'img',
      'aria-label': `State diagram of the ${question.name}: ${states.map((s) => toBinary(s, bits)).join(', ')}`,
    }, parts));

    const unused = 2 ** bits - counter.modulus;
    $('counter-diagram-note').textContent = `Each arrow is one clock pulse. The present state is ringed in amber${showAnswer ? '; the numbers show your three steps' : ''}.`
      + (unused > 0 ? ` With ${bits} flip-flops there are ${2 ** bits} possible states; this counter never uses ${unused} of them.` : '');
  }

  $('counter-check').addEventListener('click', check);
  $('counter-new').addEventListener('click', newQuestion);
  newQuestion();
}
