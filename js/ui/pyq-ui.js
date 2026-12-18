/**
 * pyq-ui.js — the RTU PYQ (previous year questions) section, kept apart
 * from the study topics. Three pages:
 *   #pyq          overview: most-asked topics, most repeated questions, the papers
 *   #pyq-papers   every paper, question by question, with answers (#pyq-papers?paper=2024-jan)
 *   #pyq-topics   every question on one topic from all years, repeats grouped
 *                 (#pyq-topics?topic=minimise, &open=<answer id> opens one answer)
 * The questions live in js/papers.js and the answers in js/answers.js.
 */

import { PAPERS, TOPICS, SOURCE_PAGE, topicStats, practiseLabel, partMarks, shortSession } from '../papers.js';
import { ANSWERS, answerIdsFor, questionGroups, parseAnswer, inlinePieces } from '../answers.js';
import { CIRCUITS } from '../combinational.js';
import { CHALLENGES } from '../circuit.js';
import { el, replaceChildren, pageLink, hashParams } from './dom.js';

const TABS = [
  ['pyq', 'Overview'],
  ['pyq-papers', 'Papers by year'],
  ['pyq-topics', 'Questions by topic'],
];

const stats = topicStats();
const groups = questionGroups();
const groupOf = new Map(groups.flatMap((g) => g.items.map(({ question }) => [question, g])));
const totalQuestions = PAPERS.reduce((n, p) => n + p.questions.length, 0);
const oldest = Math.min(...PAPERS.map((p) => p.year));
const newest = PAPERS[0].session.split(' ')[0];

/* ---------------- shared pieces ---------------- */

const topicTag = (id) => el('span', { class: 'topic-tag' }, TOPICS[id]);
const partName = (qn) => qn.part.replace(' (or)', '');
const partTitle = (name) => (/^[ABC]$/.test(name) ? `Part ${name}` : name);

/** "2 marks", when the paper says (not for sub-parts of Part A, which may carry less). */
function marksText(paper, qn) {
  const marks = partMarks(paper, partName(qn));
  if (!marks || (qn.part === 'A' && !/^\d+$/.test(qn.no))) return null;
  return `${marks} marks`;
}

/** Where a question is, e.g. "January 2025 · Part A Q1 · 2 marks". */
function whereText(paper, qn) {
  return [shortSession(paper), `${partTitle(partName(qn))} Q${qn.no}${qn.part.includes('(or)') ? ' (or)' : ''}`, marksText(paper, qn)]
    .filter(Boolean).join(' · ');
}

const groupLink = (g) => pageLink('pyq-topics', { topic: g.topic, open: g.id });
const askedText = (n) => (n === 1 ? 'Asked once' : `Asked ${n} times`);

/** A practice link's label, naming the circuit or task so two links never read the same. */
function linkLabel(link) {
  const named = link.page === 'combinational' ? CIRCUITS.find((c) => c.id === link.params.c)?.name
    : link.page === 'builder' && link.params.task !== 'free' ? CHALLENGES.find((c) => c.id === link.params.task)?.title
      : null;
  return named ? `${practiseLabel(link)}: ${named}` : practiseLabel(link);
}

function practiseLinks(links) {
  if (!links.length) return null;
  return el('span', { class: 'practise' },
    links.map((link) => el('a', { href: pageLink(link.page, link.params), class: 'practise-link' },
      linkLabel(link), link.params.f ? el('span', { class: 'mono practise-fn' }, ` ${link.params.f}`) : null, ' →')));
}

/* ---------------- answers ---------------- */

function inline(text) {
  return inlinePieces(text).map((p) => {
    // Short formulas stay on one line; long ones may wrap.
    if (p.kind === 'code') return el('code', { class: p.text.length > 28 ? 'ans-expr ans-expr-long' : 'ans-expr' }, p.text);
    if (p.kind === 'bold') return el('strong', {}, p.text);
    return p.text;
  });
}

function answerBlock(block) {
  switch (block.type) {
    case 'h': return el('h4', { class: 'ans-h' }, inline(block.text));
    case 'ul': return el('ul', {}, block.items.map((t) => el('li', {}, inline(t))));
    case 'ol': return el('ol', {}, block.items.map((t) => el('li', {}, inline(t))));
    case 'table': return el('div', { class: 'table-scroll' },
      el('table', { class: 'ans-table' },
        el('thead', {}, el('tr', {}, block.head.map((c) => el('th', { scope: 'col' }, inline(c))))),
        el('tbody', {}, block.rows.map((r) => el('tr', {}, r.map((c) => el('td', {}, inline(c))))))));
    case 'result': return el('div', { class: 'ans-result' },
      el('span', { class: 'ans-result-label' }, 'Answer'),
      block.lines.map((t) => el('p', {}, inline(t))));
    default: return el('p', {}, inline(block.text));
  }
}

