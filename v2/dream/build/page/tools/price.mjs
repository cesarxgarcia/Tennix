// What each kind of element costs in the live page. Several lists (manifests) are loaded into the same page and shown by
// turns with today's world, so the load other programs put on this Mac falls on all of them alike; ms a frame is the least
// and the median over the rounds.   BASE=dream/standin/ MANIFESTS=manifest.json,v_baked.json W=2560 H=1440 node price.mjs
import { open, up } from './cdp.mjs';
const E = process.env, c = await open({ port: +(E.PORT || 9523), w: +(E.W || 2560), h: +(E.H || 1440) }), names = (E.MANIFESTS || 'manifest.json').split(',');
await up(c, 'http://localhost:4195/v2/?paint&court=new&bare' + (E.Q || ''), 5000);
console.log(await c.ev(`(async()=>{const P=window.__paint;const M=await import('./js/paint/dream.js');P.dreams=[];for(const m of ${JSON.stringify(names)}){const d=await M.makeDream({scene:P.scene,renderer:P.renderer,cam:P.cam,sun:P.sun,base:'${E.BASE}',manifest:m,time:()=>P.clock.s});await d.ready;d.off();P.dreams.push(d)}
  await new Promise(r=>setTimeout(r,1500));const s=P.renderer.getSize(new (await import('three')).Vector2());return 'canvas '+Math.round(s.x)+'x'+s.y+' ratio '+P.renderer.getPixelRatio()+' lens level '+P.lens.level+(${E.LENS != null}?(P.lens.setLevel(${+E.LENS || 0}),' -> set to ${E.LENS}'):'')})()`));
const show = (k) => `(()=>{const D=window.__paint.dreams;D.forEach((d)=>d.off());if(${k}>=0)D[${k}].on()})()`;
const conds = [['today', show(-1)], ...names.map((n, k) => [n.replace('.json', ''), show(k)])];
const run = `(async(f,ms)=>{const P=window.__paint,I=P.renderer.info;P.clock.s=f/60;for(let i=0;i<8;i++)await new Promise(r=>requestAnimationFrame(r));let n=0;const t0=performance.now();while(performance.now()-t0<ms){await new Promise(r=>requestAnimationFrame(r));n++}const dt=(performance.now()-t0)/n;I.autoReset=false;I.reset();await new Promise(r=>requestAnimationFrame(r));const o=[dt,I.render.calls,I.render.triangles];I.autoReset=true;return o})`;
const med = (a) => a.slice().sort((x, y) => x - y)[a.length >> 1];
for (const f of (E.TF || '10,150,266').split(',').map(Number)) { const T = conds.map(() => []), info = [];
  for (let r = 0; r < +(E.ROUNDS || 6); r++) for (let i = 0; i < conds.length; i++) { await c.ev(conds[i][1]); const o = await c.ev(run + `(${f},${E.MS || 600})`); T[i].push(o[0]); info[i] = o; }
  console.log('--- frame', f);
  conds.forEach((q, i) => console.log(q[0].padEnd(22), 'least', Math.min(...T[i]).toFixed(2).padStart(6), 'ms  median', med(T[i]).toFixed(2).padStart(6), ' draws', String(info[i][1]).padStart(4), ' triangles', info[i][2])); }
console.log('errors', c.errs.slice(0, 5)); c.close(); process.exit(0);
