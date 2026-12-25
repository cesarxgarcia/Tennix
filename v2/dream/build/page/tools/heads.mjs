// where the players' heads really are, frame by frame (the page's own skeletons), for placing things behind them
import { open, up } from './cdp.mjs'; import { writeFileSync } from 'fs';
const c = await open({ port: +(process.env.PORT || 9524) }); await up(c, 'http://localhost:4195/v2/?paint&court=new&bare', 4000);
console.log(await c.ev(`(()=>{const P=window.__paint,o=[];P.scene.traverse(b=>{if(b.isBone&&/^(head|Head)$/.test(b.name))o.push(b.name+' '+b.id)});return o.join(', ')})()`));
const r = await c.ev(`(async()=>{const T=await import('three'),P=window.__paint,B=[];P.scene.traverse(b=>{if(b.isBone&&/^(head|Head)$/.test(b.name))B.push(b)});const out=[];
  for(let f=0;f<=40;f++){P.clock.s=f/60;await new Promise(q=>requestAnimationFrame(q));await new Promise(q=>requestAnimationFrame(q));
    const row={f,heads:[]};for(const b of B){let v=true,o=b;while(o){if(o.visible===false)v=false;o=o.parent}const w=new T.Vector3();b.getWorldPosition(w);const s=w.clone().project(P.cam);row.heads.push({id:b.id,vis:v,w:w.toArray().map(x=>+x.toFixed(3)),sx:+((s.x+1)*700).toFixed(1),sy:+((1-s.y)*393.5).toFixed(1),front:s.z<1})}out.push(row)}
  return JSON.stringify(out)})()`);
writeFileSync('/Users/cgair/Claude/Portfolio/Tennix/v2/dream/build/page/out/heads.json', r); const H = JSON.parse(r);
for (const f of [0, 5, 8, 10, 12, 14, 17, 20, 23, 26]) console.log(f, H[f].heads.filter((h) => h.vis).map((h) => h.id + ': ' + h.w.join(',') + ' -> ' + h.sx + ',' + h.sy + (h.front ? '' : ' (behind)')).join(' | '));
c.close(); process.exit(0);
