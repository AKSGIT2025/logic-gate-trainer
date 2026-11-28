/**
 * parser.js — turns a Boolean expression (text) into a tree of gates,
 * and evaluates that tree.
 *
 * Pipeline:   "(A·B)' + C"  --tokenize-->  tokens  --parse-->  tree
 *
 * Tree nodes look like:
 *   { type: 'var',   name: 'A' }                       an input wire
 *   { type: 'const', value: 0 or 1 }                    a fixed 0 or 1
 *   { type: 'gate',  gate: 'AND', inputs: [node, ...] } a logic gate
 *
 * Accepted notation (case-insensitive variables A–Z):
 *   OR   :  +  |  ∨
 *   XOR  :  ^  ⊕
 *   AND  :  ·  *  &  .  ∧   or just write letters together: AB means A·B
 *   NOT  :  A'  (after)   or   !A  ~A  ¬A  (before)
 *   ( )  brackets,  0 and 1 constants
 *
 * Operator precedence, highest first:  NOT  >  AND  >  XOR  >  OR
 *
 * Syllabus: RTU Digital Electronics, Units 1–2 (Boolean algebra).
 */

import { GATES } from './gates.js';

/** An error with the column (1-based) where the problem was found. */
export class ParseError extends Error {
  constructor(message, column) {
    super(message);
    this.name = 'ParseError';
    this.column = column;
  }
}

// Which characters mean which token type.
const SYMBOLS = {
  '+': 'OR', '|': 'OR', '∨': 'OR',
  '^': 'XOR', '⊕': 'XOR',
  '·': 'AND', '*': 'AND', '&': 'AND', '.': 'AND', '∧': 'AND', '⋅': 'AND',
  '!': 'NOT_PRE', '~': 'NOT_PRE', '¬': 'NOT_PRE',
  "'": 'NOT_POST', '’': 'NOT_POST', '′': 'NOT_POST',
  '(': 'LPAREN', ')': 'RPAREN',
};

/**
 * Step 1: split the text into tokens.
 * Each token remembers its column so errors can point at it.
 */
export function tokenize(text) {
  const tokens = [];
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const column = i + 1;
    if (/\s/.test(ch)) continue; // spaces are ignored
    if (/[a-z]/i.test(ch)) {
      tokens.push({ type: 'VAR', value: ch.toUpperCase(), column });
    } else if (ch === '0' || ch === '1') {
      tokens.push({ type: 'CONST', value: Number(ch), column });
    } else if (SYMBOLS[ch]) {
      tokens.push({ type: SYMBOLS[ch], value: ch, column });
    } else {
      throw new ParseError(`Unexpected character '${ch}' at column ${column}`, column);
    }
  }
  tokens.push({ type: 'END', value: '', column: text.length + 1 });
  return tokens;
}

/**
 * Step 2: build the tree with a "recursive descent" parser.
 * There is one function per precedence level:
 *
 *   orExpr   := xorExpr ( '+' xorExpr )*
 *   xorExpr  := andExpr ( '^' andExpr )*
 *   andExpr  := unary ( ['·'] unary )*      (the '·' is optional)
 *   unary    := '!' unary  |  primary "'"*
 *   primary  := VAR | CONST | '(' orExpr ')'
 */
export function parse(text) {
  if (typeof text !== 'string' || text.trim() === '') {
    throw new ParseError('Type an expression, for example A·B + C\'', 1);
  }
  const tokens = tokenize(text);
  let pos = 0; // index of the token we are looking at

  const peek = () => tokens[pos];
  const next = () => tokens[pos++];

  // A token that can START an operand. Used to detect implicit AND ("AB").
  const startsOperand = (t) => ['VAR', 'CONST', 'LPAREN', 'NOT_PRE'].includes(t.type);

  function describe(t) {
    return t.type === 'END' ? 'the end of the expression' : `'${t.value}' at column ${t.column}`;
  }

  function orExpr() {
    let node = xorExpr();
    while (peek().type === 'OR') {
      next();
      node = gate('OR', node, xorExpr());
    }
    return node;
  }

  function xorExpr() {
    let node = andExpr();
    while (peek().type === 'XOR') {
      next();
      node = gate('XOR', node, andExpr());
    }
    return node;
  }

  function andExpr() {
    let node = unary();
    while (peek().type === 'AND' || startsOperand(peek())) {
      if (peek().type === 'AND') next(); // explicit '·', otherwise implicit AND
      node = gate('AND', node, unary());
    }
    return node;
  }

  function unary() {
    if (peek().type === 'NOT_PRE') {
      next();
      return negate(unary());
    }
    let node = primary();
    while (peek().type === 'NOT_POST') {
      next();
      node = negate(node);
    }
    return node;
  }

  function primary() {
    const t = next();
    if (t.type === 'VAR') return { type: 'var', name: t.value };
    if (t.type === 'CONST') return { type: 'const', value: t.value };
    if (t.type === 'LPAREN') {
      if (peek().type === 'RPAREN') {
        throw new ParseError(`Empty brackets at column ${t.column}`, t.column);
      }
      const inside = orExpr();
      const close = next();
      if (close.type !== 'RPAREN') {
        throw new ParseError(
          `Expected ')' to close the bracket opened at column ${t.column}, found ${describe(close)}`,
          close.column,
        );
      }
      return inside;
    }
    throw new ParseError(`Expected a variable, 0, 1 or '(' but found ${describe(t)}`, t.column);
  }

  const tree = orExpr();
  if (peek().type !== 'END') {
    const t = peek();
    const hint = t.type === 'RPAREN' ? ' (there is no matching opening bracket)' : '';
    throw new ParseError(`Unexpected ${describe(t)}${hint}`, t.column);
  }
  return tree;
}

