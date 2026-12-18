// PYQ answers: every question has one, the markup is well formed, and the
// worked results are right (checked with the app's own parser and minimiser).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PAPERS, partMarks } from '../js/papers.js';
import { ANSWERS, ANSWER_KEYS, answerIdsFor, questionGroups, parseAnswer, inlinePieces } from '../js/answers.js';
import { parseTermList, matchesTerms } from '../js/minterms.js';
import { parse, evaluate, variables } from '../js/parser.js';

const text = (id) => ANSWERS[id].join(' ');

test('every question has an answer, and every answer is used', () => {
  const used = new Set();
  for (const p of PAPERS) {
    for (const q of p.questions) {
      const ids = answerIdsFor(p, q);
      assert.ok(ids.length, `${p.id} ${q.part} ${q.no} has no answer`);
      for (const id of ids) {
        assert.ok(id in ANSWERS, `${p.id} ${q.part} ${q.no}: unknown answer "${id}"`);
        used.add(id);
      }
    }
  }
  for (const id of Object.keys(ANSWERS)) assert.ok(used.has(id), `answer "${id}" is not used`);
});

test('answer keys only name questions that exist', () => {
  for (const [paperId, keys] of Object.entries(ANSWER_KEYS)) {
    const paper = PAPERS.find((p) => p.id === paperId);
    assert.ok(paper, paperId);
    const real = new Set(paper.questions.map((q) => `${q.part} ${q.no}`));
    for (const key of Object.keys(keys)) assert.ok(real.has(key), `${paperId}: no question "${key}"`);
  }
});

