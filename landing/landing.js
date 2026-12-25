// Landing: the loop plays live in the Cable card's screen, blown up to fill the window. From just after the ball's bounce the page
// pulls back: the picture is the screen in the Cable card, and the home comes into view around it.
// The screen's picture is drawn at the window's own size the whole way (the frame is laid out big and shown scaled down),
// so it is as sharp full window as the loop page, and sharper than it needs to be in the card.
(() => {
  const PULL = { at: 0.2, len: 2.0 };  // seconds after the bounce the pull-back starts, and how long it takes (as in the mock he approved)
  const WAIT = 20;                     // seconds the white page may stand before the home shows without the loop
  const FADE = 0.5;                    // seconds the white takes to clear, on the loop's first frame, before the loop starts: none of the loop's own time
  const ROW = 0.45;                    // where the middle of the cards row sits down the window (his 45/55); the name above and the line below move with it
  const DOWN = 30;                     // px the whole page sits below that, where the window has room (his "just pull it down a bit")
  const TUNE = /^(localhost|127\.0\.0\.1)$/.test(location.hostname) && new URLSearchParams(location.search).has('tune'); // the tuning tools (last-shot sliders, playhead, Replay, surface dots) show only on this Mac with ?tune. Without it the page only plays: everything is on it, nothing on it responds
  const root = document.documentElement, world = document.getElementById('world'), screen = document.querySelector('.screen'), f = document.getElementById('court');
  let S = 1, from = { x: 0, y: 0 }, run = 0, K = null, landed = false;
  const again = document.createElement('button'); again.id = 'replay'; again.textContent = 'Replay'; again.onclick = () => { if (K) play(); }; document.body.appendChild(again);
  const hold = (v) => { try { f.contentWindow.__hold(v); } catch (e) {} };
  const paint = () => { try { return f.contentWindow.__paint || null; } catch (e) { return null; } };
  const atRest = () => { const P = paint(); return !K || (K.s >= K.L - 1e-3 && (!P || P.walkDone !== false)); }; // the loop on its last frame and the people outside the fence gone from the picture
  const veil = document.createElement('div'); veil.id = 'veil'; document.body.appendChild(veil);
  const wrap = document.querySelector('.wrap'), work = document.querySelector('.work');
  function row() { // the cards row a little above the middle of the window; everything else on the page moves with it
    if (!wrap || !work) return; wrap.style.marginTop = '0px';
    // the court's screen starts and ends level with the phones in the cards beside it, so the three role lines and titles line up; it stays 16:9, so it gets narrower
    const vc = work.querySelector('a.pj.v'), wc = screen.closest('a.pj'), vs = vc && vc.querySelector('.stage'), vset = vc && vc.querySelector('.stage .set'), ws = wc && wc.querySelector('.stage');
    wrap.style.maxWidth = ''; work.style.gridTemplateColumns = ''; screen.style.width = ''; screen.style.margin = ''; if (ws) ws.style.cssText = '';
    if (vs && vset && ws && innerWidth >= 901) {
      const pad = 26, gap = parseFloat(getComputedStyle(work).columnGap) || 24, room = wrap.getBoundingClientRect().width - parseFloat(getComputedStyle(wrap).paddingLeft) - parseFloat(getComputedStyle(wrap).paddingRight);
      let v0 = vc.getBoundingClientRect().width, st, se, lift, W;
      for (let k = 0; k < 8; k++) { // the three cards must fit the page: where they would run past its right edge, the side cards (and their phones, and so the court's screen) come down until they don't
        st = vs.getBoundingClientRect(); se = vset.getBoundingClientRect(); lift = se.height * 0.045; W = (se.height + 2 * lift) * 16 / 9; // the two phones sit 4.5% of their height above and below their box
        const past = 2 * v0 + W + 2 * pad + 2 * gap - room; if (past <= 0.5) break;
        v0 -= past / 4.6; work.style.gridTemplateColumns = v0 + 'px minmax(0,1fr) ' + v0 + 'px';
      }
      ws.style.cssText = 'box-sizing:border-box;height:' + st.height + 'px;padding:' + (se.top - lift - st.top) + 'px ' + pad + 'px 0;align-items:flex-start';
      screen.style.width = W + 'px'; screen.style.margin = '0 auto';
      work.style.gridTemplateColumns = v0 + 'px ' + (W + 2 * pad) + 'px ' + v0 + 'px'; wrap.style.maxWidth = (2 * v0 + W + 2 * pad + 2 * gap) + 'px';
    }
    const r = work.getBoundingClientRect(), m = Math.max(0, Math.round(innerHeight * ROW - (r.top + r.height / 2))); wrap.style.marginTop = m + 'px';
    // then the whole page a bit further down, never past the point where the air above it equals the air below it
    const bar = document.querySelector('.flag'), head = wrap.querySelector('header'), last = wrap.querySelector('.mail'); if (!bar || !head || !last) return;
    const above = head.getBoundingClientRect().top - bar.getBoundingClientRect().bottom, below = innerHeight - last.getBoundingClientRect().bottom;
    wrap.style.marginTop = m + Math.round(Math.max(0, Math.min(DOWN, (below - above) / 2))) + 'px';
  }
  // The last shot's framing, to tune by hand (bottom left): in or out along the way the camera looks, tilt, and along the court.
  // Brought in from the bounce to the end of the camera's move, so nothing before the bounce changes. Kept across reloads.
  const FINAL = { zoom: 4.7, tilt: 23.1, move: 10.7 }; // the last shot as it ships: his Option 2, called final on 12-24
  const END = { ...FINAL }; try { Object.assign(END, JSON.parse(localStorage.getItem('tnxEnd1') || '{}')); } catch (e) {}
  if (END.zoom === -29.8 && END.move === 6 && END.tilt === 0) END.zoom = END.move = 0; // a whole-court start that was here for a moment on 12-24, saved by its Reset: back to the loop's own last shot
  const sendEnd = () => { const P = paint(); if (P) P.endCam = { ...END }; };
  { const box = document.createElement('div'); box.id = 'endcam'; box.innerHTML = '<b>Last shot</b>';
    const outs = {}, ins = {};
    for (const [k, name, lo, hi, unit] of [['zoom', 'Zoom', -60, 20, ' m'], ['tilt', 'Tilt', -45, 45, '°'], ['move', 'Move', -20, 20, ' m']]) {
      const l = document.createElement('span'); l.textContent = name; const i = document.createElement('input'); i.type = 'range'; i.min = lo; i.max = hi; i.step = 0.1; i.value = END[k];
      const o = document.createElement('output'); const show = () => { o.textContent = (+END[k]).toFixed(1) + unit; }; show(); outs[k] = show; ins[k] = i;
      i.oninput = () => { END[k] = +i.value; show(); try { localStorage.setItem('tnxEnd1', JSON.stringify(END)); } catch (e) {} sendEnd(); wake(); };
      box.append(l, i, o); }
    // Reset (the loop's own last shot) and the two framings he found on 2026-12-24, to flip between
    const to = (v) => { for (const k in END) { END[k] = v[k]; ins[k].value = v[k]; outs[k](); } try { localStorage.setItem('tnxEnd1', JSON.stringify(END)); } catch (e) {} sendEnd(); wake(); };
    const btns = document.createElement('div'); btns.style.cssText = 'grid-column:1/-1;display:flex;gap:6px';
    for (const [name, v] of [['Reset', { zoom: 0, tilt: 0, move: 0 }], ['Option 1', { zoom: -1.5, tilt: 11.3, move: 10.7 }], ['Option 2', { zoom: 4.7, tilt: 23.1, move: 10.7 }]]) { const b = document.createElement('button'); b.textContent = name; b.onclick = () => to(v); btns.append(b); }
    box.append(btns); document.body.appendChild(box); }
  let waking = 0;
  function wake(ms) { if (!landed) return; hold(false); clearTimeout(waking); waking = setTimeout(() => { if (landed && atRest()) hold(true); }, ms > 0 ? ms : 400); } // a held picture is drawn again for a moment

  // The court's surface, once the card has landed: three dots on the card (grass, clay, fast). The court in the screen dissolves to the one picked,
  // and the card's colour (its name and the second line of its title) goes with it. Playing again or scrubbing back hands the court back to the loop.
  const card = screen.closest('a.pj'), surf = document.createElement('span'); surf.id = 'surf';
  const SC = { grass: ['#3f7330', '#7dbb68'], clay: ['#bd5d36', '#e58a5f'] }; // the copy colour on light and on dark: the courts' own colours, lightened for dark; fast keeps the card's blue
  { const st = document.createElement('style'); let c = '#surf{position:absolute;right:0;top:0;height:1.3em;display:flex;align-items:center;gap:9px;opacity:0;pointer-events:none;transition:opacity .4s}html.ready #surf{opacity:1;pointer-events:auto}' +
      '#surf button{appearance:none;-webkit-appearance:none;width:13px;height:13px;padding:0;border:0;border-radius:50%;cursor:pointer;outline:1.5px solid transparent;outline-offset:2px;transition:outline-color .2s}' +
      '#surf button[data-k=grass]{background:#3f7330;color:#3f7330}#surf button[data-k=clay]{background:#bd5d36;color:#bd5d36}#surf button[data-k=fast]{background:#3d86c6;color:#3d86c6}#surf button.on{outline-color:currentColor}' +
      'a.pj.wide .who{position:relative}a.pj.wide .rr.co,a.pj.wide h2 em{transition:color .6s ease}';
    for (const k in SC) c += 'a.pj[data-surf=' + k + ']{--ac:' + SC[k][0] + ';--acd:' + SC[k][0] + '}:root[data-theme="dark"] a.pj[data-surf=' + k + ']{--ac:' + SC[k][1] + '}@media (prefers-color-scheme:dark){:root:not([data-theme="light"]) a.pj[data-surf=' + k + ']{--ac:' + SC[k][1] + '}}';
    if (!TUNE) c += '#endcam,#head,#replay,#surf{display:none!important}html.plain a,html.plain button,html.plain summary,html.plain label,html.plain input{pointer-events:none!important;cursor:default!important}';
    st.textContent = c; document.head.appendChild(st); }
  for (const [k, name] of [['grass', 'Grass'], ['clay', 'Clay'], ['fast', 'Hard']]) { const b = document.createElement('button'); b.type = 'button'; b.dataset.k = k; b.title = name; b.setAttribute('aria-label', name + ' court');
    b.onclick = (e) => { e.preventDefault(); e.stopPropagation(); setSurf(k); const P = paint(); if (P) P.surface = k; wake(1000); }; surf.append(b); }
  if (card) { const who = card.querySelector('.who'); if (who) who.append(surf); }
  function setSurf(k) { if (card) card.dataset.surf = k; for (const b of surf.children) b.classList.toggle('on', b.dataset.k === k); }
  function loopSurf() { const P = paint(); try { if (P) P.surface = null; } catch (e) {} setSurf('fast'); } // the loop's own court again
  setSurf('fast');

  function measure() { // where the screen sits on the page, and how much bigger it must be to fill the window
    const was = world.style.transform; world.style.transform = 'none'; scrollTo(0, 0); row();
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
  function land() { run++; landed = true; paused = false; if (K) el = total(); white(); headUI(); place(1); phones(true); root.classList.remove('intro'); root.classList.add('set', 'ready'); veil.classList.add('off'); rest(); }
  function rest() { // once the loop is on its last frame and the people outside have walked out of the picture, stop drawing it: the picture stays
    const me = run; const iv = setInterval(() => { if (me !== run) return clearInterval(iv); if (atRest()) { clearInterval(iv); hold(true); } }, 200);
  }

  // The playhead (bottom middle, scaffolding for tuning): the whole thing on one line, the loop and then the pull-back onto the page.
  // Drag it to any moment and the picture stays there, loop or page; the button plays on from that moment, or from the start once it has landed.
  // A loop that says how long its own fade is (K.fade: the wireframe page, ?wire) plays while the black clears: no held first frame before it.
  // And one that runs on after the page has landed (two more strokes) keeps the playhead going to its own end.
  let el = 0, paused = false; const total = () => Math.max(K.bounceS + PULL.at + PULL.len, K.L || 0), pre = () => (K && K.fade != null ? 0 : FADE);
  const head = document.createElement('div'); head.id = 'head';
  head.innerHTML = '<style>#head{position:fixed;left:50%;bottom:12px;transform:translateX(-50%);z-index:70;display:flex;align-items:center;gap:10px;font:11px/1.2 ui-monospace,"IBM Plex Mono",Menlo,monospace;color:#222;background:rgba(255,255,255,.86);border:1px solid rgba(0,0,0,.12);border-radius:8px;padding:8px 12px 20px}' +
    '#head button{font:inherit;padding:2px 0;width:52px}#head .tl{position:relative;width:min(560px,44vw)}#head input{display:block;width:100%;margin:0}#head i{position:absolute;left:0;right:0;top:100%;font-style:normal}' +
    '#head i b{position:absolute;top:2px;height:11px;font:400 9px/11px inherit;font-family:inherit;white-space:nowrap;color:#555;padding-left:4px;border-left:1px solid #888}#head i b.l{transform:translateX(-100%);padding:0 4px 0 0;border-left:0;border-right:1px solid #888}#head.two{padding-bottom:42px}#head.two .tl{width:min(760px,48vw)}#head output{min-width:92px;text-align:right}</style>' +
    '<button type="button">Pause</button><div class="tl"><input type="range" min="0" max="1000" step="1" value="0"><i></i></div><output>0.00 s</output>';
  const hb = head.querySelector('button'), hr = head.querySelector('input'), ho = head.querySelector('output'), hm = head.querySelector('i'); document.body.appendChild(head);
  let peek = false; const BLACK = 0; // no wait in black: the action starts on load, under the black, and the dissolve shows it as the camera comes in (his call 12-25; it was 0.4 s of black first)
  // peek: the timing page lifts the dissolve while a control is dragged, to show the frame under it. BLACK: seconds of full black before a loop with its own fade starts, as the site is black while it loads
  const white = () => { veil.style.transition = 'none'; veil.style.opacity = K && K.fade != null ? (K.fade > 0 && !peek ? 1 - ease(Math.max(0, Math.min(1, el / K.fade))) : 0) : el >= 0 ? 0 : ease(Math.min(1, -el / FADE)); };
  function headUI() { const T = K ? total() + pre() : 0; hr.value = T ? Math.round((el + pre()) / T * 1000) : 0; ho.textContent = (el + pre()).toFixed(2) + ' / ' + T.toFixed(2) + ' s'; hb.textContent = paused || landed ? 'Play' : 'Pause'; }
  function marks() { const T = total() + pre(); hm.innerHTML = ''; const own = K.marks ? [...K.marks.map(([t, n]) => [t, n, 0]), [K.bounceS + PULL.at, 'pull-back', 0], [K.bounceS + PULL.at + PULL.len, 'page', 0]].sort((a, b) => a[0] - b[0]) : null; head.classList.toggle('two', !!own); // where the white has cleared and the loop starts, where the ball bounces, where the pull-back starts, where the loop ends
    (own || [[0, 'loop starts', 0], [K.bounceS, 'bounce', 1], [K.bounceS + PULL.at, 'pull-back', 0], [K.L, 'loop ends', 0]]).forEach(([t, name, left], i) => { const m = document.createElement('b'); m.textContent = name; if (left) m.className = 'l'; if (own) m.style.top = 2 + (i % 3) * 11 + 'px'; m.style.left = 'calc(8px + (100% - 16px) * ' + (t + pre()) / T + ')'; hm.appendChild(m); }); headUI(); }
  function seek(v) { // to a moment of the whole thing, and stay there
    if (!K) return; run++; paused = true; landed = false; clearTimeout(waking); hold(false);
    const T = total(), t0 = K.bounceS + PULL.at; el = Math.max(-pre(), Math.min(T, v - pre()));
    K.s = Math.max(0, Math.min(el, K.L)); K.over = Math.max(0, el - K.L); // the loop's own clock, and past its last frame the seconds the people outside have walked on
    const p = Math.max(0, Math.min(1, (el - t0) / PULL.len)); screen.classList.remove('still'); white(); f.classList.add('on');
    if (p >= 1) { landed = true; place(1); phones(true); root.classList.remove('intro'); root.classList.add('set', 'ready'); }
    else { loopSurf(); root.classList.remove('ready'); root.classList.add('intro', 'set'); place(ease(p)); phones(p > 0.45); }
    headUI();
  }
  hr.oninput = () => seek(hr.value / 1000 * (K ? total() + pre() : 0));
  hb.onclick = () => { if (!K) return; if (paused) play(el); else if (landed) play(); else { run++; paused = true; if (K.play) K.play(false); headUI(); } };

  function play(from) { // from the start; or, given a moment, on from there
    const me = ++run, on = typeof from === 'number' && from < total() - 1e-3; landed = false; paused = false; hold(false); loopSurf();
    root.classList.remove('ready'); root.classList.add('intro', 'set'); screen.classList.remove('still'); measure();
    const t0 = K.bounceS + PULL.at; let last = performance.now();
    let black = K.fade > 0 && (!on || from <= 1e-3) ? BLACK : 0; // from the very start: pitch black first, then the dissolve over the moving scene
    if (on) { el = from; K.s = Math.max(0, Math.min(el, K.L)); K.over = Math.max(0, el - K.L); if (el >= 0 && K.play) K.play(!black); }
    else { el = -pre(); phones(false); place(0); try { K.s = 0; } catch (e) {} if (el >= 0 && !black) K.again(); } // from the white, the loop held on its first frame (or, with its own fade, playing under it)
    let started = el >= 0;
    const frame = (now) => {
      if (me !== run) return;
      const dt = Math.max(0, Math.min(0.05, (now - last) / 1000)); last = now;
      if (black > 0) { black -= dt; el = 0; white(); if (black <= 0) K.again(); requestAnimationFrame(frame); return; }
      if (!started) { el += dt; if (el >= 0) { el = 0; started = true; K.again(); } } // the white clears first: none of the loop's own time
      else el = K.s < K.L - 1e-3 ? K.s : el + dt; // by the loop's own clock, so a slow window can't pull them apart; past its last frame, by the wall clock
      const p = Math.max(0, Math.min(1, (el - t0) / PULL.len));
      place(ease(p)); phones(p > 0.45); white(); headUI();
      if (p >= 1 && !root.classList.contains('ready')) { root.classList.remove('intro'); root.classList.add('set', 'ready'); } // the page is there; a loop that runs on keeps playing in its card
      if (el >= total() - 1e-3) { land(); return; }
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
    setTimeout(() => { if (me === run && !landed) land(); }, (total() - el + 4) * 1000); // always ends on the home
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
        if (P && P.ready && P.clock && (P.moreInfo || !/[?&]more\b/.test(f.src))) { up = up || now; /* with the additions asked for, not before their values are in */ const pl = P.player, op = P.opp;
          if ((pl && pl.ready !== false && op && op.ready !== false && P.mhState !== 'loading') || now - up > 8000) { clearInterval(iv); setTimeout(() => ok(P.clock), 120); return; } }
        if (now - t0 > WAIT * 1000) { clearInterval(iv); no(new Error('the loop did not come up')); }
      }, 50);
    });
  }
  (async () => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { screen.classList.add('still'); land(); return; }
    measure(); place(0); root.classList.add('set'); // white until the loop's first frame is drawn
    K = await loop(); sendEnd(); marks(); f.classList.add('on');
    await new Promise((ok) => setTimeout(ok, 60));
    play(); // from the white: it clears over the loop's first frame, held still, and only then does the loop start
  })().catch(() => { screen.classList.add('still'); land(); }); // whatever goes wrong, the home shows
  addEventListener('resize', () => { measure(); if (paused && K) seek(el); else if (!landed) { if (!K || K.s <= 0) place(0); } else wake(); });
  if (!TUNE) { root.classList.add('plain'); for (const e of document.body.children) if (e !== veil && e.tagName !== 'SCRIPT') e.inert = true; }
  window.__landing = { play, land, seek, paint, get clock() { return K; }, get S() { return S; }, get el() { return el + pre(); }, get paused() { return paused; }, get landed() { return landed; }, get total() { return K ? total() + pre() : 0; }, get peek() { return peek; }, set peek(v) { peek = !!v; if (K) white(); },
    pause() { if (!K || paused || landed) return; run++; paused = true; if (K.play) K.play(false); headUI(); },
    redraw() { if (!K) return; marks(); if (paused || landed) seek(Math.min(el, total()) + pre()); } }; // after the loop's timing has changed (more-ui.js)
})();
