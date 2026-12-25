// TEST ONLY: the loop page with the round-1 world and my round-2 files swapped in, shot at the frames asked for.   OUT=/abs/dir/ node shoot.mjs
import { open, up, sleep } from './cdp.mjs';
import { readFileSync } from 'node:fs';
const E = process.env, OUT = E.OUT, BASE = 'http://127.0.0.1:47211/', H = '/Users/cgair/Claude/Portfolio/Tennix/v2/dream/build/hard/';
const man = JSON.parse(readFileSync('/Users/cgair/Claude/Portfolio/Tennix/v2/dream/manifest.json', 'utf8')), rec = JSON.parse(readFileSync(H + 'out/r2/recipe_hard.json', 'utf8'));
if (!E.R1) { man.assets = man.assets.filter((a) => !rec.replaces.includes(a.id) && a.id !== 'bench_left' && a.id !== 'lower_terrace');
  for (const a of rec.assets) man.assets.push({ ...a, file: a.file.startsWith('../dpk/') ? 'dpk/' + a.file.slice(7) : 'h2/' + a.file });
  man.assets.push({ id: 'test_shelf', file: 'h2/test/test_shelf.dpk', phase: 0, cast: false, instances: [[0, 0, 0, 0, 1]] });
  for (const d of rec.decals) man.decals.push({ ...d, file: 'h2/' + d.file }); }
if (E.DY) for (const d of man.decals) if (d.file.includes('fence_shade')) d.at[1] = +E.DY;
const c = await open({ port: 9571, w: 1400, h: 900 });
await up(c, 'http://localhost:4195/v2/?paint&court=new&bare', 5000);
console.log('inject', await c.ev(`(async()=>{const P=window.__paint;const M=await import('./js/paint/dream.js');const d=await M.makeDream({scene:P.scene,renderer:P.renderer,cam:P.cam,sun:P.sun,base:'${BASE}',manifest:${JSON.stringify(man)},time:()=>P.clock?P.clock.s:0});P.dream=d;return 'started'})()`));
console.log('dream', await c.ev(`(async()=>{const d=window.__paint.dream;if(!d)return 'no dream';await d.ready;await new Promise(r=>setTimeout(r,1200));const s=d.stats();return JSON.stringify({state:d.state,bytes:s.bytes,tris:s.tris,draws:s.draws,files:s.files})})()`));
for (const f of (E.FS || '0,10,40,205').split(',').filter(Boolean).map(Number)) { await c.ev(`(()=>{window.__paint.clock.s=${f}/60;})()`); await sleep(800); await c.shot(OUT + 'F' + String(f).padStart(3, '0') + '.jpg', 92); }
if (!E.NOE) { await c.ev(`(()=>{window.__paint.endCam={zoom:-24.7,tilt:-6,move:3.49};window.__paint.clock.s=266/60;})()`); await sleep(900); await c.shot(OUT + 'E1.jpg', 92); }
if (E.POST) console.log('post', await c.ev(E.POST));
console.log('errors', c.errs.slice(0, 6)); c.close(); process.exit(0);
