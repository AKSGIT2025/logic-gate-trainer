/**
 * minterms.js — functions given as lists of minterms, the way exam papers
 * write them:
 *   F(A,B,C,D) = Σm(0, 2, 5, 7) + d(1, 3)     sum of minterms (+ don't cares)
 *   Y = ΠM(4, 6, 10)                          product of maxterms
 *   m(1, 3, 5)                                 short form
 * Without a variable list, the number of variables is the fewest that can
 * hold the largest term number (at least 2), named A, B, C, ...
 *
 * Syllabus: RTU Digital Electronics (minterms, maxterms, canonical forms,
 * don't-care conditions, K-map and Quine-McCluskey minimization).
 */

import { quineMcCluskey, patternsToSOP, literalCount } from './minimize.js';
import { evaluate, variables as treeVariables } from './parser.js';

export const MAX_TERM_VARIABLES = 6;

/** Read "1, 2, 3" into numbers. */
function numberList(text, what) {
  const items = text.split(',').map((s) => s.trim()).filter(Boolean);
  const nums = items.map((s) => {
    if (!/^\d+$/.test(s)) throw new Error(`"${s}" in the ${what} list is not a whole number.`);
    return Number(s);
  });
  return [...new Set(nums)].sort((a, b) => a - b);
}

/**
 * Is this text written in minterm/maxterm notation (rather than as an
 * expression like A'B + C)?
 */
export function looksLikeTermList(text) {
  return /(Σ|∑|Π|∏|\bsum\b|\bprod\b|^\s*(f\s*(\([^)]*\))?\s*=\s*)?[mM]\s*\()/i.test(text)
    && /\(\s*\d/.test(text);
}

/**
 * Parse minterm/maxterm notation.
 * Returns { vars, minterms, dontCares, form: 'SOP' | 'POS', text }.
 * Throws an Error with a readable message when the notation is wrong.
 */
export function parseTermList(text) {
  let rest = text.trim();
  let vars = null;

  // Optional "F(A,B,C) =" or "Y =" in front.
  const head = rest.match(/^([A-Za-z]\w*)\s*(\(([^)]*)\))?\s*=\s*/);
  if (head) {
    if (head[3] !== undefined) {
      vars = head[3].split(',').map((s) => s.trim()).filter(Boolean);
      if (!vars.length || vars.some((v) => !/^[A-Za-z]$/.test(v))) {
        throw new Error('List the variables as single letters, for example F(A,B,C,D) = Σm(…).');
      }
      vars = vars.map((v) => v.toUpperCase());
      if (new Set(vars).size !== vars.length) throw new Error('A variable is listed twice.');
    }
    rest = rest.slice(head[0].length);
  }

  // The main list: Σm(...) / m(...) for minterms, ΠM(...) / M(...) for maxterms.
  const main = rest.match(/^(Σ|∑|sum|Π|∏|prod)?\s*(m|M)?\s*\(([^)]*)\)/i);
  if (!main || (!main[1] && !main[2])) {
    throw new Error('Write the function as Σm(0, 1, 3) or ΠM(2, 4), optionally followed by + d(…) for don\'t cares.');
  }
  const symbol = main[1] ?? '';
  const isProduct = /^(Π|∏|prod)$/i.test(symbol) || (!symbol && main[2] === 'M');
  const listed = numberList(main[3], isProduct ? 'maxterm' : 'minterm');
  rest = rest.slice(main[0].length).trim();

  // Optional don't cares: "+ d(1, 3)" (also written as "·d(…)" after a product).
  let dontCares = [];
  if (rest) {
    const dc = rest.match(/^[+·.*,]?\s*d\s*\(([^)]*)\)\s*$/i);
    if (!dc) throw new Error(`Could not read "${rest}". Don't cares are written as + d(1, 3).`);
    dontCares = numberList(dc[1], "don't-care");
  }

  const largest = Math.max(0, ...listed, ...dontCares);
  const needed = Math.max(2, Math.ceil(Math.log2(largest + 1)));
  if (vars && 2 ** vars.length <= largest) {
    throw new Error(`Term ${largest} is too big for ${vars.length} variables (the largest is ${2 ** vars.length - 1}).`);
  }
  if (!vars) vars = 'ABCDEF'.slice(0, needed).split('');
  if (vars.length > MAX_TERM_VARIABLES) throw new Error(`At most ${MAX_TERM_VARIABLES} variables, please.`);

  const both = listed.filter((m) => dontCares.includes(m));
  if (both.length) throw new Error(`Term ${both[0]} is listed both as a ${isProduct ? 'maxterm' : 'minterm'} and as a don't care.`);

  const size = 2 ** vars.length;
  const minterms = isProduct
    ? Array.from({ length: size }, (_, i) => i).filter((i) => !listed.includes(i) && !dontCares.includes(i))
    : listed;
  return { vars, minterms, dontCares, form: isProduct ? 'POS' : 'SOP', text: text.trim() };
}

/** The value of the function in each row: 1, 0 or 'X' (don't care). */
export function termTable(spec) {
  const n = spec.vars.length;
  const rows = [];
  for (let i = 0; i < 2 ** n; i++) {
    const inputs = {};
    spec.vars.forEach((v, k) => { inputs[v] = (i >> (n - 1 - k)) & 1; });
    const output = spec.dontCares.includes(i) ? 'X' : spec.minterms.includes(i) ? 1 : 0;
    rows.push({ index: i, inputs, output });
  }
  return { variables: spec.vars, rows };
}

/**
 * Minimize a term list. Don't cares may be grouped with the 1s but never
 * have to be covered. Same shape as minimize() in minimize.js.
 */
export function minimizeTerms(spec) {
  const qm = quineMcCluskey(spec.minterms, spec.vars.length, spec.dontCares);
  const selected = [...qm.selected].sort((a, b) => b.localeCompare(a));
  return {
    variables: spec.vars,
    minterms: spec.minterms,
    dontCares: spec.dontCares,
    primeImplicants: qm.primeImplicants,
    essential: qm.essential,
    selected,
    sop: patternsToSOP(selected, spec.vars),
    literals: selected.reduce((sum, p) => sum + literalCount(p), 0),
  };
}

/**
 * Does an expression tree give the function? Rows that are don't cares
 * may be 0 or 1. Returns { equivalent, counterexample: { inputs, a, b } }
 * where a is the expression's value and b the required one.
 */
export function matchesTerms(tree, spec) {
  const extra = treeVariables(tree).filter((v) => !spec.vars.includes(v));
  if (extra.length) {
    return { equivalent: false, unknownVariables: extra, counterexample: null };
  }
  for (const row of termTable(spec).rows) {
    if (row.output === 'X') continue;
    const value = evaluate(tree, row.inputs);
    if (value !== row.output) return { equivalent: false, counterexample: { inputs: row.inputs, a: value, b: row.output } };
  }
  return { equivalent: true, counterexample: null };
}
