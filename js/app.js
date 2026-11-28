/**
 * app.js — starts every section and shows one page at a time.
 * The page is chosen by the address, e.g. index.html#builder.
 */

import { initQuiz } from './ui/quiz-ui.js';
import { initTruthTable } from './ui/table-ui.js';
import { initGateReference } from './ui/gates-ui.js';
import { initBuilder } from './ui/builder-ui.js';
import { initCombinational } from './ui/comb-ui.js';
import { initFlipFlops } from './ui/ff-ui.js';
import { initCounters } from './ui/counter-ui.js';
import { initPyq } from './ui/pyq-ui.js';

const pages = [...document.querySelectorAll('.page')];

// Pages that were renamed, so old links keep working.
const OLD_NAMES = { papers: 'pyq-papers' };
const links = [...document.querySelectorAll('.site-nav a')];
const menuButton = document.getElementById('menu-toggle');

/** Show the page named in the address and mark its link as current. */
function showPage(focusHeading) {
  const asked = location.hash.slice(1).split('?')[0] || 'home';
  const name = OLD_NAMES[asked] ?? asked;
  const page = document.getElementById(`page-${name}`) ?? document.getElementById('page-home');
  for (const p of pages) p.hidden = p !== page;
  for (const a of links) {
    if (`page-${a.dataset.page}` === page.id) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  }
  document.title = `${page.querySelector('h1').textContent} | Logic Gate Trainer`;
  setMenu(false);
  if (focusHeading) {
    window.scrollTo(0, 0);
    document.getElementById('main').focus({ preventScroll: true });
  }
}

/** Small screens: the topic list opens and closes with the Topics button. */
function setMenu(open) {
  menuButton.setAttribute('aria-expanded', String(open));
  document.body.classList.toggle('menu-open', open);
}
menuButton.addEventListener('click', () => setMenu(menuButton.getAttribute('aria-expanded') !== 'true'));

window.addEventListener('hashchange', () => showPage(true));

initGateReference();
initQuiz();
initTruthTable();
initBuilder();
initCombinational();
initFlipFlops();
initCounters();
initPyq();
showPage(false);
