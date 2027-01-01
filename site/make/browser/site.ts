// What every page does: light and dusk, the menu, and Copy.
const root = document.documentElement;
const isDusk = () => root.classList.contains('ski-dark');

const lookButtons = [...document.querySelectorAll<HTMLButtonElement>('[data-look]')];
const switchLook = () => {
  root.classList.toggle('ski-dark');
  try { localStorage.setItem('ski-site-look', isDusk() ? 'dusk' : 'light'); } catch { /* It still works for this page. */ }
  dispatchEvent(new Event('ski-look'));
};
lookButtons.forEach((button) => button.addEventListener('click', switchLook));
addEventListener('keydown', (e) => {
  if (e.key.toLowerCase() !== 'd' || e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
  if (e.target instanceof Element && e.target.closest('input:not([type=radio],[type=range]), textarea, select, [contenteditable]')) return;
  switchLook();
});

const menu = document.querySelector<HTMLButtonElement>('.open-menu');
const setMenu = (open: boolean) => { menu?.setAttribute('aria-expanded', String(open)); root.classList.toggle('menu-open', open); };
menu?.addEventListener('click', () => setMenu(menu.getAttribute('aria-expanded') !== 'true'));
addEventListener('keydown', (e) => { if (e.key === 'Escape' && root.classList.contains('menu-open')) { setMenu(false); menu?.focus(); } });

// On a phone the list of guides starts folded.
if (matchMedia('(max-width: 899px)').matches) document.querySelector('.beside details')?.removeAttribute('open');

document.addEventListener('click', async (e) => {
  const button = e.target instanceof Element ? e.target.closest<HTMLButtonElement>('[data-copy]') : null;
  if (!button) return;
  let done = false;
  try { await navigator.clipboard.writeText(button.dataset.copy!); done = true; } catch { /* Said below. */ }
  button.textContent = done ? 'Copied' : 'Press Ctrl+C';
  if (!done) { const text = button.parentElement?.querySelector('code'); if (text) getSelection()?.selectAllChildren(text); }
  setTimeout(() => (button.textContent = 'Copy'), 2000);
});

// "Which kind of app do you have?" hides what the other kind needs.
const which = document.querySelector('[data-which]');
const choose = () => { root.dataset.app = which?.querySelector<HTMLInputElement>('input:checked')?.value ?? 'both'; };
which?.addEventListener('change', choose);
if (which) choose();
// A link to a hidden part shows everything first.
const reveal = () => {
  const target = location.hash.length > 1 ? document.getElementById(decodeURIComponent(location.hash.slice(1))) : null;
  if (!target || !which || target.offsetParent) return;
  which.querySelector<HTMLInputElement>('input[value=both]')!.checked = true;
  choose();
  target.scrollIntoView();
};
addEventListener('hashchange', reveal);
reveal();

// The picture of the editor: a number lights up its place, and the words about it.
const spots = document.querySelector('[data-spots]');
spots?.addEventListener('click', (e) => {
  const button = e.target instanceof Element ? e.target.closest('button') : null;
  if (!button) return;
  const on = button.getAttribute('aria-pressed') !== 'true';
  spots.querySelectorAll('button').forEach((one) => {
    const lit = on && one === button;
    one.setAttribute('aria-pressed', String(lit));
    document.getElementById(one.getAttribute('aria-describedby')!)?.classList.toggle('lit', lit);
  });
});

// The box on "Look things up" and "When something goes wrong". It hides what doesn't have all the words in it.
const finder = document.querySelector<HTMLElement>('[data-finder]');
if (finder) {
  const box = finder.querySelector('input')!;
  const says = finder.querySelector('[role=status]')!;
  const plain = (text: string) => text.toLowerCase().replace(/[‘’]/g, "'").replace(/[“”"]/g, '');
  const rows = [...document.querySelectorAll<HTMLElement>('[data-row]')].map((row) => ({ row, text: plain(row.textContent ?? '') }));
  const parts = [...document.querySelectorAll<HTMLElement>('.part')];
  const find = () => {
    const words = plain(box.value).split(/\s+/).filter(Boolean);
    let found = 0;
    for (const { row, text } of rows) { const yes = words.every((word) => text.includes(word)); row.hidden = !yes; if (yes) found++; }
    root.classList.toggle('finding', words.length > 0);
    for (const part of parts) part.hidden = words.length > 0 && !part.querySelector('[data-row]:not([hidden])');
    for (const table of document.querySelectorAll<HTMLElement>('.sideways')) table.hidden = words.length > 0 && !table.querySelector('[data-row]:not([hidden])');
    says.textContent = !words.length ? '' : found ? `${found} found` : 'Nothing found. Try another word, or fewer.';
  };
  box.addEventListener('input', find);
  // A link to something that is hidden shows everything first.
  addEventListener('hashchange', () => { const to = document.getElementById(decodeURIComponent(location.hash.slice(1))); if (to && box.value && !to.offsetParent) { box.value = ''; find(); to.scrollIntoView(); } });
}
