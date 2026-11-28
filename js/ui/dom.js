/**
 * dom.js — small helpers for building page elements.
 * No logic lives here; this is only about showing things on screen.
 */

/**
 * Create an element. Example:
 *   el('button', { class: 'btn', onclick: go }, 'Go')
 * Text children are added as text (never as HTML), so user input is safe.
 */
export function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (value == null || value === false) continue;
    if (key === 'class') node.className = value;
    else if (key.startsWith('on')) node.addEventListener(key.slice(2), value);
    else node.setAttribute(key, value === true ? '' : value);
  }
  for (const child of children.flat(Infinity)) {
    if (child == null || child === false) continue;
    node.append(child instanceof Node ? child : String(child));
  }
  return node;
}

/** A 0/1 value drawn like a logic-probe LED: 1 is lit, 0 is dark. */
export function bit(value) {
  return el('span', { class: `bit bit-${value}` }, String(value));
}

/** Replace everything inside `parent` with `children`. */
export function replaceChildren(parent, ...children) {
  parent.replaceChildren(...children.flat(Infinity).filter((c) => c != null && c !== false));
}

/**
 * Show an expression with each variable coloured by its current value,
 * e.g. in "(A·B)' + C" with A=1 the letter A glows like a HIGH signal.
 */
export function expressionWithValues(text, inputs) {
  const frag = document.createDocumentFragment();
  for (const ch of text) {
    if (/[A-Z]/.test(ch) && ch in inputs) {
      frag.append(el('span', { class: `var var-${inputs[ch]}` }, ch));
    } else {
      frag.append(ch);
    }
  }
  return frag;
}

/**
 * A button the student clicks to set a bit (0 ↔ 1). Used to enter answers.
 * Read it with toggleValue(button); mark it with markToggle(button, isRight).
 */
export function bitToggle(name, value = 0, spokenName = name || 'bit') {
  const button = el('button', { type: 'button', class: 'bit-toggle', 'data-value': value },
    name ? el('span', { class: 'toggle-name' }, name) : null,
    bit(value));
  const describe = () => button.setAttribute('aria-label', `${spokenName} is ${button.dataset.value}. Click to change.`);
  describe();
  button.addEventListener('click', () => {
    const next = button.dataset.value === '1' ? 0 : 1;
    button.dataset.value = next;
    button.querySelector('.bit').replaceWith(bit(next));
    describe();
    button.dispatchEvent(new Event('bitchange', { bubbles: true }));
  });
  return button;
}

export const toggleValue = (button) => Number(button.dataset.value);

/** Lock a toggle after checking and colour it right or wrong. */
export function markToggle(button, isRight) {
  button.disabled = true;
  button.classList.add(isRight ? 'is-right' : 'is-wrong');
}

/** A small "x of y correct" counter for an exercise. */
export function miniScore(target) {
  let right = 0;
  let total = 0;
  const show = () => {
    target.textContent = total ? `${right} of ${total} correct this session` : '';
  };
  show();
  return {
    record(isRight) {
      total++;
      if (isRight) right++;
      show();
    },
  };
}

/** A row of choice buttons; calls onPick(value). Returns a function to select a value. */
export function picker(container, options, onPick) {
  const buttons = options.map((opt) =>
    el('button', { type: 'button', class: 'pick', 'aria-pressed': 'false', onclick: () => select(opt.value, true) }, opt.label));
  container.replaceChildren(...buttons);
  function select(value, fire = false) {
    options.forEach((opt, i) => buttons[i].setAttribute('aria-pressed', String(opt.value === value)));
    if (fire) onPick(value);
  }
  return select;
}

/**
 * The page and options in the address, e.g. "#table?f=m(1,2)" gives
 * { page: 'table', params: { f: 'm(1,2)' } }. Used for links between pages.
 */
export function hashParams(hash = location.hash) {
  const [page, query = ''] = hash.replace(/^#/, '').split('?');
  return { page: page || 'home', params: Object.fromEntries(new URLSearchParams(query)) };
}

/** Build such a link: pageLink('table', { f: 'm(1,2)' }) → "#table?f=m%281%2C2%29". */
export function pageLink(page, params = {}) {
  const query = new URLSearchParams(params).toString();
  return `#${page}${query ? `?${query}` : ''}`;
}
