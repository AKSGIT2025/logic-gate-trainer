/**
 * papers-ui.js — previous RTU papers: browse by year or by topic, and jump
 * from a question to the page where it can be practised.
 * The data (question summaries, topics, links) lives in js/papers.js.
 */

import { PAPERS, TOPICS, SOURCE_PAGE, topicStats, questionsOnTopic, practiseLabel } from '../papers.js';
import { el, replaceChildren, pageLink, hashParams } from './dom.js';

export function initPapers() {
  const $ = (id) => document.getElementById(id);
  let view = 'year'; // 'year' or 'topic'
  let topic = 'all';

  $('papers-source').href = SOURCE_PAGE;
  const stats = topicStats();
  const total = PAPERS.reduce((n, p) => n + p.questions.length, 0);
  const years = PAPERS.map((p) => p.year);
  $('papers-summary').textContent =
    `${PAPERS.length} papers from ${Math.min(...years)} to ${PAPERS[0].session.split(' ')[0]}, ${total} questions in all.`;
  const [first, second] = stats;
  $('papers-key').replaceChildren(el('strong', {}, 'Key idea: '),
    `the most-asked topics are ${first.name} (${first.questions} questions) and ${second.name} (${second.questions}). `
    + 'Most topics come up in nearly every paper, so cover all of them, starting with these.');

  /* ---------- view switch and topic filter ---------- */

  const viewButtons = [['year', 'By year'], ['topic', 'By topic']].map(([value, label]) =>
    el('button', { type: 'button', class: 'pick', 'aria-pressed': String(value === view), onclick: () => setView(value) }, label));
  replaceChildren($('papers-view'), viewButtons);

  const topicSelect = el('select', { id: 'papers-topic', onchange: (e) => { topic = e.target.value; render(); } },
    el('option', { value: 'all' }, 'All topics'),
    Object.entries(TOPICS).map(([id, name]) => el('option', { value: id }, name)));
  replaceChildren($('papers-filter'), el('label', { for: 'papers-topic' }, 'Topic'), topicSelect);

  function setView(value) {
    view = value;
    viewButtons.forEach((b, i) => b.setAttribute('aria-pressed', String(['year', 'topic'][i] === view)));
    render();
  }

  /* ---------- pieces ---------- */

  const topicTag = (id) => el('span', { class: `topic-tag topic-${id}` }, TOPICS[id]);

  function practiseLinks(links) {
    if (!links.length) return null;
    return el('span', { class: 'practise' },
      links.map((link) => el('a', { href: pageLink(link.page, link.params), class: 'practise-link' },
        practiseLabel(link), link.params.f ? el('span', { class: 'mono practise-fn' }, ` ${link.params.f}`) : null, ' →')));
  }

  function questionItem(qn, paper = null) {
    return el('li', { class: 'pq' },
      el('span', { class: 'pq-no' }, paper ? `${paper.year}` : `${qn.part.replace(' (or)', '')} ${qn.no}`,
        qn.part.includes('(or)') ? el('span', { class: 'pq-or' }, 'or') : null),
      el('div', { class: 'pq-body' },
        el('p', { class: 'pq-text' }, qn.text),
        el('p', { class: 'pq-meta' },
          paper ? el('span', { class: 'subtle' }, `${paper.session} · ${qn.part.replace(' (or)', ' (choice)')} Q${qn.no} · `) : null,
          paper ? null : topicTag(qn.topic),
          practiseLinks(qn.practise))));
  }

  function paperCard(paper, open) {
    const shown = paper.questions.filter((x) => topic === 'all' || x.topic === topic);
    if (!shown.length) return null;
    // Group by part (A, B, C or Unit I, Unit II, ...).
    const parts = [];
    for (const x of shown) {
      const name = x.part.replace(' (or)', '');
      let g = parts.find((p) => p.name === name);
      if (!g) parts.push(g = { name, items: [] });
      g.items.push(x);
    }
    return el('details', { class: 'card paper', open: open || null },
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

  function byTopic() {
    const chosen = topic === 'all' ? stats : stats.filter((s) => s.id === topic);
    return [
      el('div', { class: 'card' },
        el('h2', {}, 'How often each topic is asked'),
        el('p', { class: 'subtle' }, 'Tap a topic to list its questions from every paper.'),
        el('ul', { class: 'topic-bars' }, stats.map((s) => el('li', {},
          el('button', {
            type: 'button', class: `topic-bar${topic === s.id ? ' is-on' : ''}`,
            onclick: () => { topic = topic === s.id ? 'all' : s.id; topicSelect.value = topic; render(); },
            'aria-pressed': String(topic === s.id),
          },
          el('span', { class: 'topic-bar-name' }, s.name),
          el('span', { class: 'topic-bar-track' }, el('span', { class: 'topic-bar-fill', style: `width:${(s.questions / stats[0].questions) * 100}%` })),
          el('span', { class: 'topic-bar-value' }, `${s.questions} questions · in ${s.papers} of ${PAPERS.length} papers`)))))),
      chosen.map((s) => el('div', { class: 'card' },
        el('h2', {}, s.name),
        el('ol', { class: 'pq-list by-topic' }, questionsOnTopic(s.id).map(({ paper, question }) => questionItem(question, paper))))),
    ];
  }

  function render() {
    if (view === 'year') {
      const cards = PAPERS.map((p, i) => paperCard(p, i === 0 || topic !== 'all')).filter(Boolean);
      replaceChildren($('papers-list'), cards);
    } else {
      replaceChildren($('papers-list'), byTopic());
    }
  }

  // A link like #papers?topic=minimise opens the topic view.
  function fromAddress() {
    const { page, params } = hashParams();
    if (page !== 'papers' || !(params.topic in TOPICS)) return;
    topic = params.topic;
    topicSelect.value = topic;
    setView('topic');
  }
  window.addEventListener('hashchange', fromAddress);
  render();
  fromAddress();
}
