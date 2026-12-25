// Reads the loop as the page plays it, 60 times a screen second: which of the far player's frames is shown, where his hips are, where the ball and the camera are.
import { open, up, sleep } from './cdp.mjs'; import fs from 'fs';
const c = await open({ port: 9564, w: 1600, h: 900 });
try { await up(c, process.env.URL || 'http://localhost:4195/v2/dreamy.html', 4000);
  const r = await c.ev(`(async()=>{const P=window.__paint,far=P.mh.far,o=far.pose.bind(far);let fr=null;far.pose=(f)=>{fr=f;return o(f)};const out=[],L=P.clock.L,V=new (P.cam.position.constructor)(),raf=()=>new Promise(r=>requestAnimationFrame(r));
    for(let g=0;g<=L+1e-6;g+=1/60){P.clock.s=g;fr=null;await raf();await raf();const h=far.hip(V).clone(),n=h.clone().project(P.cam),b=P.ball.getWorldPosition(new V.constructor());
      out.push([+g.toFixed(4),fr==null?null:+fr.toFixed(3),far.root.visible?1:0,+h.x.toFixed(3),+h.y.toFixed(3),+h.z.toFixed(3),+n.x.toFixed(3),+n.y.toFixed(3),+(n.z<1?1:0),+b.x.toFixed(3),+b.y.toFixed(3),+b.z.toFixed(3),P.ball.visible?1:0,+P.cam.position.x.toFixed(2),+P.cam.position.y.toFixed(2),+P.cam.position.z.toFixed(2)]);}
    return JSON.stringify({L,info:P.moreInfo||null,rows:out})})()`);
  fs.writeFileSync(process.env.OUT, r); const d = JSON.parse(r); console.log('rows', d.rows.length, 'L', d.L, 'info', JSON.stringify(d.info).slice(0, 900)); console.log('errors', c.errs.slice(0, 4));
} finally { c.close(); process.exit(0); }
