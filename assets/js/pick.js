// The site's own drop-down: a button that opens a short list in the same look as the rest.
// It behaves like the browser's: arrows, Home, End, typing a letter, Enter, Esc and Tab all work.
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const lists = {};
export function pick(id, value, options) {
  lists[id] = options;
  return `<button type="button" class="pick" id="${id}" value="${esc(value)}" role="combobox" aria-haspopup="listbox" aria-expanded="false" aria-controls="picks"><span>${esc(options.find(o => o[0] === value)?.[1] ?? '')}</span><svg><use href="#i-down"/></svg></button>`;
}

let btn = null, at = 0, typed = '', typedAt = 0, eatSpace = false;
const menu = document.createElement('ul');
menu.id = 'picks'; menu.className = 'picks'; menu.setAttribute('role', 'listbox'); menu.hidden = true; document.body.append(menu);

function mark(i, scroll = true) {
  at = Math.max(0, Math.min(menu.children.length - 1, i));
  [...menu.children].forEach((li, n) => li.classList.toggle('at', n === at));
  btn.setAttribute('aria-activedescendant', 'pick-' + at);
  if (scroll) menu.children[at].scrollIntoView({ block: 'nearest' });
}
function open(b) {
  close(); btn = b;
  const now = lists[b.id].findIndex(o => o[0] === b.value);
  menu.innerHTML = lists[b.id].map(([, text], i) => `<li role="option" id="pick-${i}" aria-selected="${i === now}"><span>${esc(text)}</span><svg><use href="#i-check"/></svg></li>`).join('');
  menu.setAttribute('aria-label', b.labels?.[0]?.firstChild?.textContent || '');
  menu.hidden = false; menu.style.maxHeight = ''; b.setAttribute('aria-expanded', true);
  const r = b.getBoundingClientRect(), below = innerHeight - r.bottom - 14, above = r.top - 14, up = menu.offsetHeight > below && above > below;
  menu.style.maxHeight = Math.max(120, up ? above : below) + 'px'; menu.style.minWidth = r.width + 'px';
  menu.style.left = Math.max(10, r.right - Math.max(menu.offsetWidth, r.width)) + 'px';
  menu.style.top = (up ? r.top - menu.offsetHeight - 6 : r.bottom + 6) + 'px'; menu.classList.toggle('up', up);
  mark(Math.max(0, now));
}
function close() { if (!btn) return; btn.setAttribute('aria-expanded', false); btn.removeAttribute('aria-activedescendant'); btn = null; menu.hidden = true; }
function choose(i) {
  const b = btn, [value, text] = lists[b.id][i], same = b.value === value; close(); if (same) return;
  b.value = value; b.firstElementChild.textContent = text; b.dispatchEvent(new Event('change', { bubbles: true }));
}

document.addEventListener('click', e => { const l = e.target.closest?.('label')?.control; if (l?.matches('.pick') && !l.contains(e.target)) { e.preventDefault(); l.focus(); return; } const b = e.target.closest?.('.pick'); if (b) btn === b ? close() : (b.focus({ preventScroll: true }), open(b)); });
document.addEventListener('pointerdown', e => { if (btn && !menu.contains(e.target) && !btn.contains(e.target)) close(); }, true);
menu.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); }); // the button keeps the focus, the panel stays open
menu.addEventListener('pointermove', e => { const li = e.target.closest('li'); if (li) mark([...menu.children].indexOf(li), false); });
menu.addEventListener('click', e => { const li = e.target.closest('li'); if (li) choose([...menu.children].indexOf(li)); });
document.addEventListener('focusout', e => { if (e.target === btn) close(); });
document.addEventListener('scroll', e => { if (btn && e.target !== menu) close(); }, true);
addEventListener('resize', close);
document.addEventListener('keyup', e => { if (e.key === ' ' && eatSpace) { e.preventDefault(); eatSpace = false; } });
document.addEventListener('keydown', e => {
  const b = e.target.closest?.('.pick'); if (!b || e.ctrlKey || e.metaKey || e.altKey) return;
  if (!btn) { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); open(b); } return; }
  e.stopPropagation(); // so letters pick a line here instead of working the timer
  if (e.key === 'Tab') return choose(at);
  const n = { ArrowDown: at + 1, ArrowUp: at - 1, Home: 0, End: 99, PageDown: 99, PageUp: 0 }[e.key];
  if (n !== undefined) { e.preventDefault(); return mark(n); }
  if (e.key === 'Escape') { e.preventDefault(); return close(); }
  if (e.key === 'Enter' || (e.key === ' ' && Date.now() - typedAt > 700)) { e.preventDefault(); eatSpace = e.key === ' '; return choose(at); }
  if (e.key.length === 1) {
    e.preventDefault(); typed = Date.now() - typedAt > 700 ? e.key : typed + e.key; typedAt = Date.now();
    const texts = lists[btn.id].map(o => o[1].toLowerCase()), from = typed.length === 1 ? at + 1 : at, hit = [...texts.keys()].map(i => (i + from) % texts.length).find(i => texts[i].startsWith(typed.toLowerCase()));
    if (hit !== undefined) mark(hit);
  }
});
