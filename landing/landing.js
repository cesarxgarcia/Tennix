// Landing: the loop plays live in the Cable card's screen, blown up to fill the window. From just after the ball's bounce the page
// pulls back: the picture is the screen in the Cable card, and the home comes into view around it.
// The screen's picture is drawn at the window's own size the whole way (the frame is laid out big and shown scaled down),
// so it is as sharp full window as the loop page, and sharper than it needs to be in the card.
(() => {
  const PULL = { at: 0.2, len: 2.0 };  // seconds after the bounce the pull-back starts, and how long it takes (as in the mock he approved)
  const WAIT = 20;                     // seconds the first picture may stand before the home shows without the loop
  const root = document.documentElement, world = document.getElementById('world'), screen = document.querySelector('.screen'), f = document.getElementById('court');
  let S = 1, from = { x: 0, y: 0 }, run = 0, K = null, landed = false;
  const again = document.createElement('button'); again.id = 'replay'; again.textContent = 'Replay'; again.onclick = () => { if (K) play(); }; document.body.appendChild(again);
  const hold = (v) => { try { f.contentWindow.__hold(v); } catch (e) {} };

  function measure() { // where the screen sits on the page, and how much bigger it must be to fill the window
    const was = world.style.transform; world.style.transform = 'none'; scrollTo(0, 0);
    const r = screen.getBoundingClientRect(); world.style.transform = was;
    S = Math.max(1, innerWidth / r.width, innerHeight / r.height);
    from = { x: innerWidth / 2 - S * (r.left + r.width / 2), y: innerHeight / 2 - S * (r.top + r.height / 2) };
    f.style.width = f.style.height = S * 100 + '%'; f.style.transform = 'scale(' + 1 / S + ')'; // the loop is drawn at the window's size, whatever size the screen is shown at
  }
  const ease = (x) => x * x * x * (x * (x * 6 - 15) + 10); // from rest to rest
  function place(p) { // p 0: the screen fills the window. 1: the page as it is. Each moment shrinks by the same share
    const s = Math.pow(S, 1 - p), q = S > 1 ? (s - 1) / (S - 1) : 0;
    world.style.transform = p >= 1 ? '' : `translate(${from.x * q}px,${from.y * q}px) scale(${s})`;
    screen.style.borderRadius = 6 * Math.min(1, p * 4) + 'px';
  }
  const phones = (on) => document.querySelectorAll('a.pj.v').forEach((c) => c.classList.toggle('in', on));
  function land() { run++; landed = true; place(1); phones(true); root.classList.remove('intro'); root.classList.add('set', 'ready'); rest(); }
  function rest() { // once the loop is on its last frame, stop drawing it: the picture stays
    const me = run; const iv = setInterval(() => { if (me !== run) return clearInterval(iv); if (!K || K.s >= K.L - 1e-3) { clearInterval(iv); hold(true); } }, 200);
  }

  function play() {
    const me = ++run; landed = false; hold(false); root.classList.remove('ready'); root.classList.add('intro', 'set'); screen.classList.remove('still'); phones(false); measure(); place(0);
    const t0 = K.bounceS + PULL.at; let el = 0, last = performance.now();
    K.again();
    const frame = (now) => {
      if (me !== run) return;
      const dt = Math.max(0, Math.min(0.05, (now - last) / 1000)); last = now;
      el = K.s < K.L - 1e-3 ? K.s : el + dt; // by the loop's own clock, so a slow window can't pull them apart; past its last frame, by the wall clock
      const p = Math.max(0, Math.min(1, (el - t0) / PULL.len));
      place(ease(p)); if (p > 0.45) phones(true);
      if (p >= 1) { land(); return; }
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
    setTimeout(() => { if (me === run) land(); }, (t0 + PULL.len + 4) * 1000); // always ends on the home
  }

  async function film() { // the film: fetched whole (the local server can't send it in pieces, which Safari asks for), then a clock like the loop's
    const r = await fetch('/film/film.mp4'); if (!r.ok) throw new Error('no film'); f.src = URL.createObjectURL(await r.blob());
    await new Promise((ok, no) => { f.oncanplaythrough = ok; f.onerror = no; setTimeout(ok, 4000); f.load(); });
    return { get s() { return f.ended ? f.duration : f.currentTime; }, get L() { return f.duration; }, bounceS: 2.7665, again() { f.currentTime = 0; f.play().catch(() => {}); } }; // the bounce: the loop's own clock, in seconds on screen
  }
  function loop() { // the loop page in the frame: up, its players in, its first frame drawn
    if (f.tagName === 'VIDEO') return film();
    return new Promise((ok, no) => {
      const t0 = performance.now(); let up = 0;
      const iv = setInterval(() => {
        let w = null, P = null; try { w = f.contentWindow; P = w.__paint; } catch (e) {}
        const now = performance.now();
        if (P && P.ready && P.clock) { up = up || now; const pl = P.player, op = P.opp;
          if ((pl && pl.ready !== false && op && op.ready !== false && P.mhState !== 'loading') || now - up > 8000) { clearInterval(iv); setTimeout(() => ok(P.clock), 120); return; } }
        if (now - t0 > WAIT * 1000) { clearInterval(iv); no(new Error('the loop did not come up')); }
      }, 50);
    });
  }
  (async () => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { screen.classList.add('still'); land(); return; }
    measure(); place(0); root.classList.add('set'); // the loop's first picture is on screen from the start, never an empty page
    K = await loop(); f.classList.add('on');
    play();
  })().catch(() => { screen.classList.add('still'); land(); }); // whatever goes wrong, the home shows
  addEventListener('resize', () => { measure(); if (!landed) { if (!K || K.s <= 0) place(0); } else { hold(false); setTimeout(() => { if (landed && K && K.s >= K.L - 1e-3) hold(true); }, 400); } });
  window.__landing = { play, land, get clock() { return K; }, get S() { return S; } };
})();
