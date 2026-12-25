// Real playback: the loop runs at its own speed (60 a second, vsync on) and consecutive drawn frames are copied off the canvas as they are shown.
//   VSYNC=1 BASE=dream/ OUT=/abs/dir/ AT=5,35 N=5 PORT=9525 node play.mjs        frames AT-2 … AT+2 of each, as P<frame>_<k>.png, plus the clock of each
import { open, up, sleep } from './cdp.mjs'; import { writeFileSync, mkdirSync } from 'fs';
const E = process.env, BASE = E.BASE ?? 'dream/', OUT = E.OUT, N = +(E.N || 5), AT = (E.AT || '5,35').split(',').map(Number); mkdirSync(OUT, { recursive: true });
const c = await open({ port: +(E.PORT || 9525) }); await up(c, 'http://localhost:4195/v2/?paint&court=new&bare', 3000);
if (BASE) console.log(await c.ev(`(async()=>{const P=window.__paint;const M=await import('./js/paint/dream.js');const d=await M.makeDream({scene:P.scene,renderer:P.renderer,cam:P.cam,sun:P.sun,base:'${BASE}',time:()=>P.clock?P.clock.s:0});P.dream=d;await d.ready;await new Promise(r=>setTimeout(r,1500));return 'dream '+d.state})()`));
for (const at of AT) {
  const r = await c.ev(`(async()=>{const P=window.__paint,el=P.renderer.domElement,cvs=[],ss=[],ts=[];for(let k=0;k<${N};k++){const cv=document.createElement('canvas');cv.width=el.width;cv.height=el.height;cvs.push(cv.getContext('2d'))}
    P.clock.s=${Math.max(0, at - 14)}/60;await new Promise(q=>requestAnimationFrame(q));await new Promise(q=>requestAnimationFrame(q));P.clock.play();   // run up from 14 frames before, so blur and anything carried from frame to frame is as in a real run
    await new Promise(done=>{const tick=()=>{const f=P.clock.s*60;if(ss.length<${N}&&f>=${at - (N - 1) / 2}-0.5){cvs[ss.length].drawImage(el,0,0);ss.push(+f.toFixed(2));ts.push(+performance.now().toFixed(1))}if(ss.length>=${N})done();else requestAnimationFrame(tick)};requestAnimationFrame(tick)});
    P.clock.s=P.clock.s;return JSON.stringify({frames:ss,ms:ts,png:cvs.map(g=>g.canvas.toDataURL('image/png'))})})()`);
  const j = JSON.parse(r); j.png.forEach((u, k) => writeFileSync(OUT + 'P' + String(at).padStart(3, '0') + '_' + k + '.png', Buffer.from(u.split(',')[1], 'base64')));
  console.log('at', at, 'loop frames', j.frames.join(' '), '| ms between', j.ms.slice(1).map((t, i) => (t - j.ms[i]).toFixed(1)).join(' ')); }
console.log('errors', c.errs.slice(0, 3)); c.close(); process.exit(0);
