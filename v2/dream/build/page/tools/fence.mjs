// The wire's cover at the loop's real distances: frame F with the fence's wire shown and hidden, and the frames after it
// (does the tone hold, does it crawl). Pictures to OUT; fencecheck.py reads them.
import { open, up } from './cdp.mjs';
const E = process.env, c = await open({ port: +(E.PORT || 9522), w: 1400, h: 900 }), OUT = E.OUT;
await up(c, 'http://localhost:4195/v2/?paint&court=new&bare', 5000);
await c.ev(`(async()=>{const P=window.__paint;const M=await import('./js/paint/dream.js');const d=await M.makeDream({scene:P.scene,renderer:P.renderer,cam:P.cam,sun:P.sun,base:'${E.BASE || 'dream/lay/'}',time:()=>P.clock.s});P.dream=d;await d.ready;await new Promise(r=>setTimeout(r,1200));return 1})()`);
const at = (f) => c.ev(`(async()=>{const P=window.__paint;P.clock.s=${f}/60;for(let i=0;i<6;i++)await new Promise(r=>requestAnimationFrame(r));return 1})()`);
for (const f of (E.FS || '0,10,17,40').split(',').map(Number)) for (const on of [1, 0]) { await c.ev(`window.__paint.dream.assets.fence.holder.visible=${!!on}`); await at(f); await c.shot(OUT + 'W' + String(f).padStart(3, '0') + (on ? '_on' : '_off') + '.jpg', 100); }
await c.ev(`window.__paint.dream.assets.fence.holder.visible=true`);
console.log('poles and other tall things of today still in the picture:', await c.ev(`(()=>{const P=window.__paint,out=[];P.scene.traverse((o)=>{if(!o.isMesh||!o.geometry)return;let v=o,vis=true,dream=false;while(v){if(!v.visible)vis=false;if(v.name&&String(v.name).startsWith('dream'))dream=true;v=v.parent}if(!vis||dream)return;o.geometry.computeBoundingBox();const b=o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld);if(b.max.y>4.5&&b.max.y<60&&Math.abs((b.min.x+b.max.x)/2)>9)out.push([o.name||o.type,+b.min.x.toFixed(1),+b.max.y.toFixed(1),+b.min.z.toFixed(1)])});return JSON.stringify(out.slice(0,12))})()`));
console.log('errors', c.errs.slice(0, 5)); c.close(); process.exit(0);
