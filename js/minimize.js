/**
 * minimize.js — truth tables, equivalence checking and minimization
 * (Quine-McCluskey method + Karnaugh map layout).
 *
 * Syllabus: RTU Digital Electronics, Unit 2 (K-map and Quine-McCluskey
 * minimization, SOP form, minterms).
 */

import { evaluate, variables } from './parser.js';

/** Largest number of variables we allow (2^8 = 256 truth-table rows). */
export const MAX_VARIABLES = 8;

/**
 * Turn row number i into input values. The FIRST variable is the most
 * significant bit, as in textbooks: for A,B,C row 5 = 101 → A=1, B=0, C=1.
 */
export function rowInputs(i, vars) {
  const inputs = {};
  vars.forEach((name, k) => {
    inputs[name] = (i >> (vars.length - 1 - k)) & 1;
  });
  return inputs;
}

/**
 * Build the full truth table of an expression tree.
 * Returns { variables, rows: [{ index, inputs, output }] }.
 */
export function truthTable(tree, vars = variables(tree)) {
  if (vars.length > MAX_VARIABLES) {
    throw new Error(`Too many variables (${vars.length}). The limit is ${MAX_VARIABLES}.`);
  }
  const rows = [];
  for (let i = 0; i < 2 ** vars.length; i++) {
    const inputs = rowInputs(i, vars);
    rows.push({ index: i, inputs, output: evaluate(tree, inputs) });
  }
  return { variables: vars, rows };
}

/** Row numbers where the output is 1 (the minterms, Σm). */
export function minterms(tree, vars = variables(tree)) {
  return truthTable(tree, vars).rows.filter((r) => r.output === 1).map((r) => r.index);
}

/**
 * Two expressions are equivalent when they give the same output for EVERY
 * input combination. We test all rows over the variables used by either.
 * Returns { equivalent, counterexample } — counterexample is the first row
 * where they differ (or null).
 */
export function equivalent(treeA, treeB) {
  const vars = [...new Set([...variables(treeA), ...variables(treeB)])].sort();
  if (vars.length > MAX_VARIABLES) {
    throw new Error(`Too many variables (${vars.length}). The limit is ${MAX_VARIABLES}.`);
  }
  for (let i = 0; i < 2 ** vars.length; i++) {
    const inputs = rowInputs(i, vars);
    const a = evaluate(treeA, inputs);
    const b = evaluate(treeB, inputs);
    if (a !== b) return { equivalent: false, counterexample: { inputs, a, b } };
  }
  return { equivalent: true, counterexample: null };
}

/* ------------------------------------------------------------------ */
/* Quine-McCluskey                                                     */
/* ------------------------------------------------------------------ */

/**
 * An implicant is written as a pattern string, one character per variable:
 *   '1' = variable appears plain, '0' = appears complemented, '-' = absent.
 * Example with A,B,C:  '1-0'  means  A·C'
 */

/** Minterm number → pattern string, e.g. (5, 3 vars) → '101'. */
export function toPattern(m, numVars) {
  if (numVars === 0) return ''; // an expression with no variables, like "1"
  return m.toString(2).padStart(numVars, '0');
}

/** Does an implicant pattern cover minterm m? */
export function covers(pattern, m) {
  const bits = toPattern(m, pattern.length);
  for (let i = 0; i < pattern.length; i++) {
    if (pattern[i] !== '-' && pattern[i] !== bits[i]) return false;
  }
  return true;
}

/** Combine two patterns that differ in exactly one fixed bit, else null. */
export function combine(p, q) {
  let diff = -1;
  for (let i = 0; i < p.length; i++) {
    if (p[i] === q[i]) continue;
    if (p[i] === '-' || q[i] === '-' || diff !== -1) return null;
    diff = i;
  }
  if (diff === -1) return null;
  return p.slice(0, diff) + '-' + p.slice(diff + 1);
}

