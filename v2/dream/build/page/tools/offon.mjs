// dream.off() must give today's picture back: frame F before the dream is loaded, and after load + off().
import { open, up } from './cdp.mjs';
const E = process.env, c = await open({ port: +(E.PORT || 9522), w: 1400, h: 900 }), OUT = E.OUT;
await up(c, 'http://localhost:4195/v2/?paint&court=new&bare', 5000);
const at = (f) => c.ev(`(async()=>{const P=window.__paint;P.clock.s=${f}/60;for(let i=0;i<8;i++)await new Promise(r=>requestAnimationFrame(r));return 1})()`);
for (const f of [10, 120, 266]) { await at(f); await c.shot(OUT + 'A' + f + '.jpg', 100); }
await c.ev(`(async()=>{const P=window.__paint;const M=await import('./js/paint/dream.js');const d=await M.makeDream({scene:P.scene,renderer:P.renderer,cam:P.cam,sun:P.sun,base:'dream/lay/',time:()=>P.clock.s});P.dream=d;await d.ready;await new Promise(r=>setTimeout(r,1500));d.off();return 1})()`);
for (const f of [10, 120, 266]) { await at(f); await c.shot(OUT + 'B' + f + '.jpg', 100); }
console.log('cam.far after off', await c.ev(`window.__paint.cam.far`), 'errors', c.errs.slice(0, 3)); c.close(); process.exit(0);
