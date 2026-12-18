/**
 * papers.js — an index of previous RTU Digital Electronics exam papers.
 *
 * Each question is summarised in our own words (numbers and functions are
 * kept so it can be solved), tagged with a topic, and, where this app can
 * help, linked to the page to practise it. The full original papers are
 * linked, not copied: they are hosted at ersahilkagyan.com.
 *
 * Source: https://www.ersahilkagyan.com/Pages/CS-IT/3DE.html
 */

export const SOURCE_PAGE = 'https://www.ersahilkagyan.com/Pages/CS-IT/3DE.html';
const PDF = 'https://www.ersahilkagyan.com/QPapers/CS/3rdsem/';

/** Topics, in the order the syllabus teaches them. */
export const TOPICS = {
  numbers: 'Number systems and codes',
  boolean: 'Boolean algebra and gates',
  families: 'Logic families (TTL, CMOS, ECL)',
  minimise: 'K-map and Quine-McCluskey',
  combinational: 'Combinational circuits',
  flipflops: 'Flip-flops',
  counters: 'Counters and registers',
};

/* Links to the practice pages. */
const fn = (f) => ({ page: 'table', params: { f } }); // a function or expression on the truth-table / K-map page
const circuit = (c) => ({ page: 'combinational', params: { c } });
const task = (t) => ({ page: 'builder', params: { task: t } });
const ff = (type) => ({ page: 'flipflops', params: { ff: type } });
const COUNTERS = { page: 'counters', params: {} };
const QUIZ = { page: 'quiz', params: {} };
const GATES = { page: 'gates', params: {} };
const TABLE = { page: 'table', params: {} };
const BUILDER = { page: 'builder', params: { task: 'free' } };

/** One question: where it is in the paper, its topic, a summary, and practice links. */
const q = (part, no, topic, text, ...practise) => ({ part, no, topic, text, practise });

