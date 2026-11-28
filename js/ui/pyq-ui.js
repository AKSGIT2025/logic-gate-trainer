/**
 * pyq-ui.js — the RTU PYQ (previous year questions) section, kept apart
 * from the study topics. Three pages:
 *   #pyq          overview: most-asked topics and the list of papers
 *   #pyq-papers   every paper, question by question (#pyq-papers?paper=2024-jan)
 *   #pyq-topics   every question on one topic, from all years (#pyq-topics?topic=minimise)
 * The data (question summaries, topics, links) lives in js/papers.js.
 */

import { PAPERS, TOPICS, SOURCE_PAGE, topicStats, questionsOnTopic, practiseLabel } from '../papers.js';
import { el, replaceChildren, pageLink, hashParams } from './dom.js';

const TABS = [
  ['pyq', 'Overview'],
  ['pyq-papers', 'Papers by year'],
  ['pyq-topics', 'Questions by topic'],
];

const stats = topicStats();
const totalQuestions = PAPERS.reduce((n, p) => n + p.questions.length, 0);
const oldest = Math.min(...PAPERS.map((p) => p.year));
const newest = PAPERS[0].session.split(' ')[0];

/* ---------------- shared pieces ---------------- */

const topicTag = (id) => el('span', { class: 'topic-tag' }, TOPICS[id]);

function practiseLinks(links) {
  if (!links.length) return null;
  return el('span', { class: 'practise' },
    links.map((link) => el('a', { href: pageLink(link.page, link.params), class: 'practise-link' },
      practiseLabel(link), link.params.f ? el('span', { class: 'mono practise-fn' }, ` ${link.params.f}`) : null, ' →')));
}

/** One question. With `paper`, it is listed under a topic, so it says which paper it is from. */
function questionItem(qn, paper = null) {
  const partName = qn.part.replace(' (or)', '');
  return el('li', { class: 'pq' },
    el('span', { class: 'pq-no' }, paper ? String(paper.year) : `${partName} ${qn.no}`,
      qn.part.includes('(or)') && !paper ? el('span', { class: 'pq-or' }, 'or') : null),
    el('div', { class: 'pq-body' },
      el('p', { class: 'pq-text' }, qn.text),
      el('p', { class: 'pq-meta' },
        paper
          ? el('a', { class: 'pq-from', href: pageLink('pyq-papers', { paper: paper.id }) },
            `${paper.session} · ${/^[ABC]$/.test(partName) ? `Part ${partName}` : partName} Q${qn.no}`)
          : topicTag(qn.topic),
        practiseLinks(qn.practise))));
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
    '. The question summaries here are written for this app; open the original paper for the exact wording.');
}

/* ---------------- overview ---------------- */

function initOverview() {
  const $ = (id) => document.getElementById(id);
  $('pyq-tabs-overview').replaceWith(tabs('pyq'));
  $('pyq-summary').textContent = `${PAPERS.length} papers from ${oldest} to ${newest}, ${totalQuestions} questions, each linked to a page where you can practise it.`;

  replaceChildren($('pyq-topic-bars'), stats.map((s) => el('li', {},
    el('a', { class: 'topic-bar', href: pageLink('pyq-topics', { topic: s.id }) },
      el('span', { class: 'topic-bar-name' }, s.name),
      el('span', { class: 'topic-bar-track' }, el('span', { class: 'topic-bar-fill', style: `width:${(s.questions / stats[0].questions) * 100}%` })),
      el('span', { class: 'topic-bar-value' }, `${s.questions} questions · in ${s.papers} of ${PAPERS.length} papers`)))));

  replaceChildren($('pyq-paper-grid'), PAPERS.map((p) => el('li', {},
    el('a', { class: 'pyq-paper', href: pageLink('pyq-papers', { paper: p.id }) },
      el('span', { class: 'pyq-paper-year' }, String(p.year)),
      el('span', { class: 'pyq-paper-session' }, p.session),
      el('span', { class: 'pyq-paper-meta' }, `${p.paperCode} · ${p.marks} marks · ${p.questions.length} questions`)))));
  $('pyq-credit-overview').replaceWith(credit());

  // The start page shows the same numbers.
  const home = document.getElementById('home-pyq-stats');
  if (home) home.textContent = `${PAPERS.length} papers (${oldest} to ${newest}) · ${totalQuestions} questions · ${Object.keys(TOPICS).length} topics`;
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
      const name = x.part.replace(' (or)', '');
      let g = parts.find((p) => p.name === name);
      if (!g) parts.push(g = { name, items: [] });
      g.items.push(x);
    }
    return el('details', { class: 'card paper', id: `paper-${paper.id}`, open: open || null },
      el('summary', {},
        el('span', { class: 'paper-title' }, paper.session),
        el('span', { class: 'paper-sub' }, `${paper.subject} · paper code ${paper.paperCode} · ${paper.marks} marks`),
        el('span', { class: 'paper-count' }, topic === 'all' ? `${shown.length} questions` : `${shown.length} on this topic`)),
      el('div', { class: 'paper-body' },
        el('p', { class: 'paper-meta' },
          el('span', {}, paper.pattern),
          el('a', { href: paper.pdf, target: '_blank', rel: 'noopener', class: 'btn-quiet btn-small' }, 'Open the original paper (PDF) ↗')),
        parts.map((g) => el('section', { class: 'paper-part' },
          el('h3', {}, /^[ABC]$/.test(g.name) ? `Part ${g.name}` : g.name),
          el('ol', { class: 'pq-list' }, g.items.map((x) => questionItem(x)))))));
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

function initTopics() {
  const $ = (id) => document.getElementById(id);
  $('pyq-tabs-topics').replaceWith(tabs('pyq-topics'));
  $('pyq-credit-topics').replaceWith(credit());
  let topic = stats[0].id; // most asked first

  const buttons = new Map(stats.map((s) => [s.id, el('a', {
    class: 'pick', href: pageLink('pyq-topics', { topic: s.id }),
  }, s.name, el('span', { class: 'pick-count' }, String(s.questions)))]));
  replaceChildren($('pyq-topic-picker'), [...buttons.values()]);

  function render() {
    for (const [id, b] of buttons) b.setAttribute('aria-current', id === topic ? 'true' : 'false');
    const s = stats.find((x) => x.id === topic);
    const items = questionsOnTopic(topic);
    replaceChildren($('pyq-topic-list'), el('div', { class: 'card' },
      el('h2', {}, s.name),
      el('p', { class: 'subtle' }, `${s.questions} questions in ${s.papers} of ${PAPERS.length} papers, newest first.`),
      el('ol', { class: 'pq-list by-topic' }, items.map(({ paper, question }) => questionItem(question, paper)))));
  }

  function fromAddress() {
    const { page, params } = hashParams();
    if (page !== 'pyq-topics') return;
    if (params.topic in TOPICS) topic = params.topic;
    render();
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
