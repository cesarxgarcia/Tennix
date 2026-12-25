// The loop page with the dream world injected (no edit to paint.js): pictures of the key frames, ms a frame, draws,
// triangles, bytes added, time to the first frame.
//   BASE=dream/standin/ OUT=/abs/dir/ PORT=9521 node try.mjs
// env: URL (the page), BASE (folder of manifest.json, relative to v2/; empty = no dream: today's page), MANIFEST (file name in BASE),
//      FS (frames to shoot, '' = none), MS=1 (ms a frame at frames 10, 150, 266, dream on and off by turns in the same page),
//      EARLY=1 (the dream is started the moment window.__paint exists, as the hook in paint.js will: for time to first frame),
//      SEEN=1 (which frames each asset is in view: for choosing phases), W, H, SETTLE (ms), POST (js to run before the pictures)
import { open, up, sleep } from './cdp.mjs';
const E = process.env, URL_ = E.URL || 'http://localhost:4195/v2/?paint&court=new&bare', BASE = E.BASE || '', OUT = E.OUT || '';
const c = await open({ port: +(E.PORT || 9521), w: +(E.W || 1400), h: +(E.H || 900) });
const inject = `(async()=>{const P=window.__paint;const M=await import('./js/paint/dream.js');const t0=performance.now();
  const d=await M.makeDream({scene:P.scene,renderer:P.renderer,cam:P.cam,sun:P.sun,base:'${BASE}'${E.MANIFEST ? `,manifest:'${E.MANIFEST}'` : ''},time:()=>P.clock?P.clock.s:0});
  P.dream=d;window.__dreamT={start:t0};d.ready0.then(()=>{window.__dreamT.first=performance.now()});d.ready.then(()=>{window.__dreamT.all=performance.now()});return 'started'})()`;
if (E.EARLY) await c.send('Page.addScriptToEvaluateOnNewDocument', { source: `(()=>{const mark={};window.__marks=mark;const iv=setInterval(()=>{const P=window.__paint;if(P&&P.scene&&!mark.paint){mark.paint=performance.now();${BASE ? inject.replace(/\n/g, ' ') + ';' : ''}}
  if(P&&P.ready&&!mark.ready)mark.ready=performance.now();if(P&&P.mhState==='in'&&!mark.mh)mark.mh=performance.now();if(mark.mh&&mark.ready)clearInterval(iv)},4)})()` });
