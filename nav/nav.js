// The bar across the top of every named page, and (where the page gives data-src) the one page it names, loaded under the bar.
// Each address loads its own page and nothing else. Whatever follows the ? in the address is passed on to that page.
(() => {
  const PAGES = ['wireframe', 'loop', 'latestloop', 'full', 'catalog', 'film', 'homepage', 'landing'], here = document.body.dataset.page, src = document.body.dataset.src;
  const bar = document.createElement('nav'); bar.id = 'tnxnav';
  for (const p of PAGES) { const a = document.createElement('a'); a.href = '/' + p + '/'; a.textContent = p; if (p === here) a.className = 'on'; bar.appendChild(a); }
  document.body.prepend(bar);
  if (!src) return;
  const f = document.createElement('iframe'), q = location.search.slice(1); f.id = 'tnxpage'; f.allow = 'fullscreen; clipboard-write';
  f.src = src + (q ? (src.includes('?') ? '&' : '?') + q : ''); f.addEventListener('load', () => f.contentWindow.focus()); // keys go to the page, not the bar
  document.body.appendChild(f);
  // full: the approved loop with its home switched on for this visit, so it lands on the bird's-eye and the home happens there.
  // (The loop page itself plays the loop alone; its home is a switch it starts with off. Nothing is saved.)
  if (document.body.dataset.home) { const iv = setInterval(() => { try { const P = f.contentWindow.__paint && f.contentWindow.__paint.P; if (P) { P.home.on = true; clearInterval(iv); } } catch (e) { clearInterval(iv); } }, 100); }
})();