/** Count the 1s in a pattern (used to group terms in QM step 1). */
const onesIn = (pattern) => [...pattern].filter((c) => c === '1').length;

/** Count the literals (non '-' characters) in a pattern. */
export const literalCount = (pattern) => [...pattern].filter((c) => c !== '-').length;

/**
 * Quine-McCluskey minimization.
 *
 *   Step 1: Group minterms by how many 1s they have.
 *   Step 2: Combine terms in neighbouring groups that differ by one bit,
 *           replacing that bit with '-'. Repeat until nothing combines.
 *           Terms that never combined are the PRIME IMPLICANTS.
 *   Step 3: Prime implicant chart. A prime implicant that is the only one
 *           covering some minterm is ESSENTIAL and must be chosen.
 *   Step 4: Cover any minterms still left with the fewest extra prime
 *           implicants (exact search; greedy only for very large charts).
 *
 * @param {number[]} mins       minterms (output = 1)
 * @param {number}   numVars    number of variables
 * @param {number[]} dontCares  optional don't-care terms
 * @returns {{ primeImplicants: string[], essential: string[], selected: string[], rounds: string[][] }}
 */
export function quineMcCluskey(mins, numVars, dontCares = []) {
  const result = { primeImplicants: [], essential: [], selected: [], rounds: [] };
  if (mins.length === 0) return result; // function is always 0

  // Steps 1 and 2: keep combining until no new terms appear.
  let current = [...new Set([...mins, ...dontCares])].sort((a, b) => a - b).map((m) => toPattern(m, numVars));
  const primes = new Set();

  while (current.length > 0) {
    result.rounds.push(current);
    const used = new Set();
    const nextRound = new Set();
    for (let i = 0; i < current.length; i++) {
      for (let j = i + 1; j < current.length; j++) {
        // Only neighbouring groups (1s count differs by one) can combine.
        if (Math.abs(onesIn(current[i]) - onesIn(current[j])) !== 1) continue;
        const merged = combine(current[i], current[j]);
        if (merged) {
          nextRound.add(merged);
          used.add(current[i]);
          used.add(current[j]);
        }
      }
    }
    current.filter((p) => !used.has(p)).forEach((p) => primes.add(p));
    current = [...nextRound].sort();
  }
  result.primeImplicants = [...primes].sort();

  // Step 3: essential prime implicants.
  const uncovered = new Set(mins);
  for (const m of mins) {
    const coveringPIs = result.primeImplicants.filter((p) => covers(p, m));
    if (coveringPIs.length === 1 && !result.essential.includes(coveringPIs[0])) {
      result.essential.push(coveringPIs[0]);
    }
  }
  for (const p of result.essential) {
    for (const m of mins) if (covers(p, m)) uncovered.delete(m);
  }
  result.selected = [...result.essential];

  // Step 4: cover whatever is left, using as few prime implicants as possible.
  const exact = exactCover(result.primeImplicants.filter((p) => !result.selected.includes(p)), [...uncovered]);
  if (exact) {
    result.selected.push(...exact);
    return result;
  }
  // Very large chart: fall back to a greedy choice.
  while (uncovered.size > 0) {
    let best = null;
    let bestCount = 0;
    for (const p of result.primeImplicants) {
      if (result.selected.includes(p)) continue;
      const count = [...uncovered].filter((m) => covers(p, m)).length;
      const better = count > bestCount || (count === bestCount && count > 0 && literalCount(p) < literalCount(best));
      if (better) {
        best = p;
        bestCount = count;
      }
    }
    result.selected.push(best);
    for (const m of [...uncovered]) if (covers(best, m)) uncovered.delete(m);
  }

  return result;
}

/**
 * Find the smallest set of prime implicants that covers all `mins`.
 * Tries every combination of 1 term, then 2 terms, and so on; the first
 * size that works is the minimum. Among those, fewest literals wins.
 * (Same answer as Petrick's method, written as a simple search.)
 * Returns null when there are too many candidates to try them all.
 */
