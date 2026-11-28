/**
 * table-ui.js — the truth-table verifier, K-map, Quine-McCluskey steps
 * and the simplification check.
 */

import { parse, toString, ParseError } from '../parser.js';
import { truthTable, minimize, kmapLayout, covers, patternToTerm, equivalent, literalCount } from '../minimize.js';
import { looksLikeTermList, parseTermList, termTable, minimizeTerms, matchesTerms } from '../minterms.js';
import { hashParams } from './dom.js';
import { el, bit, replaceChildren } from './dom.js';

// Colours used to outline K-map groups (one per chosen term).
const GROUP_COUNT = 6;

export function initTruthTable() {
  const $ = (id) => document.getElementById(id);
  let current = null; // { text, tree, result }

  function showError(text, err) {
    $('table-results').hidden = true;
    const column = err.column ?? null;
    replaceChildren($('table-error'),
      el('p', { class: 'error-message' }, err.message),
      column ? el('pre', { class: 'error-pointer', 'aria-hidden': 'true' },
        text, '\n', ' '.repeat(column - 1), '^') : null);
    $('table-input').setAttribute('aria-invalid', 'true');
  }

  function build(text) {
    replaceChildren($('table-error'));
    $('table-input').removeAttribute('aria-invalid');
    const isTermList = looksLikeTermList(text);
    let tree = null;
    let spec = null;
    let table;
    let result;
    try {
      if (isTermList) {
        // Exam-style notation: F(A,B,C,D) = Σm(…) + d(…), or ΠM(…).
        spec = parseTermList(text);
        table = termTable(spec);
        result = minimizeTerms(spec);
      } else {
        tree = parse(text);
        table = truthTable(tree);
        result = minimize(tree);
      }
    } catch (err) {
      if (isTermList || err instanceof ParseError || /Too many variables/.test(err.message)) return showError(text, err);
      throw err;
    }
    current = { text, tree, spec, result };

    const ones = result.minterms.length;
    const dcs = result.dontCares?.length ?? 0;
    $('table-summary').textContent = table.variables.length === 0
      ? 'No variables: this expression is a constant.'
      : `${table.variables.length} variable${table.variables.length > 1 ? 's' : ''}, ${table.rows.length} rows, output is 1 in ${ones} row${ones === 1 ? '' : 's'}`
        + (dcs ? `, and a don't care (X) in ${dcs}.` : '.');
    replaceChildren($('table-output'), renderTable(table, tree ? toString(tree) : 'F'));
    replaceChildren($('kmap-output'), renderKmap(result));
    replaceChildren($('qm-output'), renderQM(result));
    if (spec?.form === 'POS') {
      $('qm-output').prepend(el('p', { class: 'subtle' }, `ΠM lists the rows where F = 0, so F = 1 in all the other rows: Σm(${spec.minterms.join(', ')}).`));
    }

    $('simplify-original').textContent = text;
    $('simplify-input').value = '';
    replaceChildren($('simplify-result'));
    $('table-results').hidden = false;
  }

  function check(text) {
    if (!current) return;
    let tree;
    try {
      tree = parse(text);
    } catch (err) {
      if (!(err instanceof ParseError)) throw err;
      replaceChildren($('simplify-result'), el('div', { class: 'result-box is-wrong' },
        el('p', {}, err.message),
        el('pre', { class: 'error-pointer', 'aria-hidden': 'true' }, text, '\n', ' '.repeat(err.column - 1), '^')));
      return;
    }
    const verdict = current.spec ? matchesTerms(tree, current.spec) : equivalent(current.tree, tree);
    if (verdict.unknownVariables) {
      replaceChildren($('simplify-result'), el('div', { class: 'result-box is-wrong' },
        el('p', {}, `The function only uses ${current.spec.vars.join(', ')}, but your answer uses ${verdict.unknownVariables.join(', ')}.`)));
      return;
    }
    const { equivalent: same, counterexample } = verdict;
    if (same) {
      const yours = countLiterals(tree);
      const best = current.result.literals;
      const plural = (n) => `${n} literal${n === 1 ? '' : 's'}`;
      let note;
      if (yours === best) note = `It uses ${plural(yours)}, the same as the minimal sum of products.`;
      else if (yours < best) note = `It uses ${plural(yours)}, fewer than the minimal sum of products (${best}), because it is not in SOP form.`;
      else note = `It uses ${plural(yours)}. It can be simplified further: the minimal sum of products uses ${best}: F = ${current.result.sop}`;
      replaceChildren($('simplify-result'), el('div', { class: 'result-box is-correct' },
        el('p', { class: 'verdict' }, 'Accepted: your form is equivalent to the original.'),
        el('p', {}, note)));
    } else {
      const { inputs, a, b } = counterexample;
      replaceChildren($('simplify-result'), el('div', { class: 'result-box is-wrong' },
        el('p', { class: 'verdict' }, 'Not equivalent, so not accepted.'),
        el('p', {}, 'When ',
          Object.entries(inputs).map(([k, v], i) => [i ? ', ' : '', `${k} = `, bit(v)]),
          ': the original gives ', bit(a), ' but yours gives ', bit(b), '.')));
    }
  }

  $('table-form').addEventListener('submit', (e) => {
    e.preventDefault();
    build($('table-input').value);
  });
  $('simplify-form').addEventListener('submit', (e) => {
    e.preventDefault();
    check($('simplify-input').value);
  });
  document.querySelectorAll('.example').forEach((b) =>
    b.addEventListener('click', () => {
      $('table-input').value = b.textContent;
      build(b.textContent);
    }));

  // A link like #table?f=Σm(0,2,5) opens this page with that function worked out.
  function fromAddress() {
    const { page, params } = hashParams();
    if (page !== 'table' || !params.f) return;
    $('table-input').value = params.f;
    build(params.f);
  }
  window.addEventListener('hashchange', fromAddress);
  fromAddress();
}