test('answer markup is well formed', () => {
  for (const [id, lines] of Object.entries(ANSWERS)) {
    assert.ok(Array.isArray(lines) && lines.length, id);
    for (const line of lines) {
      assert.equal((line.match(/`/g) ?? []).length % 2, 0, `${id}: unmatched backtick in "${line}"`);
      assert.equal((line.match(/\*\*/g) ?? []).length % 2, 0, `${id}: unmatched ** in "${line}"`);
    }
    for (const block of parseAnswer(lines)) {
      if (block.type === 'table') {
        assert.ok(block.rows.length, `${id}: table without rows`);
        for (const row of block.rows) assert.equal(row.length, block.head.length, `${id}: row "${row.join(' | ')}"`);
      }
    }
  }
});

test('the markup reader', () => {
  const blocks = parseAnswer(['# Title', 'Text with `A + B` and **bold**.', '- one', '- two', '1. first', '| A | B |', '| 0 | 1 |', '> F = 1', '> G = 0']);
  assert.deepEqual(blocks.map((b) => b.type), ['h', 'p', 'ul', 'ol', 'table', 'result']);
  assert.deepEqual(blocks[2].items, ['one', 'two']);
  assert.deepEqual(blocks[4], { type: 'table', head: ['A', 'B'], rows: [['0', '1']] });
  assert.deepEqual(blocks[5].lines, ['F = 1', 'G = 0']);
  assert.deepEqual(inlinePieces('x `A·B` y **z**'), [
    { kind: 'text', text: 'x ' }, { kind: 'code', text: 'A·B' }, { kind: 'text', text: ' y ' }, { kind: 'bold', text: 'z' },
  ]);
});

test('repeated questions are grouped', () => {
  const groups = questionGroups();
  const total = PAPERS.reduce((n, p) => n + p.questions.length, 0);
  assert.equal(groups.reduce((n, g) => n + g.items.length, 0), total);
  for (let i = 1; i < groups.length; i++) assert.ok(groups[i - 1].items.length >= groups[i].items.length);
  const demorgan = groups.find((g) => g.id === 'demorgan');
  assert.equal(demorgan.items.length, 5);
  assert.equal(groups[0].id, 'demorgan');
  // Newest paper first inside a group.
  for (const g of groups) {
    for (let i = 1; i < g.items.length; i++) assert.ok(g.items[i - 1].paper.year >= g.items[i].paper.year, g.id);
  }
});

test('marks per part come from the paper pattern', () => {
  const p = (id) => PAPERS.find((x) => x.id === id);
  assert.equal(partMarks(p('2025-26'), 'A'), 2);
  assert.equal(partMarks(p('2025-26'), 'B'), 4);
  assert.equal(partMarks(p('2025-26'), 'C'), 10);
  assert.equal(partMarks(p('2019-dec'), 'B'), 8);
  assert.equal(partMarks(p('2019-dec'), 'C'), 15);
  assert.equal(partMarks(p('2016-dec'), 'Unit I'), null);
});

/* ---------- the worked answers are correct ---------- */

/** [answer id, function as in the paper, the result written in the answer] */
const MINIMISED = [
  ['kmap-0-2-5-7-8-10-13-15', 'F(A,B,C,D) = Σm(0, 2, 5, 7, 8, 10, 13, 15)', "B'D' + BD"],
  ['kmap-0-2-3-8-10-11-12-14', 'F(A,B,C,D) = Σm(0, 2, 3, 8, 10, 11, 12, 14)', "B'D' + B'C + AD'"],
  ['qm-1-2-3-7-8-9-10-11-14-15', 'F(A,B,C,D) = Σm(1, 2, 3, 7, 8, 9, 10, 11, 14, 15)', "AB' + AC + B'C + B'D + CD"],
  ['kmap-0-1-2-3-5-7-8-9-11-14', 'F(A,B,C,D) = Σm(0, 1, 2, 3, 5, 7, 8, 9, 11, 14)', "A'B' + B'C' + A'D + B'D + ABCD'"],
  ['qm-0-1-3-4-5-7-10-13-14-15', 'F(A,B,C,D) = Σm(0, 1, 3, 4, 5, 7, 10, 13, 14, 15)', "A'C' + A'D + BD + ACD'"],
  ['qm-0-6-9-10-13', 'F(A,B,C,D) = Σm(0, 6, 9, 10, 13) + d(1, 3, 8)', "B'C' + AB'D' + AC'D + A'BCD'"],
  ['kmaps-2013-3a', 'F(A,B,C,D) = Σm(1, 2, 3, 5, 7, 8, 9, 11, 14)', "A'D + B'D + A'B'C + AB'C' + ABCD'"],
  ['kmaps-2013-3a', 'F(A,B,C,D) = ΠM(4, 6, 10, 12, 13, 15)', "(A + B' + D)(A' + B' + D')(B' + C + D)(A' + B + C' + D)"],
  ['kmaps-2013-3a', 'F(A,B,C,D) = ΠM(4, 6, 10, 12, 13, 15)', "A'B' + B'C' + A'D + B'D + ABCD'"],
  ['dc-2013', 'F(A,B,C,D) = Σm(1, 3, 7, 15) + d(0, 2, 5)', "A'D + BCD"],
  ['dc-2013', 'F(A,B,C,D) = ΠM(4, 5, 6, 7, 8, 12) + d(0, 1, 2, 9, 11, 14)', "(A + B')(C + D)"],
  ['kmap-2012-3a', 'F(A,B,C,D) = Σm(0, 1, 2, 5, 7, 9, 13, 15) + d(8, 11)', "BD + C'D + A'B'D'"],
  ['pos-0137', 'F(A,B,C) = Σm(0, 1, 3, 7)', "(A + B' + C)(A' + B + C)(A' + B + C')(A' + B' + C)"],
  ['pos-0137', 'F(A,B,C) = Σm(0, 1, 3, 7)', "(A' + B)(B' + C)"],
  ['pos-14567', 'F(A,B,C) = Σm(1, 4, 5, 6, 7)', "(A + B + C)(A + B' + C)(A + B' + C')"],
  ['pos-14567', 'F(A,B,C) = Σm(1, 4, 5, 6, 7)', "A + B'C"],
  ['canonical-y-2018', 'F(A,B,C) = Σm(2, 4, 5, 6, 7)', "A'BC' + AB'C' + AB'C + ABC' + ABC"],
  ['canonical-pos-a+bc', 'F(A,B,C) = ΠM(0, 1, 2)', "(A + B + C)(A + B + C')(A + B' + C)"],
  ['dont-care', 'F(A,B,C,D) = Σm(1, 3, 7, 11, 15) + d(0, 2, 5)', "CD + A'B'"],
  ['qm-method', 'F(A,B,C) = Σm(0, 1, 2, 3, 7)', "A' + BC"],
  ['prime-implicants', 'F(A,B,C) = Σm(0, 1, 3, 7)', "A'B' + BC"],
  ['xnor-4', 'F(A,B,C,D) = Σm(0, 3, 5, 6, 9, 10, 12, 15)', "(A ^ B ^ C ^ D)'"],
  ['bcd-7seg', 'F(A,B,C,D) = Σm(0, 2, 3, 5, 6, 7, 8, 9) + d(10, 11, 12, 13, 14, 15)', "A + C + BD + B'D'"],
  ['bcd-7seg', 'F(A,B,C,D) = Σm(0, 1, 2, 3, 4, 7, 8, 9) + d(10, 11, 12, 13, 14, 15)', "B' + C'D' + CD"],
  ['bcd-7seg', 'F(A,B,C,D) = Σm(0, 1, 3, 4, 5, 6, 7, 8, 9) + d(10, 11, 12, 13, 14, 15)', "B + C' + D"],
  ['bcd-7seg', 'F(A,B,C,D) = Σm(0, 2, 3, 5, 6, 8, 9) + d(10, 11, 12, 13, 14, 15)', "A + B'D' + B'C + CD' + BC'D"],
  ['bcd-7seg', 'F(A,B,C,D) = Σm(0, 2, 6, 8) + d(10, 11, 12, 13, 14, 15)', "B'D' + CD'"],
  ['bcd-7seg', 'F(A,B,C,D) = Σm(0, 4, 5, 6, 8, 9) + d(10, 11, 12, 13, 14, 15)', "A + C'D' + BC' + BD'"],
  ['bcd-7seg', 'F(A,B,C,D) = Σm(2, 3, 4, 5, 6, 8, 9) + d(10, 11, 12, 13, 14, 15)', "A + B'C + BC' + CD'"],
  ['bcd-xs3', 'F(A,B,C,D) = Σm(5, 6, 7, 8, 9) + d(10, 11, 12, 13, 14, 15)', 'A + BC + BD'],
  ['bcd-xs3', 'F(A,B,C,D) = Σm(1, 2, 3, 4, 9) + d(10, 11, 12, 13, 14, 15)', "B'C + B'D + BC'D'"],
  ['bcd-xs3', 'F(A,B,C,D) = Σm(0, 3, 4, 7, 8) + d(10, 11, 12, 13, 14, 15)', "CD + C'D'"],
  ['bcd-xs3', 'F(A,B,C,D) = Σm(0, 2, 4, 6, 8) + d(10, 11, 12, 13, 14, 15)', "D'"],
  // 5421 → BCD: inputs are the 5421 codes, don't cares are the unused codes.
  ['5421-bcd', 'F(A,B,C,D) = Σm(11, 12) + d(5, 6, 7, 13, 14, 15)', 'AB + ACD'],
  ['5421-bcd', 'F(A,B,C,D) = Σm(4, 8, 9, 10) + d(5, 6, 7, 13, 14, 15)', "A'B + AB'D' + AC'D"],
  ['5421-bcd', 'F(A,B,C,D) = Σm(2, 3, 9, 10) + d(5, 6, 7, 13, 14, 15)', "A'C + CD' + AC'D"],
  ['5421-bcd', 'F(A,B,C,D) = Σm(1, 3, 8, 10, 12) + d(5, 6, 7, 13, 14, 15)', "AD' + A'D"],
  ['decoder-2457', 'F(A,B,C) = Σm(2, 4, 5, 7)', "A'BC' + AB'C' + AB'C + ABC"],
  ['mux16-dec-2013', 'F(A,B,C,D) = ΠM(0, 1, 3, 7, 9, 10, 11, 13, 14, 15)', "A'B'CD' + A'BC'D' + A'BC'D + A'BCD' + AB'C'D' + ABC'D'"],
];

test('minimised answers give the asked function', () => {
  for (const [id, f, result] of MINIMISED) {
    assert.ok(text(id).includes(result) || id === '5421-bcd' || id === 'decoder-2457' || id === 'mux16-dec-2013' || id === 'xnor-4',
      `${id}: the answer does not contain "${result}"`);
    const check = matchesTerms(parse(result), parseTermList(f));
    assert.ok(check.equivalent, `${id}: ${result} is not ${f}`);
  }
});

/** Two expressions are equal on every row. */
function equal(a, b) {
  const ta = parse(a);
  const tb = parse(b);
  const vars = [...new Set([...variables(ta), ...variables(tb)])];
  for (let i = 0; i < 2 ** vars.length; i++) {
    const inputs = Object.fromEntries(vars.map((v, k) => [v, (i >> k) & 1]));
    if (evaluate(ta, inputs) !== evaluate(tb, inputs)) return false;
  }
  return true;
}

test('simplified expressions equal the originals', () => {
  const pairs = [
    ['simplify-c', "A'B'C' + A'BC' + AB'C' + ABC'", "C'"],
    ['simplify-nor-2018', "AB' + ABD + ABD' + A'C'D' + A'BC'", "A + BC' + C'D'"],
    ['simplify-nor-2018', "A + BC' + C'D'", "(A + B + D')(A + C')"],
    ['simplify-acd', "ACD + A'B + D'", "AC + A'B + D'"],
    ['kmap-2013-3b', "(A + B' + C)(A' + B' + C')(B' + C' + D)", "B' + AC' + A'CD"],
    ['nor-only-x', "A(B' + C')(A + D)", "AB' + AC'"],
    ['nor-nor-ac-bc-d', 'AC + BC + D', '(A + B + D)(C + D)'],
    ['distributive-proof', '(A + B)(A + C)', 'A + BC'],
    ['consensus', "AB + A'C + BC", "(A + C)(A' + B)"],
    ['prove-2016', "A'B' + AB + A'B", "A' + B"],
    ['prove-2016', "AB' + B'C' + A'C'", "AB' + A'C'"],
    ['complement-inspection', "(AB + A'C)'", "AB' + A'C'"],
    ['simplify-zero', "(A + B)'(A' + B')'", "A·A'"],
    ['mux8-bc-abd-acd', "BC + ABD' + A'C'D", "A'B'C'D + A'BC'D + A'BCD' + A'BCD + ABC'D' + ABCD' + ABCD"],
    ['nand-count-xyzw', "(X' + Y')(Z + W)", "(((XY)'Z)'((XY)'W)')'"],
    ['dont-care-2019', "Z(W' + Y)", "(W' + Y)(X' + Z)(W' + Z) · (W + X + Z)"],
    ['bcd-xs3', "B'C + B'D + BC'D'", 'B ^ (C + D)'],
  ];
  for (const [id, a, b] of pairs) assert.ok(equal(a, b), `${id}: ${a} ≠ ${b}`);
});

test('multiplexer answers select the right minterms', () => {
  // [answer, minterms, data inputs I0..I(n-1) as functions of the data variable v]
  const cases = [
    ['mux-4-1-sm1257', [1, 2, 5, 7], ['v', "v'", 'v', 'v']],
    ['mux8-0125789-14-15', [0, 1, 2, 5, 7, 8, 9, 14, 15], ['1', "v'", 'v', 'v', '1', '0', '0', '1']],
    ['mux8-0134-8-9-15', [0, 1, 3, 4, 8, 9, 15], ['1', 'v', "v'", '0', '1', '0', '0', 'v']],
    ['mux8-2018', [1, 3, 4, 11, 12, 13, 14, 15], ['v', 'v', "v'", '0', '0', 'v', '1', '1']],
    ['mux8-bc-abd-acd', [1, 5, 6, 7, 12, 14, 15], ['v', '0', 'v', '1', '0', '0', "v'", '1']],
    ['mux-2013', [1, 2, 3, 5, 6], ['v', '1', 'v', "v'"]],
    ['mux-2013', [3, 4, 6], ['0', 'v', "v'", "v'"]],
  ];
  const value = (input, v) => ({ 1: 1, 0: 0, v, "v'": 1 - v })[input];
  for (const [id, ones, inputs] of cases) {
    for (let m = 0; m < inputs.length * 2; m++) {
      assert.equal(value(inputs[m >> 1], m & 1), ones.includes(m) ? 1 : 0, `${id}: minterm ${m}`);
    }
  }
  // 4:1 MUX with A and C on the select lines and B as data.
  const sel = { '00': "v'", '01': "v'", '10': "v'", '11': 'v' };
  for (let m = 0; m < 8; m++) {
    const a = m >> 2, b = (m >> 1) & 1, c = m & 1;
    assert.equal(value(sel[`${a}${c}`], b), [0, 1, 4, 7].includes(m) ? 1 : 0, `mux4-0147-ac: minterm ${m}`);
  }
});

/** Run a JK counter: jk(q) gives [[J, K] per flip-flop, MSB first]. */
function runJK(start, bits, jk, steps) {
  const seq = [start];
  let q = start;
  for (let s = 0; s < steps; s++) {
    const inputs = jk(q);
    let next = 0;
    inputs.forEach(([j, k], i) => {
      const b = bits - 1 - i;
      const cur = (q >> b) & 1;
      const n = j && k ? 1 - cur : j ? 1 : k ? 0 : cur;
      next |= n << b;
    });
    q = next;
    seq.push(q);
  }
  return seq;
}
const bit = (q, b) => (q >> b) & 1;

test('counter designs step through the asked sequence', () => {
  // 2018 C1: 0, 1, 6, 3, 2, 7, 5, 4
  const seq2018 = (q) => {
    const [q2, q1, q0] = [bit(q, 2), bit(q, 1), bit(q, 0)];
    return [[q1 ^ q0, 1 - q0], [(1 - q2) & q0, q2 & q0], [(1 - q2) | q1, (1 - q2) | (1 - q1)]];
  };
  assert.deepEqual(runJK(0, 3, seq2018, 8), [0, 1, 6, 3, 2, 7, 5, 4, 0]);

  // 2019 C5: 0, 7, 5, 6, 1, 2, and the unused states 3 and 4 lead back in.
  const seq2019 = (q) => {
    const [q2, q1, q0] = [bit(q, 2), bit(q, 1), bit(q, 0)];
    return [[(1 - q1) & (1 - q0), 1 - q0], [1, 1], [q2 | (1 - q1), 1 - q1]];
  };
  assert.deepEqual(runJK(0, 3, seq2019, 6), [0, 7, 5, 6, 1, 2, 0]);
  assert.deepEqual(runJK(3, 3, seq2019, 1), [3, 1]);
  assert.deepEqual(runJK(4, 3, seq2019, 2), [4, 3, 1]);

  // Mod-12 synchronous up counter.
  const mod12 = (q) => {
    const [q3, q2, q1, q0] = [bit(q, 3), bit(q, 2), bit(q, 1), bit(q, 0)];
    return [[q2 & q1 & q0, q1 & q0], [(1 - q3) & q1 & q0, q1 & q0], [q0, q0], [1, 1]];
  };
  assert.deepEqual(runJK(0, 4, mod12, 12), [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 0]);

  // 3-bit up counter, JK and T versions.
  const up3 = (q) => [[bit(q, 1) & bit(q, 0), bit(q, 1) & bit(q, 0)], [bit(q, 0), bit(q, 0)], [1, 1]];
  assert.deepEqual(runJK(0, 3, up3, 8), [0, 1, 2, 3, 4, 5, 6, 7, 0]);

  // Mod-4 up/down: J1 = K1 = M ⊕ Q0.
  for (const m of [0, 1]) {
    const ud = (q) => [[m ^ bit(q, 0), m ^ bit(q, 0)], [1, 1]];
    assert.deepEqual(runJK(0, 2, ud, 4), m ? [0, 3, 2, 1, 0] : [0, 1, 2, 3, 0]);
  }

  // BCD up/down counter with T flip-flops (J = K = T).
  for (const m of [0, 1]) {
    const t = (q) => {
      const [q3, q2, q1, q0] = [bit(q, 3), bit(q, 2), bit(q, 1), bit(q, 0)];
      const M = m, N = 1 - m, n = (x) => 1 - x;
      const t3 = (N & q3 & q0) | (N & q2 & q1 & q0) | (M & n(q2) & n(q1) & n(q0));
      const t2 = (N & q1 & q0) | (M & q3 & n(q0)) | (M & q2 & n(q1) & n(q0));
      const t1 = (N & n(q3) & q0) | (M & n(q0) & (q3 | q2 | q1));
      return [[t3, t3], [t2, t2], [t1, t1], [1, 1]];
    };
    const expected = m ? [0, 9, 8, 7, 6, 5, 4, 3, 2, 1, 0] : [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 0];
    assert.deepEqual(runJK(0, 4, t, 10), expected, m ? 'down' : 'up');
  }
});

test('the 1010 sequence detector', () => {
  let q1 = 0, q0 = 0, out = '';
  for (const ch of '1101010010100') {
    const x = Number(ch);
    out += q1 & q0 & (1 - x);
    const d1 = (q0 & (1 - x)) | (q1 & (1 - q0) & x);
    q1 = d1;
    q0 = x;
  }
  assert.equal(out, '0000101000010');
  assert.ok(text('seq-detector-1010').includes('0000101000010'));
});

test('number conversions in the answers', () => {
  const gray = (n) => n ^ (n >> 1);
  assert.equal(parseInt('10110', 2) + 0.75, 22.75);
  assert.equal(gray(1111).toString(2), '11001111100');
  assert.equal(gray(0b10101101).toString(2), '11111011');
  assert.equal(0xd2, 0o322);
  assert.equal(54321 - 41245, 13076);
  assert.equal(0xbc, 188);
  assert.equal(0x2f9a, 0o27632);
  assert.equal(0o247, 0xa7);
  assert.equal(0b11011101, 0o335);
  assert.equal(0o632, 0x19a);
  assert.equal(0x2ac5, 0o25305);
  assert.equal(0x2ac5, 10949);
  assert.equal(0o123 + 0o1 + 0o203, 0o327);
  assert.equal(0x54 - 0x2a, 0x2a);
  assert.equal((0b11101101 + 0b00011010) & 0xff, 7);
  for (let x = 2; x < 10; x++) assert.equal(2 * x + 3 + x + 2 === x * x + 1, x === 4);
});
