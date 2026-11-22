/**
 * quiz-ui.js — connects the gate quiz (js/quiz.js) to the page.
 * The score is saved in the browser (localStorage) so it survives a reload.
 */

import { generateQuestion, newScore, recordAnswer, checkAnswer, accuracy } from '../quiz.js';
import { el, bit, replaceChildren, expressionWithValues } from './dom.js';
import { gateSymbol } from './symbols.js';

const STORAGE_KEY = 'logic-trainer-score';

/** Build the wire-trace table: one row per gate, in signal order. */
export function traceTable(steps) {
  const rows = steps.map((s) =>
    el('tr', {},
      el('td', { class: 'step-no' }, String(s.step)),
      el('td', { class: 'gate-cell' }, gateSymbol(s.gate, 'gate-icon'), el('span', {}, s.gate)),
      el('td', { class: 'mono' }, s.expression),
      el('td', {}, el('div', { class: 'inputs-cell' }, s.inputs.map((input) =>
        el('span', { class: 'trace-input' },
          el('span', { class: 'input-label' }, `${input.label} = `),
          bit(input.value))))),
      el('td', { class: 'out-cell' }, bit(s.output)),
    ));
  // The last row is the circuit's final output: mark it.
  rows.at(-1).classList.add('final-step');

  return el('div', { class: 'trace-scroll' }, el('table', { class: 'trace-table' },
    el('caption', {}, 'Wire trace: each gate in the order the signal reaches it'),
    el('thead', {}, el('tr', {},
      el('th', { scope: 'col' }, 'Step'),
      el('th', { scope: 'col' }, 'Gate'),
      el('th', { scope: 'col' }, 'Computes'),
      el('th', { scope: 'col' }, 'Inputs'),
      el('th', { scope: 'col' }, 'Output'))),
    el('tbody', {}, rows)));
}

export function initQuiz() {
  const $ = (id) => document.getElementById(id);
  const answerButtons = [...document.querySelectorAll('.answer-btn')];

  let score = loadScore();
  let question = null;
  let answered = false;

  function loadScore() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
      if (saved && Number.isInteger(saved.total)) return { ...newScore(), ...saved };
    } catch {
      /* ignore broken saved data */
    }
    return newScore();
  }

  function saveScore() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(score));
    } catch {
      /* storage can be disabled; the quiz still works */
    }
  }

  function showScore() {
    $('score-correct').textContent = score.correct;
    $('score-incorrect').textContent = score.incorrect;
    $('score-total').textContent = score.total;
    $('score-accuracy').textContent = `${accuracy(score)}%`;
    $('score-streak').textContent = score.streak;
    $('score-best').textContent = score.bestStreak;
  }

  function newQuestion() {
    question = generateQuestion();
    answered = false;

    replaceChildren($('quiz-expression'), expressionWithValues(question.expression, question.inputs));
    replaceChildren($('quiz-inputs'),
      Object.entries(question.inputs).map(([name, value]) =>
        el('li', {}, el('span', { class: 'input-name' }, name), bit(value))));

    answerButtons.forEach((b) => {
      b.disabled = false;
      b.classList.remove('chosen', 'right', 'wrong');
    });
    replaceChildren($('quiz-feedback'));
    replaceChildren($('quiz-trace'));
    $('quiz-feedback').className = 'feedback';
    $('quiz-next-row').hidden = true;
    $('quiz-show-trace').hidden = true;
    answerButtons[0].focus({ preventScroll: true });
  }

  function answer(value) {
    if (answered) return;
    answered = true;
    const correct = checkAnswer(question, value);
    score = recordAnswer(score, correct);
    saveScore();
    showScore();

    answerButtons.forEach((b) => {
      b.disabled = true;
      const v = Number(b.dataset.answer);
      if (v === value) b.classList.add('chosen', correct ? 'right' : 'wrong');
      if (!correct && v === question.answer) b.classList.add('right');
    });

    const feedback = $('quiz-feedback');
    feedback.className = `feedback ${correct ? 'is-correct' : 'is-wrong'}`;
    replaceChildren(feedback,
      el('p', { class: 'verdict' },
        correct ? 'Correct. ' : 'Not quite. ',
        `The output is `, bit(question.answer), '.'),
      question.law ? el('p', { class: 'law' }, `De Morgan's law in this question: ${question.law}`) : null);

    // On a wrong answer show the trace straight away; otherwise offer it.
    if (!correct) replaceChildren($('quiz-trace'), traceTable(question.steps));
    $('quiz-show-trace').hidden = !correct;
    $('quiz-next-row').hidden = false;
    $('quiz-next').focus({ preventScroll: true });
  }

  answerButtons.forEach((b) => b.addEventListener('click', () => answer(Number(b.dataset.answer))));
  $('quiz-next').addEventListener('click', newQuestion);
  $('quiz-show-trace').addEventListener('click', () => {
    replaceChildren($('quiz-trace'), traceTable(question.steps));
    $('quiz-show-trace').hidden = true;
  });
  $('score-reset').addEventListener('click', () => {
    score = newScore();
    saveScore();
    showScore();
  });

  // Keyboard: 0 / 1 to answer, Enter for the next question.
  document.addEventListener('keydown', (e) => {
    if ($('page-quiz').hidden || e.target.matches('input, textarea')) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (!answered && (e.key === '0' || e.key === '1')) answer(Number(e.key));
    // (When a button has focus, Enter already clicks that button.)
    else if (answered && e.key === 'Enter' && !e.target.matches('button')) newQuestion();
  });

  showScore();
  newQuestion();
}
