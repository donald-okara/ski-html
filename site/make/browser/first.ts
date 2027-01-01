// Before anything is drawn: light or dusk, as the reader chose, or as their device asks.
let chosen: string | null = null;
try { chosen = localStorage.getItem('ski-site-look'); } catch { /* Switched off. The device still says. */ }
const dusk = chosen ? chosen === 'dusk' : matchMedia('(prefers-color-scheme: dark)').matches;
document.documentElement.classList.toggle('ski-dark', dusk);
document.documentElement.classList.add('js');