/**
 * A "Show answer" control. The answer is only built the first time it is
 * opened, so a page with 200 questions stays light.
 */
function answerDetails(ids, extra = null) {
  if (!ids.length) return null;
  const body = el('div', { class: 'answer' });
  const details = el('details', {
    class: 'pq-answer',
    ontoggle: () => {
      if (!details.open || body.firstChild) return;
      replaceChildren(body,
        ids.map((id) => el('div', { class: 'answer-part' }, parseAnswer(ANSWERS[id]).map(answerBlock))),
        extra);
    },
  },
  el('summary', {}, el('span', { class: 'when-closed' }, 'Show answer'), el('span', { class: 'when-open' }, 'Hide answer')),
  body);
  return details;
}

/* ---------------- one question in a paper ---------------- */

function questionItem(paper, qn) {
  const g = groupOf.get(qn);
  const repeats = g.items.length;
  return el('li', { class: 'pq' },
    el('span', { class: 'pq-no' }, `Q${qn.no}`,
      qn.part.includes('(or)') ? el('span', { class: 'pq-or' }, 'or') : null),
    el('div', { class: 'pq-body' },
      el('p', { class: 'pq-text' }, qn.text),
      el('p', { class: 'pq-meta' },
        topicTag(qn.topic),
        repeats > 1
          ? el('a', { class: 'asked', href: groupLink(g), title: 'See every paper it was asked in' }, `Asked ${repeats}×`)
          : null,
        practiseLinks(qn.practise)),
      answerDetails(answerIdsFor(paper, qn))));
}

/** Tabs at the top of each PYQ page, so the three pages feel like one section. */
function tabs(current) {
  return el('nav', { class: 'pyq-tabs', 'aria-label': 'RTU PYQ pages' },
    TABS.map(([page, label]) => el('a', { href: `#${page}`, 'aria-current': page === current ? 'page' : null }, label)));
}

function credit() {
  return el('p', { class: 'pyq-credit subtle' },
    'Papers: RTU (Rajasthan Technical University) B.Tech III semester Digital Electronics examinations. The scanned papers are hosted at ',
    el('a', { href: SOURCE_PAGE, target: '_blank', rel: 'noopener' }, 'ersahilkagyan.com'),
    '. The question summaries and answers here are written for this app; open the original paper for the exact wording.');
}

/* ---------------- overview ---------------- */

function initOverview() {
  const $ = (id) => document.getElementById(id);
  $('pyq-tabs-overview').replaceWith(tabs('pyq'));
  $('pyq-summary').textContent = `${PAPERS.length} papers from ${oldest} to ${newest}, ${totalQuestions} questions, every one with a worked answer and, where the app can help, a page to practise it.`;

  replaceChildren($('pyq-topic-bars'), stats.map((s) => el('li', {},
    el('a', { class: 'topic-bar', href: pageLink('pyq-topics', { topic: s.id }) },
      el('span', { class: 'topic-bar-name' }, s.name),
      el('span', { class: 'topic-bar-track' }, el('span', { class: 'topic-bar-fill', style: `width:${(s.questions / stats[0].questions) * 100}%` })),
      el('span', { class: 'topic-bar-value' }, `${s.questions} questions · in ${s.papers} of ${PAPERS.length} papers`)))));

  // The questions that keep coming back.
  replaceChildren($('pyq-repeats'), groups.filter((g) => g.items.length > 1).slice(0, 10).map((g) => el('li', {},
    el('a', { class: 'repeat', href: groupLink(g) },
      el('span', { class: 'repeat-count' }, el('strong', {}, String(g.items.length)), '×'),
      el('span', { class: 'repeat-text' }, g.items[0].question.text),
      el('span', { class: 'repeat-meta' }, `${TOPICS[g.topic]} · ${[...new Set(g.items.map((i) => i.paper.year))].join(', ')}`)))));

  replaceChildren($('pyq-paper-grid'), PAPERS.map((p) => el('li', {},
    el('a', { class: 'pyq-paper', href: pageLink('pyq-papers', { paper: p.id }) },
      el('span', { class: 'pyq-paper-year' }, String(p.year)),
      el('span', { class: 'pyq-paper-session' }, p.session),
      el('span', { class: 'pyq-paper-meta' }, `${p.paperCode} · ${p.marks} marks · ${p.questions.length} questions`)))));
  $('pyq-credit-overview').replaceWith(credit());

  // The start page shows the same numbers.
  const home = document.getElementById('home-pyq-stats');
  if (home) home.textContent = `${PAPERS.length} papers (${oldest} to ${newest}) · ${totalQuestions} questions with answers · ${Object.keys(TOPICS).length} topics`;
}