const EXACT_COVER_LIMIT = 16;

export function exactCover(candidates, mins) {
  if (mins.length === 0) return [];
  // Only terms that cover at least one remaining minterm are useful.
  const useful = candidates.filter((p) => mins.some((m) => covers(p, m)));
  if (useful.length > EXACT_COVER_LIMIT) return null;

  for (let size = 1; size <= useful.length; size++) {
    let best = null;
    let bestLiterals = Infinity;
    for (const combo of combinations(useful, size)) {
      const coversAll = mins.every((m) => combo.some((p) => covers(p, m)));
      const literals = combo.reduce((sum, p) => sum + literalCount(p), 0);
      if (coversAll && literals < bestLiterals) {
        best = combo;
        bestLiterals = literals;
      }
    }
    if (best) return best;
  }
  return null; // not reached: all useful terms together always cover
}

/** Every way to choose `size` items from `list` (keeps the list order). */
function* combinations(list, size, start = 0, chosen = []) {
  if (chosen.length === size) {
    yield [...chosen];
    return;
  }
  for (let i = start; i < list.length; i++) {
    chosen.push(list[i]);
    yield* combinations(list, size, i + 1, chosen);
    chosen.pop();
  }
}

/** Pattern → product term text, e.g. ('1-0', ['A','B','C']) → "A·C'". */
export function patternToTerm(pattern, vars) {
  const parts = [];
  for (let i = 0; i < pattern.length; i++) {
    if (pattern[i] === '1') parts.push(vars[i]);
    if (pattern[i] === '0') parts.push(`${vars[i]}'`);
  }
  return parts.length === 0 ? '1' : parts.join('·');
}

/** List of patterns → sum-of-products text. An empty list means 0. */
export function patternsToSOP(patterns, vars) {
  if (patterns.length === 0) return '0';
  return patterns.map((p) => patternToTerm(p, vars)).join(' + ');
}

/**
 * Minimize an expression tree into a sum of products.
 * Returns everything the UI needs to explain the result.
 */
export function minimize(tree) {
  const vars = variables(tree);
  const mins = minterms(tree, vars);
  const qm = quineMcCluskey(mins, vars.length);
  // Sort the chosen terms so the answer reads in a stable order.
  const selected = [...qm.selected].sort((a, b) => b.localeCompare(a));
  return {
    variables: vars,
    minterms: mins,
    primeImplicants: qm.primeImplicants,
    essential: qm.essential,
    selected,
    sop: patternsToSOP(selected, vars),
    literals: selected.reduce((sum, p) => sum + literalCount(p), 0),
  };
}

/* ------------------------------------------------------------------ */
/* Karnaugh map layout                                                 */
/* ------------------------------------------------------------------ */

/** Gray code: neighbours differ by one bit. 2 bits → 00, 01, 11, 10. */
export function grayCode(bits) {
  if (bits === 0) return [''];
  const smaller = grayCode(bits - 1);
  return [...smaller.map((c) => '0' + c), ...[...smaller].reverse().map((c) => '1' + c)];
}

/**
 * K-map grid for 2, 3 or 4 variables.
 * Rows use the first half of the variables, columns the rest, both in
 * Gray-code order so that neighbouring cells differ by one variable.
 * Returns { rowVars, colVars, rowLabels, colLabels, cells } where
 * cells[r][c] is the minterm number shown in that box.
 */
export function kmapLayout(vars) {
  const n = vars.length;
  if (n < 2 || n > 4) throw new Error('K-maps are shown for 2 to 4 variables');
  const rowBits = Math.floor(n / 2);
  const rowVars = vars.slice(0, rowBits);
  const colVars = vars.slice(rowBits);
  const rowLabels = grayCode(rowVars.length);
  const colLabels = grayCode(colVars.length);
  const cells = rowLabels.map((r) => colLabels.map((c) => parseInt(r + c, 2)));
  return { rowVars, colVars, rowLabels, colLabels, cells };
}