export const PAPERS = [
  {
    id: '2025-26',
    session: '2025-26 (Main & Back)',
    year: 2026,
    paperCode: '3E1203',
    subject: '3CS3-04 Digital Electronics',
    marks: 70,
    pattern: 'Part A: all 10 (2 marks each) · Part B: 5 of 7 (4 each) · Part C: 3 of 5 (10 each)',
    pdf: `${PDF}3rd%20sem%20DE%202026.pdf`,
    questions: [
      q('A', '1', 'numbers', 'Convert the binary fraction (10110.11)₂ to decimal.'),
      q('A', '2', 'numbers', 'Find the 1’s complement of 11010100.'),
      q('A', '3', 'boolean', 'State De Morgan’s theorem for two variables.', QUIZ),
      q('A', '4', 'boolean', 'What is a minterm?', TABLE),
      q('A', '5', 'minimise', 'Why are don’t-care conditions used in a K-map?', TABLE),
      q('A', '6', 'families', 'Give two characteristics of TTL gates.'),
      q('A', '7', 'combinational', 'What does an encoder do?', circuit('encoder-4-2')),
      q('A', '8', 'flipflops', 'Latch versus flip-flop.'),
      q('A', '9', 'counters', 'How many flip-flops does a MOD-12 counter need?', COUNTERS),
      q('A', '10', 'counters', 'What is a shift register?'),
      q('B', '1', 'counters', 'Types of registers, with examples and diagrams.'),
      q('B', '2', 'boolean', "Simplify F = A'B'C' + A'BC' + AB'C' + ABC' using Boolean algebra.", fn("A'B'C' + A'BC' + AB'C' + ABC'")),
      q('B', '3', 'families', 'Circuit of a 2-input TTL NAND gate and how it works.'),
      q('B', '4', 'combinational', 'Design a half adder from basic gates, with its truth table.', task('half-adder')),
      q('B', '5', 'flipflops', 'How a D flip-flop works, with its characteristic table.', ff('D')),
      q('B', '6', 'boolean', 'Convert F(A,B,C) = Σm(0, 1, 3, 7) to POS form.', fn('F(A,B,C) = Σm(0, 1, 3, 7)')),
      q('B', '7', 'families', 'Explain fan-out in logic families.'),
      q('C', '1', 'combinational', 'How a 4-to-1 MUX works (logic diagram); implement F(A,B,C) = Σm(1, 2, 5, 7) with a 4-to-1 MUX.', circuit('mux-4-1'), fn('F(A,B,C) = Σm(1, 2, 5, 7)')),
      q('C', '2', 'counters', 'Counters: state diagram, state table and final circuit.', COUNTERS),
      q('C', '3', 'minimise', 'The Quine-McCluskey method, and why it beats K-maps for many variables.', TABLE),
      q('C', '4', 'minimise', 'Minimise F(A,B,C,D) = Σm(0, 2, 5, 7, 8, 10, 13, 15) with a K-map and draw it with NAND gates only.', fn('F(A,B,C,D) = Σm(0, 2, 5, 7, 8, 10, 13, 15)')),
      q('C', '5', 'families', 'Compare RTL, DTL and CMOS: power dissipation, propagation delay, noise margin.'),
    ],
  },
  {
    id: '2025-jan',
    session: 'January 2025 (Main/Back)',
    year: 2025,
    paperCode: '3E1203',
    subject: '3AID3-04 Digital Electronics',
    marks: 70,
    pattern: 'Part A: all 10 (2 marks each) · Part B: 5 of 7 (4 each) · Part C: 3 of 5 (10 each)',
    pdf: `${PDF}3rd%20sem%20DE%202025.pdf`,
    questions: [
      q('A', '1', 'boolean', 'State and prove De Morgan’s theorem.', QUIZ),
      q('A', '2', 'numbers', 'Convert (BC)₁₆ and (1000011)₂ to decimal.'),
      q('A', '3', 'numbers', 'Work out 54321 − 41245 using the 9’s complement.'),
      q('A', '4', 'numbers', 'Convert (1111)₁₀ to binary, then to Gray code.', circuit('binary-gray')),
      q('A', '5', 'numbers', 'Explain binary codes.'),
      q('A', '6', 'counters', 'Name the types of counter.'),
      q('A', '7', 'flipflops', 'What is a flip-flop?'),
      q('A', '8', 'combinational', 'The Gray-to-binary converter.', circuit('gray-binary')),
      q('A', '9', 'flipflops', 'The S-R flip-flop, briefly.', ff('SR')),
      q('A', '10', 'families', 'Compare the logic families.'),
      q('B', '1', 'combinational', 'Encoders and decoders; the BCD-to-7-segment decoder.', circuit('bcd-7seg')),
      q('B', '2', 'boolean', 'What a digital system is, and its characteristics.'),
      q('B', '3', 'combinational', 'The half adder; build a full adder from two half adders.', task('full-adder')),
      q('B', '4', 'flipflops', 'The master-slave flip-flop and the race-around problem.', ff('JK')),
      q('B', '5', 'combinational', 'Implement F(A,B,C,D) = Σm(0, 1, 2, 5, 7, 8, 9, 14, 15) with an 8:1 multiplexer.', fn('F(A,B,C,D) = Σm(0, 1, 2, 5, 7, 8, 9, 14, 15)')),
      q('B', '6', 'families', 'Noise margin, propagation delay, fan-in and fan-out.'),
      q('B', '7', 'counters', 'The 4-bit universal shift register.'),
      q('C', '1', 'minimise', 'The Quine-McCluskey (tabulation) method with an example.', TABLE),
      q('C', '2', 'minimise', 'Simplify F(A,B,C,D) = Σm(0, 2, 3, 8, 10, 11, 12, 14) with a K-map; implement with NAND gates.', fn('F(A,B,C,D) = Σm(0, 2, 3, 8, 10, 11, 12, 14)')),
      q('C', '3', 'counters', 'Design a mod-10 asynchronous counter with J-K flip-flops.', COUNTERS),
      q('C', '4', 'flipflops', 'J-K, D and T flip-flops: truth tables and logic diagrams.', ff('JK'), ff('D'), ff('T')),
      q('C', '5', 'families', 'Short notes: TTL, ECL and CMOS logic families.'),
    ],
  },
  {
    id: '2024-jan',
    session: 'January/February 2024 (Main/Back)',
    year: 2024,
    paperCode: '3E1203',
    subject: '3AID3-04 Digital Electronics',
    marks: 70,
    pattern: 'Part A: all 10 (2 marks each) · Part B: 5 of 7 (4 each) · Part C: 3 of 5 (10 each)',
    pdf: `${PDF}3rd%20sem%20DE%202024.pdf`,
    questions: [
      q('A', '1', 'flipflops', 'List the types of flip-flop.'),
      q('A', '2', 'numbers', 'What are reflected (reflective) codes?', circuit('binary-gray')),
      q('A', '3', 'boolean', 'State De Morgan’s theorem.', QUIZ),
      q('A', '4', 'numbers', 'Convert the binary number 10101101 to Gray code.', circuit('binary-gray')),
      q('A', '5', 'flipflops', 'The race-around condition in a JK flip-flop.', ff('JK')),
      q('A', '6', 'flipflops', 'Excitation table of the SR flip-flop.', ff('SR')),
      q('A', '7', 'minimise', 'Explain don’t-care conditions.', TABLE),
      q('A', '8', 'families', 'Classification of digital logic families.'),
      q('A', '9', 'numbers', 'Convert the Excess-3 number 0100 1000.0111 1001 to decimal.', circuit('bcd-excess3')),
      q('A', '10', 'numbers', 'Find the base x for which (23)ₓ + (12)ₓ = (101)ₓ.'),
      q('B', '1', 'combinational', 'What a multiplexer is; build a 4:1 MUX from 2:1 MUXes.', circuit('mux-2-1'), circuit('mux-4-1')),
      q('B', '2', 'boolean', 'Write f = A + BC in canonical POS form.', fn('A + BC')),
      q('B', '3', 'combinational', 'Design a full adder from half adders.', task('full-adder')),
      q('B', '4', 'families', 'Two-input CMOS NAND and CMOS NOR gates.'),
      q('B', '5', 'boolean', "Show that AB + A'C + BC = AB + A'C, and that AB + A'C = (A + C)(A' + B).", fn("AB + A'C + BC")),
      q('B', '6', 'numbers', 'With X = 1010100 and Y = 1000011, find X − Y and Y − X using the 2’s complement.'),
      q('B', '7', 'combinational', 'What decoders are; implement f(A,B,C) = Σm(2, 4, 5, 7) with a 3-to-8 decoder.', circuit('decoder-3-8'), fn('F(A,B,C) = Σm(2, 4, 5, 7)')),
      q('C', '1', 'minimise', 'Simplify F(A,B,C,D) = Σm(1, 2, 3, 7, 8, 9, 10, 11, 14, 15) by Quine-McCluskey and check with a K-map.', fn('F(A,B,C,D) = Σm(1, 2, 3, 7, 8, 9, 10, 11, 14, 15)')),
      q('C', '2', 'counters', 'Design a 3-bit synchronous counter with JK flip-flops.', COUNTERS),
      q('C', '3', 'families', 'Noise margin, propagation delay, fan-in, fan-out and power dissipation.'),
      q('C', '4', 'combinational', 'Design a 4-bit binary-to-Gray code converter with logic gates.', circuit('binary-gray'), task('binary-gray')),
      q('C', '5', 'counters', 'How a 4-bit serial-in parallel-out shift register works, with waveforms.'),
    ],
  },
  {
    id: '2023-feb',
    session: 'February 2023 (Main/Back)',
    year: 2023,
    paperCode: '3E1203',
    subject: '3AID3-04 Digital Electronics',
    marks: 70,
    pattern: 'Part A: all 10 (2 marks each) · Part B: 5 questions (4 each) · Part C: 3 of 5 (10 each)',
    pdf: `${PDF}btech-cs-it-3-sem-digital-electronics-3e1203-feb-2023.pdf`,
    questions: [
      q('A', '1', 'flipflops', 'Latch versus flip-flop.'),
      q('A', '2', 'numbers', 'Explain the Excess-3 code.', circuit('bcd-excess3')),
      q('A', '3', 'numbers', 'Convert (250.5)₁₀ to binary and (101110.01)₂ to octal.'),
      q('A', '4', 'flipflops', 'What is a master-slave flip-flop?', ff('JK')),
      q('A', '5', 'flipflops', 'How the SR flip-flop operates.', ff('SR')),
      q('A', '6', 'boolean', "Simplify Y = (A + B)'·(A' + B')'.", fn("(A + B)'(A' + B')'")),
      q('A', '7', 'boolean', 'Compare combinational and sequential circuits.'),
      q('A', '8', 'boolean', 'Which gates are universal, and why that is useful.', task('and-from-nand')),
      q('A', '9', 'combinational', 'Expressions for the difference and borrow of a full subtractor.', circuit('full-subtractor')),
      q('A', '10', 'boolean', 'Explain De Morgan’s law.', QUIZ),
      q('B', '1', 'combinational', 'BCD-to-7-segment decoder (common cathode) using a 4:16 decoder.', circuit('bcd-7seg')),
      q('B', '2', 'boolean', 'What a digital system is, and its characteristics.'),
      q('B', '3', 'combinational', 'The half adder; build a full adder from two half adders.', task('full-adder')),
      q('B', '4', 'counters', 'Shift registers; how a 4-bit universal shift register works.'),
      q('B', '5', 'combinational', 'Implement F(A,B,C,D) = Σm(0, 1, 2, 5, 7, 8, 9, 14, 15) with an 8:1 multiplexer.', fn('F(A,B,C,D) = Σm(0, 1, 2, 5, 7, 8, 9, 14, 15)')),
      q('B', '6', 'families', 'Noise margin, propagation delay, fan-in and fan-out.'),
      q('B', '7', 'combinational', 'Design an octal-to-binary encoder.', circuit('encoder-8-3')),
      q('C', '1', 'counters', 'Design a synchronous BCD up-down counter.', COUNTERS),
      q('C', '2', 'combinational', 'Short notes: encoder, decoder and multiplexer.', circuit('encoder-4-2'), circuit('decoder-2-4'), circuit('mux-4-1')),
      q('C', '3', 'minimise', 'Simplify F(A,B,C,D) = Σm(0, 2, 3, 8, 10, 11, 12, 14) with a K-map; implement with NAND gates.', fn('F(A,B,C,D) = Σm(0, 2, 3, 8, 10, 11, 12, 14)')),
      q('C', '4', 'families', 'TTL, ECL and CMOS logic.'),
      q('C', '5', 'flipflops', 'J-K, D and T flip-flops: truth tables and logic diagrams.', ff('JK'), ff('D'), ff('T')),
    ],
  },
  {
    id: '2022-may',
    session: 'April/May 2022 (Main)',
    year: 2022,
    paperCode: '3E1203',
    subject: '3AID3-04 Digital Electronics',
    marks: 70,
    pattern: 'Part A: all 10 (2 marks each) · Part B: all 5 (4 each) · Part C: 3 of 5 (10 each)',
    pdf: `${PDF}DE_2022.pdf`,
    questions: [
      q('A', '1', 'boolean', 'Prove (A + B)(A + C) = A + BC with the laws of Boolean algebra.', fn('(A + B)(A + C)')),
      q('A', '2', 'boolean', 'Symbols and truth tables of the XOR and NAND gates.', GATES),
      q('A', '3', 'boolean', 'State and prove De Morgan’s laws.', QUIZ),
      q('A', '4', 'families', 'Why totem-pole outputs must not be connected together.'),
      q('A', '5', 'families', 'Advantages and disadvantages of TTL.'),
      q('A', '6', 'combinational', 'What combinational logic is, and the design procedure.'),
      q('A', '7', 'flipflops', 'Edge-triggered flip-flops; excitation table of the RS flip-flop.', ff('SR')),
      q('A', '8', 'flipflops', 'Define the race-around condition.', ff('JK')),
      q('A', '9', 'flipflops', 'Define a sequential circuit.'),
      q('A', '10', 'counters', 'Compare synchronous and asynchronous counters.', COUNTERS),
      q('B', '1', 'boolean', 'Show that NAND and NOR are commutative but not associative.', GATES),
      q('B', '2', 'boolean', 'Write F(A,B,C) = Σm(1, 4, 5, 6, 7) in standard POS form.', fn('F(A,B,C) = Σm(1, 4, 5, 6, 7)')),
      q('B', '3', 'families', 'Advantages of CMOS; the CMOS inverter circuit.'),
      q('B', '4', 'combinational', 'Implement S = Σm(1, 2, 4, 7) and C = Σm(3, 5, 6, 7) (a full adder) with a 3-to-8 decoder.', circuit('full-adder'), circuit('decoder-3-8')),
      q('B', '5', 'counters', 'Design a mod-12 synchronous up counter.', COUNTERS),
      q('C', '1', 'boolean', 'Realise all gates using only NAND gates and only NOR gates; prove two Boolean identities (the complement marks are unclear in the scan).', task('and-from-nand'), task('or-from-nor')),
      q('C', '2', 'minimise', 'Minimise Y(A,B,C,D) = Σm(0, 1, 2, 3, 5, 7, 8, 9, 11, 14) with a K-map and draw the circuit.', fn('F(A,B,C,D) = Σm(0, 1, 2, 3, 5, 7, 8, 9, 11, 14)')),
      q('C', '3', 'families', 'Wired-AND connection of TTL gates: advantages, disadvantages and circuit.'),
      q('C', '4', 'combinational', 'Implement F(A,B,C,D) = Σm(0, 1, 3, 4, 8, 9, 15) with an 8-to-1 multiplexer.', fn('F(A,B,C,D) = Σm(0, 1, 3, 4, 8, 9, 15)')),
      q('C', '5', 'counters', 'A 4-bit SISO shift register with D flip-flops, with waveforms.'),
    ],
  },
  {
    id: '2019-dec',
    session: 'December 2019 (Main/Back)',
    year: 2019,
    paperCode: '3E1137',
    subject: '3CS3-04 Digital Electronics',
    marks: 120,
    pattern: 'Part A: all 10 (2 marks each) · Part B: 5 of 7 (8 each) · Part C: 4 of 5 (15 each)',
    pdf: `${PDF}DE_2019.pdf`,
    questions: [
      q('A', '1(i)', 'flipflops', 'Multiple choice: how set-up time and hold time relate to the clock edge.'),
      q('A', '1(ii)', 'counters', 'Multiple choice: worst-case settling time of a 4-bit ripple counter with 25 ns flip-flops.', COUNTERS),
      q('A', '2(i)', 'counters', 'Multiple choice: highest clock frequency for a mod-16 ripple counter with 50 ns flip-flops.', COUNTERS),
      q('A', '2(ii)', 'flipflops', 'Multiple choice: which J, K inputs always set Q at the clock edge.', ff('JK')),
      q('A', '3', 'families', 'Multiple choice: what the totem-pole stage of standard TTL is.'),
      q('A', '4', 'boolean', 'Find the output F of a gate circuit given as a figure.', QUIZ),
      q('A', '5', 'boolean', 'Complete the truth table of a circuit with NOT, NOR and XOR gates (figure).', BUILDER),
      q('A', '6', 'boolean', "Multiple choice: fewest 2-input NAND gates for F = (X' + Y')(Z + W).", BUILDER),
      q('A', '7', 'families', 'Multiple choice: the key property of CMOS logic.'),
      q('A', '8', 'families', 'Which TTL gate type is used for wired-AND?'),
      q('A', '9', 'combinational', 'Multiple choice: which block works as a parallel-to-serial converter.', circuit('mux-4-1')),
      q('A', '10', 'numbers', 'Use the 2’s complement to work out 11011 − 11001 and 11001 − 11011.'),
      q('B', '1', 'boolean', "Show A XNOR B = AB + A'B' = (AB' + A'B)'; write a 4-input XNOR in canonical SOP and POS and draw both.", GATES, fn("(A ^ B ^ C ^ D)'")),
      q('B', '2', 'flipflops', 'Race-around in a JK flip-flop and a common way to remove it.', ff('JK')),
      q('B', '3', 'boolean', 'Universal gates and why they are called that; find the output Y of an AND-OR circuit (figure).', task('and-from-nand')),
      q('B', '4', 'counters', 'Design a 4-bit mode-controlled bidirectional shift register with SR flip-flops.'),
      q('B', '5', 'families', 'CMOS logic; fan-in, fan-out, noise margin and gate delays.'),
      q('B', '6(a)', 'numbers', 'Write (−17)₁₀ in sign-magnitude and 1’s complement form.'),
      q('B', '6(b)', 'minimise', "Find the don't-care conditions that make F = z(w' + y) a simplification of (w' + y)(x' + z)(w' + z).", fn("(W' + Y)(X' + Z)(W' + Z)")),
      q('B', '7', 'counters', 'Design a 3-bit synchronous up counter with T flip-flops.', COUNTERS),
      q('C', '1(a)', 'counters', 'A divide-by-8 frequency divider using JK flip-flops.', COUNTERS),
      q('C', '1(b)', 'boolean', "Reduce X = A(B' + C')(A + D) and realise it with NOR gates only.", fn("A(B' + C')(A + D)")),
      q('C', '1(c)', 'flipflops', 'Convert a T flip-flop into a JK flip-flop.', ff('T')),
      q('C', '2(a)', 'combinational', 'The full adder; design it with a 3-to-8 decoder and two OR gates.', circuit('full-adder'), circuit('decoder-3-8')),
      q('C', '2(b)', 'combinational', 'Design a 4-bit binary-to-Gray code converter with logic gates.', circuit('binary-gray'), task('binary-gray')),
      q('C', '3', 'families', 'TTL voltage profile, high and low noise margins (typical values); a TTL gate driving CMOS at the same supply voltage.'),
      q('C', '4(a,b)', 'boolean', 'Show positive-logic NAND equals negative-logic NOR, and that NAND is not associative.', GATES),
      q('C', '4(c)', 'minimise', 'Reduce F(A,B,C,D) = Σm(0, 1, 3, 4, 5, 7, 10, 13, 14, 15) by Quine-McCluskey.', fn('F(A,B,C,D) = Σm(0, 1, 3, 4, 5, 7, 10, 13, 14, 15)')),
      q('C', '5', 'counters', 'The decade counter; a 4-bit asynchronous up-down counter; a JK counter for the sequence 000, 111, 101, 110, 001, 010.', COUNTERS),
    ],
  },
  {
    id: '2018-dec',
    session: 'December 2018 (Main)',
    year: 2018,
    paperCode: '3E1137',
    subject: '3CS3-04 Digital Electronics',
    marks: 120,
    pattern: 'Part A: all 10 (2 marks each) · Part B: 5 of 7 (8 each) · Part C: 4 of 5 (15 each)',
    pdf: `${PDF}DE_2018.pdf`,
    questions: [
      q('A', '1', 'numbers', 'Convert (D2.9)₁₆ to octal.'),
      q('A', '2', 'numbers', 'Add (5.2)₆ + (4.5)₆ in base 6.'),
      q('A', '3', 'boolean', "Write Y = A + BC' + AB' + AB'C in canonical form.", fn("A + BC' + AB' + AB'C")),
      q('A', '4', 'boolean', "Fewest NAND gates needed for Y = AB'C.", BUILDER),
      q('A', '5', 'numbers', 'Find the base x for which (23)ₓ + (12)ₓ = (101)ₓ.'),
      q('A', '6', 'numbers', 'Explain the reflected code.', circuit('binary-gray')),
      q('A', '7', 'flipflops', 'Make a latch from a 2:1 MUX.', circuit('mux-2-1')),
      q('A', '8', 'boolean', 'Combinational versus sequential circuits.'),
      q('A', '9', 'flipflops', 'Excitation table of the RS flip-flop.', ff('SR')),
      q('A', '10', 'counters', 'How many JK flip-flops does a modulus-50 counter need?', COUNTERS),
      q('B', '1', 'numbers', 'P = 11101101 and Q = 11100110 are in signed 2’s complement; find P − Q.'),
      q('B', '2', 'boolean', "Simplify F = AB' + ABD + ABD' + A'C'D' + A'BC' and implement it with NOR gates.", fn("AB' + ABD + ABD' + A'C'D' + A'BC'")),
      q('B', '3', 'combinational', 'Implement F(A,B,C,D) = Σm(1, 3, 4, 11, 12, 13, 14, 15) with a single 8:1 MUX.', fn('F(A,B,C,D) = Σm(1, 3, 4, 11, 12, 13, 14, 15)')),
      q('B', '4', 'minimise', 'Prime, essential and redundant implicants, with an example.', TABLE),
      q('B', '5', 'families', 'Merits and demerits of the logic families.'),
      q('B', '6', 'flipflops', 'Convert a JK flip-flop into an RS flip-flop, explaining the steps.'),
      q('B', '7', 'boolean', 'Staircase light controlled by two switches: realise it with the fewest NOR gates.', fn('A ^ B')),
      q('C', '1', 'counters', 'JK synchronous counter for the sequence 000, 001, 110, 011, 010, 111, 101, 100.', COUNTERS),
      q('C', '2', 'minimise', 'Simplify F = Σ(0, 6, 9, 10, 13) + d(1, 3, 8) by tabulation and check with a K-map.', fn('F(A,B,C,D) = Σm(0, 6, 9, 10, 13) + d(1, 3, 8)')),
      q('C', '3', 'families', 'TTL NAND gate with totem-pole output: circuit and operation.'),
      q('C', '4', 'counters', 'Next states of the six unused states of a BCD ripple counter (is it self-starting?); a divide-by-8 counter.', COUNTERS),
      q('C', '5', 'numbers', 'Short notes on two of: universal gate, ASCII code, weighted code, high-threshold logic.'),
    ],
  },
  {
    id: '2016-dec',
    session: 'December 2016 (Main/Back)',
    year: 2016,
    paperCode: '3E1653',
    subject: '3AI4 Digital Electronics',
    marks: 80,
    pattern: 'Five questions, one from each unit (each unit offers a choice of two)',
    pdf: `${PDF}DE_2016.pdf`,
    questions: [
      q('Unit I', '1(a)', 'numbers', 'Write 34567 in BCD and in Excess-3 code.', circuit('bcd-excess3')),
      q('Unit I', '1(b)', 'boolean', 'An XOR-only network that passes x or its complement depending on C.', GATES),
      q('Unit I (or)', '1(a)', 'numbers', 'Sequential, self-complementing, cyclic and Excess-3 codes, one example each.'),
      q('Unit I (or)', '1(b)', 'boolean', "Prove a'b' + ab + a'b = a' + b and ab' + b'c' + a'c' = ab' + a'c' with the postulates and theorems.", fn("A'B' + AB + A'B")),
      q('Unit II', '2', 'families', 'CMOS NAND and NOR gates; the CMOS inverter.'),
      q('Unit II (or)', '2', 'families', 'TTL NAND gate with totem-pole output; a 3-input ECL OR/NOR gate.'),
      q('Unit III', '3(a)', 'minimise', 'Simplify F = Σ(1, 2, 3, 7, 8, 9, 10, 11, 14, 15) by the tabulation method.', fn('F(A,B,C,D) = Σm(1, 2, 3, 7, 8, 9, 10, 11, 14, 15)')),
      q('Unit III', '3(b)', 'boolean', 'Staircase light controlled by two switches: design the circuit.', fn('A ^ B')),
      q('Unit III (or)', '3(a)', 'minimise', 'Compare the K-map and Quine-McCluskey techniques.', TABLE),
      q('Unit III (or)', '3(b)', 'boolean', "Simplify F(A,B,C,D) = ACD + A'B + D'.", fn("ACD + A'B + D'")),
      q('Unit IV', '4(a)', 'combinational', 'Implement f(A,B,C) = Σm(0, 1, 4, 7) with a 4:1 multiplexer, using A and C as select lines.', fn('F(A,B,C) = Σm(0, 1, 4, 7)')),
      q('Unit IV', '4(b)', 'combinational', 'Uses of multiplexers and demultiplexers; how a multiplexer is built.', circuit('mux-4-1'), circuit('demux-1-4')),
      q('Unit IV (or)', '4(a)', 'combinational', 'Gate-level 1-to-4 decoder, then a 1-to-16 decoder built from it.', circuit('decoder-2-4')),
      q('Unit IV (or)', '4(b)', 'combinational', "Implement F(A,B,C,D) = BC + ABD' + A'C'D with one 8:1 MUX and no other gates.", fn("BC + ABD' + A'C'D")),
      q('Unit V', '5(a)', 'flipflops', 'Clocked S-R flip-flop: logic diagram, characteristic equation, excitation table.', ff('SR')),
      q('Unit V', '5(b)', 'counters', 'Short notes: asynchronous vs synchronous counters; sequential vs non-sequential counters.', COUNTERS),
      q('Unit V (or)', '5(a)', 'counters', 'A 4-bit serial adder built from shift registers and gates.'),
      q('Unit V (or)', '5(b)', 'counters', 'Next states of the six unused states of a BCD ripple counter; is it self-starting?', COUNTERS),
    ],
  },
  {
    id: '2013-jan',
    session: 'January 2013 (Main & Back)',
    year: 2013,
    paperCode: '3E2075',
    subject: '3IT5 & 3CS5 Digital Electronics',
    marks: 80,
    pattern: 'Five questions, one from each unit (each unit offers a choice of two)',
    pdf: `${PDF}DE_2013.pdf`,
    questions: [
      q('Unit I', '1(a)', 'boolean', 'Prove three XOR identities (complementing both inputs, and B ⊕ (B ⊕ A·C) = A·C).', GATES),
      q('Unit I', '1(b)', 'numbers', 'Base conversions: (102.25)₁₀ → binary, (101.001)₂ → decimal, (736)₈ → binary, (2F9A)₁₆ → octal, (247.36)₈ → hex.'),
      q('Unit I (or)', '1(a)', 'numbers', 'Codes: (327.89)₁₀ to BCD, (4096)₁₀ to Excess-3, BCD 0100 0111 to Gray code.', circuit('bcd-excess3'), circuit('binary-gray')),
      q('Unit I (or)', '1(b,c)', 'numbers', 'Hamming distance and alphanumeric codes; (54)₁₆ − (2A)₁₆ and (123)₈ + (001)₈ + (203)₈.'),
      q('Unit II', '2', 'families', '3-input TTL NAND circuit and its fan-out; 2-input CMOS NOR, and CMOS compared with other families.'),
      q('Unit II (or)', '2', 'families', 'Propagation delay, wired logic, Schottky clamping and RTL; saturated versus non-saturated logic and their speed.'),
      q('Unit III', '3(a)', 'minimise', 'K-maps for f = Σm(1, 2, 3, 5, 7, 8, 9, 11, 14) and f = ΠM(4, 6, 10, 12, 13, 15).',
        fn('F(A,B,C,D) = Σm(1, 2, 3, 5, 7, 8, 9, 11, 14)'), fn('F(A,B,C,D) = ΠM(4, 6, 10, 12, 13, 15)')),
      q('Unit III', '3(b)', 'minimise', "Simplify Y = (A + B' + C)(A' + B' + C')(B' + C' + D) and a second SOP expression with K-maps; build with NAND gates.", fn("(A + B' + C)(A' + B' + C')(B' + C' + D)")),
      q('Unit III (or)', '3(a)', 'minimise', "With don't cares: Y = Σm(1, 3, 7, 15) + d(0, 2, 5) and Y = ΠM(4, 5, 6, 7, 8, 12) + d(0, 1, 2, 9, 11, 14).",
        fn('F(A,B,C,D) = Σm(1, 3, 7, 15) + d(0, 2, 5)'), fn('F(A,B,C,D) = ΠM(4, 5, 6, 7, 8, 12) + d(0, 1, 2, 9, 11, 14)')),
      q('Unit III (or)', '3(b)', 'minimise', 'The Quine-McCluskey technique with an example.', TABLE),
      q('Unit IV', '4(a)', 'combinational', 'Design a Gray-to-binary code converter.', circuit('gray-binary'), task('gray-binary')),
      q('Unit IV', '4(b)', 'combinational', 'Implement Y = Σm(1, 2, 3, 5, 6) and Y = ΠM(0, 1, 2, 5, 7) with multiplexers.', fn('F(A,B,C) = Σm(1, 2, 3, 5, 6)'), fn('F(A,B,C) = ΠM(0, 1, 2, 5, 7)')),
      q('Unit IV (or)', '4(a)', 'combinational', 'Design a BCD to Excess-3 converter.', circuit('bcd-excess3')),
      q('Unit IV (or)', '4(b)', 'combinational', 'Σm(0, 1, 2, 3, 11, 12, 14, 15) with a 16:1 MUX; ΠM(0, 1, 3, 7, 9, 10, 11, 13, 14, 15) with a 4-to-16 decoder.',
        fn('F(A,B,C,D) = Σm(0, 1, 2, 3, 11, 12, 14, 15)'), fn('F(A,B,C,D) = ΠM(0, 1, 3, 7, 9, 10, 11, 13, 14, 15)')),
      q('Unit V', '5(a)', 'flipflops', 'Convert a JK flip-flop to SR, and a D flip-flop to JK.'),
      q('Unit V', '5(b)', 'counters', 'Asynchronous modulo-10 counter: circuit and waveforms.', COUNTERS),
      q('Unit V (or)', '5(a)', 'flipflops', 'State diagrams of a JK flip-flop and a 4-bit binary counter.', ff('JK'), COUNTERS),
      q('Unit V (or)', '5(b)', 'counters', 'Design a sequence detector for 1010: state diagram, state table, assignment and circuit.'),
    ],
  },
  {
    id: '2012-jan',
    session: 'January 2012 (Main/Back)',
    year: 2012,
    paperCode: '3E2075',
    subject: 'Digital Electronics (common for Computer Engg. and IT)',
    marks: 80,
    pattern: 'Five questions, one from each unit (each unit offers a choice of two)',
    pdf: `${PDF}DE_2012.pdf`,
    questions: [
      q('Unit I', '1(a)', 'numbers', 'What the base of a number system is, and its role in positional notation.'),
      q('Unit I', '1(b)', 'numbers', '(11011101)₂ to decimal and octal; (632.25)₈ to decimal and hex; (2AC5.2B)₁₆ to decimal and octal.'),
      q('Unit I (or)', '1(a)', 'boolean', 'Complement three expressions by inspection, then simplify them.', TABLE),
      q('Unit I (or)', '1(b)', 'boolean', 'Universal gates; redraw a given AND/NAND/XNOR circuit (figure) with universal gates only.', task('and-from-nand')),
      q('Unit II', '2', 'families', 'Noise immunity and fan-out; the TTL tri-state gate; logic family parameters and the ECL noise margin.'),
      q('Unit II (or)', '2', 'families', 'CMOS inverter and CMOS-to-TTL interfacing; MOS as a switch; TTL versus MOS gates.'),
      q('Unit III', '3(a)', 'minimise', 'Minimum SOP of F = Σm(0, 1, 2, 5, 7, 9, 13, 15) + d(8, 11) with a K-map, then the gate circuit.', fn('F(A,B,C,D) = Σm(0, 1, 2, 5, 7, 9, 13, 15) + d(8, 11)')),
      q('Unit III', '3(b)', 'boolean', 'Implement Y = AC + BC + D in NOR-NOR logic.', fn('AC + BC + D')),
      q('Unit III (or)', '3(a)', 'minimise', "How to use don't cares systematically; multilevel logic circuits.", TABLE),
      q('Unit III (or)', '3(b)', 'boolean', 'Advantages of the tabulation method; the two-switch staircase light: truth table, equation, AND-OR circuit.', fn('A ^ B')),
      q('Unit IV', '4(a)', 'combinational', 'A decoder used as a ROM; a 5-to-32 decoder from one 2-to-4 and four 3-to-8 decoders.', circuit('decoder-3-8')),
      q('Unit IV', '4(b)', 'combinational', 'Code converters; design a 5421-code to BCD converter.'),
      q('Unit IV (or)', '4(a)', 'combinational', 'Binary serial and parallel adders, with diagrams.', circuit('ripple-adder-4')),
      q('Unit IV (or)', '4(b)', 'combinational', 'Diode switching matrix; a 4-bit × 4-bit binary multiplier from AND gates and adders.'),
      q('Unit V', '5(a)', 'flipflops', 'How to convert one flip-flop into another; JK into T.', ff('T')),
      q('Unit V', '5(b)', 'flipflops', 'The master-slave flip-flop and how it removes the race-around condition.', ff('JK')),
      q('Unit V (or)', '5(a)', 'counters', 'Serial-in parallel-out shift register: logic diagram and waveforms.'),
      q('Unit V (or)', '5(b)', 'counters', 'Modulus counters; a modulo-4 up/down counter: state diagram and JK design.', COUNTERS),
    ],
  },
];

