# Logic Gate Quiz & Truth Table Practice Trainer

A static web app for practising digital logic: predicting gate outputs, tracing
signals through multi-gate circuits, building truth tables, and simplifying
Boolean expressions with Karnaugh maps and the Quine-McCluskey method. Every
answer gets immediate, step-by-step feedback, which makes it useful for viva
preparation and self-study.

B.Tech 2nd year Digital Electronics project, Geetanjali Institute of Technical
Studies (affiliated to RTU Kota).
Team: Akshat Vaishnav, Anushka Sharma, Raghav Shukla.
Guide: Rakesh Jain, Assistant Professor, ECE.

## Run it

You need [Node.js](https://nodejs.org) 18 or newer. There is nothing to install.

```sh
node serve.js
```

Then open <http://localhost:8000>.

> Opening `index.html` by double-clicking will **not** work. Browsers block
> JavaScript modules on `file://` pages, so the app must be served over http.
> Any static server works, for example `npx serve` or `python -m http.server`.

## Run the tests

```sh
npm test        # same as: node --test
```

Every logic function is pure and unit-tested. A feature counts as done only
when its tests pass. The GitHub Actions workflow runs the same tests on every
push and deploys to GitHub Pages only if they pass.

## Features and syllabus coverage

Syllabus: RTU Digital Electronics. The sidebar groups every topic by unit,
and the **Start here** page suggests an order to study them in.

### Phase 1

| Feature | What it does | Syllabus |
|---|---|---|
| Gate library | AND, OR, NOT, NAND, NOR, XOR, XNOR as pure functions, with symbols and truth tables on the **Gate reference** page | Unit 1: logic gates, universal gates |
| Gate quiz | Random circuits of 2–3 gates with random 0/1 inputs; about one in three practises a De Morgan form | Units 1–2: gates, Boolean algebra, De Morgan's laws |
| Scoring | Correct, incorrect, total, accuracy and streak; kept in the browser between visits | — |
| Wire trace | After a wrong answer, shows each gate's inputs and output in signal order, ending at the final output | Unit 1: multi-level gate circuits |
| Truth-table verifier | Type any expression (up to 8 variables) to get its truth table and minterms; mistakes are reported with the exact column | Unit 2: truth tables, canonical SOP, minterms |
| Minimization | Karnaugh map (2–4 variables) with the chosen groups, plus the Quine-McCluskey prime implicants, essential prime implicants and minimal SOP | Unit 2: K-map and Quine-McCluskey minimization |
| Simplification check | Accepts your simplified form only if it is logically equivalent; otherwise shows an input where the two differ | Unit 2: Boolean simplification |
| Circuit builder | Drag gates, switches and lamps onto a board and wire them up. Wires light up when they carry a 1, and the Boolean expression and truth table of the circuit update live. 21 tasks are checked automatically (see below) | Units 1–2: universal gates, realising expressions as circuits; Unit 4: building combinational circuits |

### Phase 2

| Feature | What it does | Syllabus |
|---|---|---|
| Combinational quiz | 22 circuits in six groups (listed below). After checking: the equations, worked steps for your inputs, and the truth table with your row highlighted | Unit 4: combinational circuits |
| Flip-flop trace | Predict Q after each of 6 clock pulses for SR, JK, D and T flip-flops. After checking: what each edge did (set, reset, toggle, no change) and a timing diagram | Unit 5: flip-flops, characteristic tables |
| Counter quiz | Predict the next 3 states of binary up/down and mod-n counters (mod-4 to mod-16), with a state diagram showing the path | Unit 5: synchronous counters, state diagrams |

### RTU PYQ (previous year questions)

A separate section of the app (its own block in the sidebar and on the start page) with three pages: **Overview** (most-asked topics, the questions that keep coming back, and the list of papers), **Papers by year**, and **Questions by topic**.


| Feature | What it does |
|---|---|
| Paper index | Ten RTU B.Tech III-semester Digital Electronics papers (January 2012 to 2025-26), 213 questions. Each question is summarised in our own words, tagged with one of seven topics, and linked to the original scanned paper |
| Answers | Every question has a worked answer under a **Show answer** button: steps, truth and excitation tables, K-map groups, and the final result highlighted. **Show all answers** opens a whole paper at once. Every minimised function, MUX setting, counter design and conversion in the answers is checked by `tests/answers.test.js` |
| Repeated questions | A question asked in several papers shares one answer, so the app knows it is the same question. Each question shows **Asked N×**; the topic page lists each question once with every paper it came from, most asked first (or newest first), and the overview lists the ten most repeated |
| Search | Search every question in every paper by a word, e.g. *adder* or *race-around* |
| Practise links | Questions that the app can help with link straight to the right page, already set up: a K-map question opens the truth-table page with its Σm(…) + d(…) function, a code-converter question opens that circuit, and a flip-flop question opens that flip-flop |
| By topic | Bars show how many questions each topic has had and in how many papers. Choosing a topic lists its questions from every year, repeats grouped |
| Marks | Each part shows its marks (e.g. Part B, 4 marks each), so you know how long an answer should be |
| Minterm notation | The truth-table page accepts exam notation: `F(A,B,C,D) = Σm(0, 2, 5) + d(1, 3)` or `ΠM(4, 6)`. Don't cares show as X in the truth table and K-map, are used to make bigger groups, and are ignored when your own answer is checked |

The scanned papers are hosted at
[ersahilkagyan.com](https://www.ersahilkagyan.com/Pages/CS-IT/3DE.html); the
app links to them rather than copying them.

### About us

The **About us** page (last link in the sidebar, and in the footer) describes
the project and shows the college, the team and our guide, with LinkedIn
links. The college logo, the guide's photo and the team photos are in
`assets/`. A team member's card shows initials until a photo is added: swap
the `<span class="avatar">` for an `<img class="avatar">`. A LinkedIn button
appears once its address is filled in: set the `href` of `#linkedin-akshat`,
`#linkedin-anushka` or `#linkedin-raghav` in `index.html` and remove its
`hidden` attribute.

### Unit 4 circuits

| Group | Circuits in the quiz | Builder tasks |
|---|---|---|
| Adders and subtractors | Half and full adder, half and full subtractor, 4-bit parallel (ripple-carry) adder, BCD adder | Half adder, full adder, half subtractor, full subtractor |
| Comparators | 1-bit and 2-bit magnitude comparators | 1-bit comparator |
| Decoders and encoders | 2-to-4 and 3-to-8 decoders, 4-to-2 and 8-to-3 encoders, 4-to-2 priority encoder | 2-to-4 decoder |
| Multiplexers and demultiplexers | 2-to-1 and 4-to-1 multiplexers, 1-to-4 demultiplexer | 2-to-1 multiplexer, 1-to-4 demultiplexer |
| Code converters | Binary to Gray, Gray to binary, BCD to Excess-3, BCD to 7-segment | 3-bit binary to Gray, 3-bit Gray to binary |
| Parity | Even parity generator and checker | Even parity generator and checker |

The builder also has universal-gate tasks for Units 1–2: NOT, AND, OR and XOR
from NAND gates only; NOT, OR and AND from NOR gates only; De Morgan's law;
and majority vote.

### Using the circuit builder

- **Set up the board** places the switches and lamps a task needs, with the
  right labels.
- **Wires:** drag from an output dot (right side of a part) to an input dot
  (left side), or tap one dot and then tap the other part. Dropping a wire
  anywhere on a gate connects it to that gate's free input.
- **Move a wire:** drag its end off an input dot. Drop it on empty board to
  remove it.
- **Switches:** tap to flip between 0 and 1.
- **Undo and redo:** the buttons, or Ctrl+Z and Ctrl+Y. **Delete** removes
  the selected part or wire.
- **Pan and zoom:** drag the empty board to pan. Zoom with the + / − / Fit
  buttons, a two-finger pinch, or Ctrl + scroll.

The whole app works on phones as well as desktops: the menu folds into a
**Topics** button, and wide tables scroll sideways.

## Writing expressions

| Operation | Type any of | Example |
|---|---|---|
| OR | `+` `\|` | `A + B` |
| AND | `·` `*` `&` `.` or letters side by side | `A·B`, `AB` |
| NOT | `'` after, or `!` `~` before | `A'`, `!A`, `(A + B)'` |
| XOR | `^` `⊕` | `A ^ B` |
| Grouping | `( )` | `(A + B)·C` |
| Constants | `0` `1` | `A + 0` |

Variables are single letters (A–Z, either case). Operator precedence, highest
first: **NOT, AND, XOR, OR**. So `A + BC'` means `A + (B·(C'))`.

## How it works

All the logic is built on one idea: an expression is a **tree of gates**.

```
"(A·B)' + C"   →   parse   →        OR
                                   /  \
                               NAND    C
                               /  \
                              A    B
```

- **Evaluate:** work out each gate's inputs first, then apply the gate, the
  same way a signal moves through a real circuit (`js/parser.js`).
- **Wire trace:** record every gate's output during evaluation. The last
  step is always the final output.
- **Truth table:** evaluate the tree for every input combination
  (`js/minimize.js`).
- **Equivalence:** two expressions are equivalent when their truth tables
  match on every row. The simplification check uses this.
- **Quine-McCluskey:**
  1. Group the minterms by their number of 1s.
  2. Repeatedly combine terms that differ in one bit. Terms that never
     combine are the prime implicants.
  3. Pick the essential prime implicants.
  4. Cover the remaining minterms with the fewest extra terms.
- **Circuit builder:** each lamp's expression is found by following the wires
  back to the switches, building the same kind of tree. Tasks are checked
  by comparing truth tables. On screen, every press lands on one transparent
  layer, and the app works out the nearest pin, part or wire from the
  geometry. That way a touch is never lost when the board redraws, and wires
  snap to the nearest suitable pin.
- **Flip-flops:** each type is its characteristic equation, for example
  JK: Q⁺ = J·Q' + K'·Q. One call is one clock edge.
- **Counters:** next state = present state ± 1, wrapping at n. The tests
  check this against a gate-level model built from T flip-flops (bit i
  toggles when all lower bits are 1 for up, or all 0 for down).
- **Quiz:** questions are built directly as gate trees, so every expression
  is valid. The generator rejects trees with a gate whose output never
  changes (like `A·A'`) and double negations.

## Project structure

```
index.html             page layout: sidebar and one section per topic
css/style.css          styles
js/gates.js            the seven gates (pure functions)
js/parser.js           text → gate tree; evaluate; wire trace; tree → text
js/minimize.js         truth tables, equivalence, Quine-McCluskey, K-map layout
js/quiz.js             random gate-quiz questions and scoring
js/circuit.js          circuit builder logic: wiring rules, simulation, expressions, tasks
js/combinational.js    adders, subtractors, comparators, decoders, encoders, MUX/DEMUX, code converters, parity
js/flipflops.js        SR/JK/D/T flip-flops, counters (also built from T flip-flops)
js/minterms.js         Σm / ΠM notation with don't cares: parsing, truth table, minimization, answer checking
js/papers.js           RTU PYQ data: question summaries, topics, practice links, topic statistics
js/answers.js          RTU PYQ answers, which questions share an answer, and the answer markup reader
js/app.js              starts every section, shows one page at a time
js/ui/                 page code only (no logic): one file per section
assets/                college logo, guide and team photos for the About us page
tests/                 unit tests for every logic module (node --test)
serve.js               small local web server (Node built-ins only)
```

No frameworks, libraries, CDNs or network calls: plain HTML, CSS and
JavaScript.

## Deploying to GitHub Pages

1. Push this folder to a GitHub repository on the `main` branch.
2. In the repository, open **Settings → Pages** and set **Source** to
   **GitHub Actions**.
3. Each push to `main` runs the tests. If they pass, the site is published
   at `https://<username>.github.io/<repository>/`.
