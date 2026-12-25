// one question to the page WITH the dream in:  EXPR='…' [SHOT=/abs/file.jpg FRAME=10] PORT=9526 node dq.mjs
import { open, up, sleep } from './cdp.mjs';
const E = process.env, c = await open({ port: +(E.PORT || 9526) }); await up(c, 'http://localhost:4195/v2/?paint&court=new&bare', 3000);
console.log(await c.ev(`(async()=>{const P=window.__paint;const M=await import('./js/paint/dream.js');const d=await M.makeDream({scene:P.scene,renderer:P.renderer,cam:P.cam,sun:P.sun,base:'dream/',time:()=>P.clock?P.clock.s:0});P.dream=d;await d.ready;await new Promise(r=>setTimeout(r,1200));return 'dream '+d.state})()`));
if (E.FRAME) { await c.ev(`window.__paint.clock.s=${+E.FRAME}/60`); await sleep(700); }
console.log(await c.ev(E.EXPR)); if (E.SHOT) { await sleep(900); await c.shot(E.SHOT); }
console.log('errors', c.errs.slice(0, 4)); c.close(); process.exit(0);