/**
 * How often each topic is asked: for every topic, the number of papers it
 * appears in and the total number of questions. Sorted most-asked first
 * (by questions, then by papers).
 */
export function topicStats(papers = PAPERS) {
  return Object.entries(TOPICS)
    .map(([id, name]) => {
      const inPapers = papers.filter((p) => p.questions.some((x) => x.topic === id));
      const count = papers.reduce((n, p) => n + p.questions.filter((x) => x.topic === id).length, 0);
      return { id, name, papers: inPapers.length, questions: count };
    })
    .sort((a, b) => b.questions - a.questions || b.papers - a.papers);
}

/** Every question on one topic, newest paper first: [{ paper, question }]. */
export function questionsOnTopic(topic, papers = PAPERS) {
  return [...papers]
    .sort((a, b) => b.year - a.year)
    .flatMap((paper) => paper.questions.filter((x) => x.topic === topic).map((question) => ({ paper, question })));
}

/**
 * Marks for one question of a part, read from the paper's pattern
 * ("Part B: 5 of 7 (4 each)" → 4). Null for the older unit-wise papers.
 */
export function partMarks(paper, part) {
  const m = paper.pattern.match(new RegExp(`Part ${part}:[^(]*\\((\\d+)`));
  return m ? Number(m[1]) : null;
}

/** A paper's session without the bracket, e.g. "January 2025". */
export const shortSession = (paper) => paper.session.replace(/\s*\(.*\)\s*$/, '');

/** What a practice link says, e.g. "Solve on the K-map page". */
export function practiseLabel(link) {
  switch (link.page) {
    case 'table': return link.params.f ? 'Solve it: truth table + K-map' : 'Truth tables and K-maps';
    case 'combinational': return 'Practise the circuit';
    case 'builder': return link.params.task && link.params.task !== 'free' ? 'Build it' : 'Circuit builder';
    case 'flipflops': return `Practise the ${link.params.ff} flip-flop`;
    case 'counters': return 'Practise counters';
    case 'quiz': return 'Gate quiz';
    case 'gates': return 'Gate reference';
    default: return 'Practise';
  }
}