/* ---------------- papers by year ---------------- */

function initPapers() {
  const $ = (id) => document.getElementById(id);
  $('pyq-tabs-papers').replaceWith(tabs('pyq-papers'));
  $('pyq-credit-papers').replaceWith(credit());
  let topic = 'all';

  // Jump straight to a year.
  replaceChildren($('pyq-years'), PAPERS.map((p) =>
    el('a', { class: 'pick', href: pageLink('pyq-papers', { paper: p.id }) }, String(p.year))));

  const topicSelect = el('select', { id: 'pyq-paper-topic', onchange: (e) => { topic = e.target.value; render(); } },
    el('option', { value: 'all' }, 'All topics'),
    Object.entries(TOPICS).map(([id, name]) => el('option', { value: id }, name)));
  replaceChildren($('pyq-paper-filter'), el('label', { for: 'pyq-paper-topic' }, 'Show only'), topicSelect);

  function paperCard(paper, open) {
    const shown = paper.questions.filter((x) => topic === 'all' || x.topic === topic);
    if (!shown.length) return null;
    // Group by part (A, B, C) or by unit for the older papers.
    const parts = [];
    for (const x of shown) {
      const name = partName(x);
      let g = parts.find((p) => p.name === name);
      if (!g) parts.push(g = { name, items: [] });
      g.items.push(x);
    }

    const toggleAll = el('button', { type: 'button', class: 'btn-quiet btn-small' }, 'Show all answers');
    toggleAll.addEventListener('click', () => {
      const all = [...card.querySelectorAll('.pq-answer')];
      const opening = all.some((d) => !d.open);
      for (const d of all) d.open = opening;
      toggleAll.textContent = opening ? 'Hide all answers' : 'Show all answers';
    });

    const card = el('details', { class: 'card paper', id: `paper-${paper.id}`, open: open || null },
      el('summary', {},
        el('span', { class: 'paper-title' }, paper.session),
        el('span', { class: 'paper-sub' }, `${paper.subject} · paper code ${paper.paperCode} · ${paper.marks} marks`),
        el('span', { class: 'paper-count' }, topic === 'all' ? `${shown.length} questions` : `${shown.length} on this topic`)),
      el('div', { class: 'paper-body' },
        el('div', { class: 'paper-meta' },
          el('span', {}, paper.pattern),
          el('span', { class: 'paper-actions' },
            toggleAll,
            el('a', { href: paper.pdf, target: '_blank', rel: 'noopener', class: 'btn-quiet btn-small' }, 'Original paper (PDF) ↗'))),
        parts.map((g) => {
          const marks = partMarks(paper, g.name);
          return el('section', { class: 'paper-part' },
            el('h3', {}, partTitle(g.name), marks ? el('span', { class: 'part-marks' }, `${marks} marks each`) : null),
            el('ol', { class: 'pq-list' }, g.items.map((x) => questionItem(paper, x))));
        })));
    return card;
  }

  let openId = PAPERS[0].id;
  function render() {
    replaceChildren($('pyq-paper-list'), PAPERS.map((p) => paperCard(p, p.id === openId || topic !== 'all')));
  }

  function fromAddress() {
    const { page, params } = hashParams();
    if (page !== 'pyq-papers') return;
    if (PAPERS.some((p) => p.id === params.paper)) openId = params.paper;
    render();
    // Wait a frame: on a fresh load the page is only shown after this runs.
    if (params.paper) requestAnimationFrame(() => document.getElementById(`paper-${openId}`)?.scrollIntoView({ block: 'start' }));
  }
  window.addEventListener('hashchange', fromAddress);
  render();
  fromAddress();
}

/* ---------------- questions by topic ---------------- */