/** Count literal appearances (each variable occurrence) in a tree. */
function countLiterals(node) {
  if (node.type === 'var') return 1;
  if (node.type === 'const') return 0;
  return node.inputs.reduce((sum, c) => sum + countLiterals(c), 0);
}

function renderTable(table, label) {
  const head = el('tr', {},
    el('th', { scope: 'col', class: 'row-no' }, '#'),
    table.variables.map((v) => el('th', { scope: 'col' }, v)),
    el('th', { scope: 'col', class: 'out-col' }, label));
  const body = table.rows.map((r) =>
    el('tr', { class: r.output ? 'row-high' : null },
      el('td', { class: 'row-no' }, String(r.index)),
      table.variables.map((v) => el('td', {}, String(r.inputs[v]))),
      el('td', { class: 'out-col' }, r.output === 'X' ? el('span', { class: 'bit bit-x', title: "don't care" }, 'X') : bit(r.output))));
  return el('table', { class: 'truth-table' }, el('thead', {}, head), el('tbody', {}, body));
}

function renderKmap(result) {
  const vars = result.variables;
  if (vars.length < 2 || vars.length > 4) {
    return el('p', { class: 'subtle' },
      vars.length > 4
        ? 'The K-map is drawn for 2 to 4 variables. The Quine-McCluskey result below works for any number.'
        : 'A K-map needs at least 2 variables.');
  }
  const k = kmapLayout(vars);
  const ones = new Set(result.minterms);
  const dontCares = new Set(result.dontCares ?? []);
  const groupsOf = (m) => result.selected
    .map((p, i) => (covers(p, m) ? i : -1))
    .filter((i) => i >= 0);

  const corner = el('th', { class: 'kmap-corner', scope: 'col' },
    el('span', { class: 'corner-rows' }, k.rowVars.join('')),
    el('span', { class: 'corner-cols' }, k.colVars.join('')));
  const head = el('tr', {}, corner, k.colLabels.map((c) => el('th', { scope: 'col' }, c)));
  const rows = k.cells.map((cellRow, r) =>
    el('tr', {},
      el('th', { scope: 'row' }, k.rowLabels[r]),
      cellRow.map((m) => {
        const value = ones.has(m) ? 1 : dontCares.has(m) ? 'X' : 0;
        const groups = value ? groupsOf(m) : [];
        return el('td', { class: `kmap-cell kmap-${value === 'X' ? 'x' : value}`, title: value === 'X' ? `don't care ${m}` : `minterm ${m}` },
          el('span', { class: 'kmap-value' }, String(value)),
          el('span', { class: 'kmap-index' }, `m${m}`),
          groups.length
            ? el('span', { class: 'kmap-groups' }, groups.map((g) => el('i', { class: `g g${g % GROUP_COUNT}` })))
            : null);
      })));

  const legend = el('ul', { class: 'kmap-legend' },
    result.selected.map((p, i) =>
      el('li', {}, el('i', { class: `g g${i % GROUP_COUNT}` }), el('span', { class: 'mono' }, patternToTerm(p, vars)))));

  return el('div', { class: 'kmap' },
    el('h3', {}, 'Karnaugh map'),
    el('table', { class: 'kmap-table' }, el('thead', {}, head), el('tbody', {}, rows)),
    result.selected.length ? legend : null);
}

function renderQM(result) {
  const vars = result.variables;
  const mins = result.minterms;
  const termText = (p) => patternToTerm(p, vars);

  return el('div', { class: 'qm' },
    el('h3', {}, 'Quine-McCluskey'),
    el('p', {}, el('span', { class: 'subtle' }, 'Minterms '),
      el('span', { class: 'mono' }, mins.length ? `Σm(${mins.join(', ')})` : 'none (always 0)'),
      result.dontCares?.length ? el('span', { class: 'mono' }, ` + d(${result.dontCares.join(', ')})`) : null),
    result.primeImplicants.length
      ? el('div', {},
        el('p', { class: 'subtle' }, 'Prime implicants (essential ones are marked):'),
        el('ul', { class: 'pi-list' }, result.primeImplicants.map((p) =>
          el('li', { class: result.essential.includes(p) ? 'essential' : null },
            el('span', { class: 'mono pattern' }, p || '(none)'),
            el('span', { class: 'mono' }, termText(p)),
            result.essential.includes(p) ? el('span', { class: 'tag' }, 'essential') : null,
            !result.essential.includes(p) && result.selected.includes(p) ? el('span', { class: 'tag tag-chosen' }, 'chosen') : null))))
      : null,
    el('div', { class: 'minimal' },
      el('p', { class: 'subtle' }, 'Minimal sum of products'),
      el('p', { class: 'minimal-sop mono' }, `F = ${result.sop}`),
      el('p', { class: 'subtle' }, `${result.selected.length} term${result.selected.length === 1 ? '' : 's'}, ${result.selected.reduce((s, p) => s + literalCount(p), 0)} literals`)));
}