/** Make a gate node. */
export function gate(name, ...inputs) {
  return { type: 'gate', gate: name, inputs };
}

/**
 * NOT applied to a node. NOT of an AND becomes a NAND gate and NOT of an
 * OR becomes a NOR gate, matching how the circuit would be drawn.
 */
export function negate(node) {
  if (node.type === 'gate' && node.gate === 'AND') return gate('NAND', ...node.inputs);
  if (node.type === 'gate' && node.gate === 'OR') return gate('NOR', ...node.inputs);
  return gate('NOT', node);
}

/** Variable names used in the tree, sorted A→Z. */
export function variables(node) {
  const names = new Set();
  (function walk(n) {
    if (n.type === 'var') names.add(n.name);
    if (n.type === 'gate') n.inputs.forEach(walk);
  })(node);
  return [...names].sort();
}

/** Number of gates in the tree. */
export function countGates(node) {
  if (node.type !== 'gate') return 0;
  return 1 + node.inputs.reduce((sum, child) => sum + countGates(child), 0);
}

/**
 * Evaluate the tree for given inputs, e.g. evaluate(tree, { A: 1, B: 0 }).
 * Works like a real circuit: compute the inputs of a gate first, then the gate.
 */
export function evaluate(node, inputs) {
  if (node.type === 'const') return node.value;
  if (node.type === 'var') {
    if (!(node.name in inputs)) throw new Error(`No value given for input ${node.name}`);
    return inputs[node.name];
  }
  const values = node.inputs.map((child) => evaluate(child, inputs));
  return GATES[node.gate](...values);
}

/**
 * Evaluate the tree AND record every gate's output, in the order the
 * signal travels from the inputs to the final output (the "wire trace").
 *
 * Returns { output, steps } where each step is:
 *   { step, gate, expression, inputs: [{ label, value }], output }
 * The last step is always the final gate, so its output is the answer.
 */
export function trace(node, inputs) {
  const steps = [];

  function visit(n) {
    if (n.type === 'const') return { label: String(n.value), value: n.value };
    if (n.type === 'var') return { label: n.name, value: evaluate(n, inputs) };
    const ins = n.inputs.map(visit);
    const output = GATES[n.gate](...ins.map((i) => i.value));
    const step = steps.length + 1;
    steps.push({ step, gate: n.gate, expression: toString(n), inputs: ins, output });
    return { label: `step ${step}`, value: output };
  }

  const result = visit(node);
  return { output: result.value, steps };
}

// Precedence used when printing, so we only add the brackets that are needed.
const PRINT_PRECEDENCE = { OR: 1, XOR: 2, AND: 3 };
const PRINT_SYMBOL = { OR: ' + ', XOR: ' ⊕ ', AND: '·' };

/** Turn a tree back into readable text, e.g. "(A·B)' + C". */
export function toString(node) {
  if (node.type === 'var') return node.name;
  if (node.type === 'const') return String(node.value);

  const { gate: g, inputs } = node;

  if (g === 'NOT') {
    const child = inputs[0];
    // A variable, constant or another negation can take ' directly: A', (A·B)''
    const simple = child.type !== 'gate' || ['NOT', 'NAND', 'NOR', 'XNOR'].includes(child.gate);
    return simple ? `${toString(child)}'` : `(${toString(child)})'`;
  }
  if (g === 'NAND') return `(${inputs.map((c) => wrap(c, 3)).join('·')})'`;
  if (g === 'NOR') return `(${inputs.map((c) => wrap(c, 1)).join(' + ')})'`;
  if (g === 'XNOR') return `(${inputs.map((c) => wrap(c, 2)).join(' ⊕ ')})'`;

  const p = PRINT_PRECEDENCE[g];
  return inputs.map((c) => wrap(c, p)).join(PRINT_SYMBOL[g]);
}

/** Add brackets around a child if it binds more loosely than its parent. */
function wrap(child, parentPrecedence) {
  const text = toString(child);
  if (child.type === 'gate' && PRINT_PRECEDENCE[child.gate] < parentPrecedence) {
    return `(${text})`;
  }
  return text;
}
