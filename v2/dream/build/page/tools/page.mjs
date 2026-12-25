// Shoots the dreamy page itself (v2/dreamy.html, as he opens it) at given screen seconds.
//   OUT=/abs/dir/ TS=0.13,0.45,1.2 [SURF=grass|clay|fast] [URL=] [MS=1 (ms a frame at a few moments)] [Q=extra query] node page.mjs
import { open, up, sleep } from './cdp.mjs';
const E = process.env, URL_ = E.URL || 'http://localhost:4195/v2/dreamy.html' + (E.Q ? '?' + E.Q : ''), OUT = E.OUT || '';
const c = await open({ port: +(E.PORT || 9561), w: +(E.W || 1400), h: +(E.H || 900) });
try {
  await up(c, URL_, +(E.SETTLE || 5000));
  console.log('page', await c.ev(`(async()=>{const P=window.__paint;for(let i=0;i<200&&!(P.dream&&P.mhState!=='loading');i++)await new Promise(r=>setTimeout(r,50));const d=P.dream;if(!d)return 'no dream';await d.ready;await new Promise(r=>setTimeout(r,1200));const s=d.stats();
    return JSON.stringify({search:location.search,L:P.clock.L,dream:d.state,bytes:s.bytes,tris:s.tris,draws:s.draws,mh:P.mhState,walkersInScene:P.mh?P.mh.walkers.filter(w=>w.root.parent).length:null})})()`));
  console.log('lens level', await c.ev(`String(window.__paint.lens&&window.__paint.lens.level)`)); if (E.LENS) await c.ev(`window.__paint.lens.setLevel(${E.LENS})`);
  if (E.HIDE) await c.ev(`(()=>{for(const id of '${E.HIDE}'.split(',')){const a=window.__paint.dream.assets[id]; if(a) a.holder.visible=false;}})()`);
  if (OUT) for (const t of (E.TS || '0.2').split(',').filter(Boolean).map(Number)) { await c.ev(`(()=>{window.__paint.clock.s=${t}; if("${E.SURF || ''}") window.__paint.surface="${E.SURF}";})()`); await sleep(E.SURF ? 1800 : 700); await c.shot(OUT + (E.TAG || 'T') + t.toFixed(2).padStart(5, '0') + '.jpg'); }
  if (E.MS) { const run = `(async(t,ms)=>{const P=window.__paint;P.clock.s=t;for(let i=0;i<5;i++)await new Promise(r=>requestAnimationFrame(r));let n=0;const t0=performance.now();while(performance.now()-t0<ms){await new Promise(r=>requestAnimationFrame(r));n++}return (performance.now()-t0)/n})`;
    for (const t of (E.MT || '0.2,1.4,2.5,5,9').split(',').map(Number)) { const a = []; for (let k = 0; k < 3; k++) a.push(await c.ev(run + `(${t},1000)`)); const I = await c.ev(`(()=>{const I=window.__paint.renderer.info;return JSON.stringify({calls:I.render.calls,tris:I.render.triangles})})()`); console.log('ms a frame at', t, 's:', Math.min(...a).toFixed(2), I); } }
  const reqs = Object.values(c.net).filter((r) => r.bytes != null), sum = (re) => reqs.filter((r) => re.test(r.url)).reduce((a, r) => a + r.bytes, 0);
  console.log('network: all', sum(/./), 'bytes in', reqs.length, 'files; dream files', sum(/\/dream\/|dream\.js/)); console.log('errors', c.errs.slice(0, 8));
} finally { c.close(); process.exit(0); }