/** One question with every paper it came from, and its answer. */
function groupItem(g) {
  const main = g.items[0];
  const wordings = new Set(g.items.map((i) => i.question.text));
  // Practice links from every paper, each once.
  const seen = new Set();
  const links = g.items.flatMap((i) => i.question.practise).filter((link) => {
    const href = pageLink(link.page, link.params);
    return !seen.has(href) && seen.add(href);
  });
  return el('li', { class: 'pq-group', id: `grp-${g.id}` },
    el('div', { class: 'pq-group-top' },
      el('span', { class: `asked-badge${g.items.length > 1 ? ' is-repeat' : ''}` }, askedText(g.items.length)),
      el('span', { class: 'pq-years' }, [...new Set(g.items.map((i) => i.paper.year))].join(' · '))),
    el('p', { class: 'pq-text' }, main.question.text),
    el('ul', { class: 'pq-sources' }, g.items.map(({ paper, question }) => el('li', {},
      el('a', { class: 'pq-from', href: pageLink('pyq-papers', { paper: paper.id }) }, whereText(paper, question)),
      wordings.size > 1 && question.text !== main.question.text ? el('span', { class: 'pq-wording' }, ` — ${question.text}`) : null))),
    links.length ? el('p', { class: 'pq-meta' }, practiseLinks(links)) : null,
    answerDetails(answerIdsFor(main.paper, main.question)));
}

function initTopics() {
  const $ = (id) => document.getElementById(id);
  $('pyq-tabs-topics').replaceWith(tabs('pyq-topics'));
  $('pyq-credit-topics').replaceWith(credit());
  let topic = stats[0].id; // most asked first
  let sort = 'asked';
  let query = '';

  const buttons = new Map(stats.map((s) => [s.id, el('a', {
    class: 'pick', href: pageLink('pyq-topics', { topic: s.id }),
  }, s.name, el('span', { class: 'pick-count' }, String(s.questions)))]));
  replaceChildren($('pyq-topic-picker'), [...buttons.values()]);

  const search = el('input', {
    type: 'search', id: 'pyq-search', class: 'search-input', placeholder: 'e.g. full adder, race-around, Gray',
    autocomplete: 'off', spellcheck: 'false',
    oninput: (e) => { query = e.target.value.trim(); render(); },
  });
  const sortSelect = el('select', { id: 'pyq-sort', onchange: (e) => { sort = e.target.value; render(); } },
    el('option', { value: 'asked' }, 'Most asked first'),
    el('option', { value: 'newest' }, 'Newest first'));
  replaceChildren($('pyq-topic-tools'),
    el('div', { class: 'pyq-search' }, el('label', { for: 'pyq-search' }, 'Search every question'), search),
    el('div', { class: 'pyq-filter' }, el('label', { for: 'pyq-sort' }, 'Sort'), sortSelect));

  const fold = (s) => s.toLowerCase().replace(/[’']/g, "'");
  const sorted = (list) => (sort === 'newest'
    ? [...list].sort((a, b) => b.items[0].paper.year - a.items[0].paper.year || b.items.length - a.items.length)
    : list);

  function render() {
    const searching = query.length >= 2;
    for (const [id, b] of buttons) b.setAttribute('aria-current', !searching && id === topic ? 'true' : 'false');
    let heading;
    let note;
    let list;
    if (searching) {
      const q = fold(query);
      list = groups.filter((g) => g.items.some((i) => fold(i.question.text).includes(q)) || fold(TOPICS[g.topic]).includes(q));
      heading = `Questions matching “${query}”`;
      note = list.length
        ? `${list.length} ${list.length === 1 ? 'question' : 'questions'} from every topic. Clear the search to go back to ${TOPICS[topic]}.`
        : 'Nothing matches. Try a shorter word, like “adder” or “K-map”.';
    } else {
      const s = stats.find((x) => x.id === topic);
      list = groups.filter((g) => g.topic === topic);
      const repeated = list.filter((g) => g.items.length > 1).length;
      heading = s.name;
      note = `${s.questions} questions in ${s.papers} of ${PAPERS.length} papers. ${list.length} different questions, ${repeated} of them asked more than once.`;
    }
    replaceChildren($('pyq-topic-list'), el('div', { class: 'card' },
      el('h2', {}, heading),
      el('p', { class: 'subtle' }, note),
      el('ol', { class: 'pq-list by-topic' }, sorted(list).map(groupItem))));
  }

  function fromAddress() {
    const { page, params } = hashParams();
    if (page !== 'pyq-topics') return;
    if (params.topic in TOPICS) topic = params.topic;
    if (params.open && query) { query = ''; search.value = ''; }
    render();
    if (params.open) {
      requestAnimationFrame(() => {
        const item = document.getElementById(`grp-${params.open}`);
        if (!item) return;
        const details = item.querySelector('.pq-answer');
        if (details) details.open = true;
        item.scrollIntoView({ block: 'start' });
      });
    }
  }
  window.addEventListener('hashchange', fromAddress);
  render();
  fromAddress();
}

export function initPyq() {
  initOverview();
  initPapers();
  initTopics();
}
