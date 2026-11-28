// The previous-papers index: every question is tagged, and every practice link works.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PAPERS, TOPICS, topicStats, questionsOnTopic, practiseLabel } from '../js/papers.js';
import { CIRCUITS } from '../js/combinational.js';
import { CHALLENGES } from '../js/circuit.js';
import { FLIP_FLOPS } from '../js/flipflops.js';
import { looksLikeTermList, parseTermList, minimizeTerms } from '../js/minterms.js';
import { parse } from '../js/parser.js';

const PAGES = ['table', 'combinational', 'builder', 'flipflops', 'counters', 'quiz', 'gates'];

test('papers have the details shown on the page', () => {
  assert.equal(new Set(PAPERS.map((p) => p.id)).size, PAPERS.length);
  for (const p of PAPERS) {
    for (const key of ['session', 'paperCode', 'subject', 'pattern']) assert.ok(p[key], `${p.id} ${key}`);
    assert.ok(Number.isInteger(p.year) && Number.isInteger(p.marks), p.id);
    assert.match(p.pdf, /^https:\/\/www\.ersahilkagyan\.com\/QPapers\/.+\.pdf$/, p.id);
    assert.ok(p.questions.length >= 10, p.id);
  }
  // Newest first.
  assert.deepEqual(PAPERS.map((p) => p.year), [...PAPERS.map((p) => p.year)].sort((a, b) => b - a));
});

test('every question has a known topic and a summary', () => {
  for (const p of PAPERS) {
    for (const q of p.questions) {
      assert.ok(q.topic in TOPICS, `${p.id} ${q.part} ${q.no}: ${q.topic}`);
      assert.ok(q.text.length > 10, `${p.id} ${q.no}`);
    }
  }
});

test('every practice link opens something that exists', () => {
  for (const p of PAPERS) {
    for (const q of p.questions) {
      for (const link of q.practise) {
        const where = `${p.id} ${q.part} ${q.no}`;
        assert.ok(PAGES.includes(link.page), where);
        assert.ok(practiseLabel(link), where);
        if (link.page === 'combinational') assert.ok(CIRCUITS.some((c) => c.id === link.params.c), `${where}: ${link.params.c}`);
        if (link.page === 'builder') assert.ok(CHALLENGES.some((c) => c.id === link.params.task), `${where}: ${link.params.task}`);
        if (link.page === 'flipflops') assert.ok(link.params.ff in FLIP_FLOPS, `${where}: ${link.params.ff}`);
        if (link.page === 'table' && link.params.f) {
          const f = link.params.f;
          if (looksLikeTermList(f)) {
            const spec = parseTermList(f);
            assert.ok(minimizeTerms(spec).sop, where);
          } else {
            assert.doesNotThrow(() => parse(f), `${where}: ${f}`);
          }
        }
      }
    }
  }
});

test('topic statistics add up', () => {
  const stats = topicStats();
  const total = PAPERS.reduce((n, p) => n + p.questions.length, 0);
  assert.equal(stats.reduce((n, s) => n + s.questions, 0), total);
  assert.equal(stats.length, Object.keys(TOPICS).length);
  for (let i = 1; i < stats.length; i++) assert.ok(stats[i - 1].questions >= stats[i].questions);
  for (const s of stats) assert.equal(questionsOnTopic(s.id).length, s.questions);
  // K-maps come up in every paper.
  assert.equal(stats.find((s) => s.id === 'minimise').papers, PAPERS.length);
});