await up(c, URL_, +(E.SETTLE || 5000));
if (BASE && !E.EARLY) console.log('inject', await c.ev(inject));
if (BASE) { console.log('dream', await c.ev(`(async()=>{const d=window.__paint.dream;if(!d)return 'no dream';await d.ready;await new Promise(r=>setTimeout(r,900));const s=d.stats();return JSON.stringify({state:d.state,bytes:s.bytes,tris:s.tris,draws:s.draws,msFirst:s.msFirst,msAll:s.msAll,textures:s.textures,files:s.files})})()`)); }
if (E.EARLY) console.log('marks (ms after navigation)', await c.ev(`JSON.stringify(Object.fromEntries(Object.entries({...window.__marks,...(window.__dreamT?{dreamStart:window.__dreamT.start,dreamFirst:window.__dreamT.first,dreamAll:window.__dreamT.all}:{})}).map(([k,v])=>[k,Math.round(v)])))`));
if (E.POST) console.log('post', await c.ev(E.POST));
const fs = (E.FS ?? '0,10,17,40,120,166,205,266').split(',').filter(Boolean).map(Number);
const info = `(async(f)=>{const P=window.__paint,I=P.renderer.info;P.clock.s=f/60;await new Promise(r=>requestAnimationFrame(r));await new Promise(r=>requestAnimationFrame(r));I.autoReset=false;I.reset();await new Promise(r=>requestAnimationFrame(r));const o={calls:I.render.calls,tris:I.render.triangles};I.autoReset=true;return o})`;
if (OUT) for (const f of fs) { await c.ev(`(()=>{window.__paint.clock.s=${f}/60; if("${E.SURF || ""}") window.__paint.surface="${E.SURF}";})()`); await sleep(1800); await c.shot(OUT + 'F' + String(f).padStart(3, '0') + '.jpg'); }
if (E.SEEN && BASE) console.log('seen', await c.ev(`(async()=>{const P=window.__paint,first={},n={};for(let f=0;f<=266;f+=2){P.clock.s=f/60;await new Promise(r=>requestAnimationFrame(r));await new Promise(r=>requestAnimationFrame(r));const s=P.dream.seen();for(const k in s)if(s[k]){if(first[k]==null)first[k]=f;n[k]=(n[k]||0)+1}}return JSON.stringify({firstFrameInView:first,framesInViewOf134:n})})()`));
if (E.MS) {
  const run = `(async(f,ms)=>{const P=window.__paint;P.clock.s=f/60;for(let i=0;i<5;i++)await new Promise(r=>requestAnimationFrame(r));let n=0;const t0=performance.now();while(performance.now()-t0<ms){await new Promise(r=>requestAnimationFrame(r));n++}return (performance.now()-t0)/n})`;
  const rows = [];
  for (const f of [10, 150, 266]) { const r = { f };
    if (BASE) { const a = [], b = []; for (let k = 0; k < 3; k++) { await c.ev(`window.__paint.dream.off()`); a.push(await c.ev(run + `(${f},1200)`)); await c.ev(`window.__paint.dream.on()`); b.push(await c.ev(run + `(${f},1200)`)); }
      await c.ev(`window.__paint.dream.off()`); r.today = await c.ev(info + `(${f})`); await c.ev(`window.__paint.dream.on()`); r.dream = await c.ev(info + `(${f})`); r.msToday = Math.min(...a).toFixed(2); r.msDream = Math.min(...b).toFixed(2); r.all = a.concat(b).map((v) => +v.toFixed(1)).join(' '); }
    else { const a = []; for (let k = 0; k < 3; k++) a.push(await c.ev(run + `(${f},1200)`)); r.today = await c.ev(info + `(${f})`); r.msToday = Math.min(...a).toFixed(2); }
    rows.push(r); }
  for (const r of rows) console.log('frame', r.f, 'ms today', r.msToday, 'calls', r.today.calls, 'tris', r.today.tris, BASE ? '| ms dream ' + r.msDream + ' calls ' + r.dream.calls + ' tris ' + r.dream.tris + ' (runs: ' + r.all + ')' : '');
}
if (E.TOGGLE && BASE) { // the price of each asset: ms a frame with it and without it, by turns, the least of three
  const run = `(async(f,ms)=>{const P=window.__paint;P.clock.s=f/60;for(let i=0;i<5;i++)await new Promise(r=>requestAnimationFrame(r));let n=0;const t0=performance.now();while(performance.now()-t0<ms){await new Promise(r=>requestAnimationFrame(r));n++}return (performance.now()-t0)/n})`;
  const ids = JSON.parse(await c.ev(`JSON.stringify(Object.keys(window.__paint.dream.assets))`)).filter((k) => !E.ONLY || E.ONLY.split(',').includes(k));
  for (const f of (E.TF || '10,150,266').split(',').map(Number)) for (const id of ids) { const a = [], b = [];
    for (let k = 0; k < 3; k++) { await c.ev(`window.__paint.dream.assets['${id}'].holder.visible=false`); a.push(await c.ev(run + `(${f},900)`)); await c.ev(`window.__paint.dream.assets['${id}'].holder.visible=true`); b.push(await c.ev(run + `(${f},900)`)); }
    console.log('toggle frame', f, id.padEnd(12), 'without', Math.min(...a).toFixed(2), 'with', Math.min(...b).toFixed(2), 'ms  -> costs', (Math.min(...b) - Math.min(...a)).toFixed(2), 'ms'); } }
const reqs = Object.values(c.net).filter((r) => r.bytes != null), sum = (re) => reqs.filter((r) => re.test(r.url)).reduce((a, r) => a + r.bytes, 0);
console.log('network: all', sum(/./), 'bytes in', reqs.length, 'files; dream files', sum(/\/dream\/|dream\.js/), '; court/trees.bin + far.webp + light.webp (not needed with the dream)', sum(/court\/(trees\.bin|far\.webp|light\.webp)/));
console.log('errors', c.errs.slice(0, 8)); c.close(); process.exit(0);
