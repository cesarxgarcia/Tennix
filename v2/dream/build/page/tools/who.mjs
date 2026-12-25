import { open, up, sleep } from './cdp.mjs';
const c = await open({ port: 9563, w: 1400, h: 900 });
try { for (const u of ['http://localhost:4195/v2/dreamy.html', 'http://localhost:4195/v2/?paint&court=new&bare&more']) { await up(c, u, 6000);
  for (const t of [1.2, 5, 7.5]) { await c.ev(`window.__paint.clock.s=${t}`); await sleep(500);
    console.log(u.slice(25, 45), t, await c.ev(`(()=>{const P=window.__paint;const vis=(o)=>{let v=true,p=o;while(p){v=v&&p.visible;p=p.parent}return v};const d=(o)=>o?{vis:vis(o),inScene:(()=>{let p=o;while(p.parent)p=p.parent;return p===P.scene})(),x:+o.position.x.toFixed(2),z:+o.position.z.toFixed(2)}:null;
      return JSON.stringify({player:d(P.player),opp:d(P.opp),mh:P.mhState,mhKeys:P.mh?Object.keys(P.mh):null,near:P.mh&&P.mh.near?d(P.mh.near.root):null,far:P.mh&&P.mh.far?d(P.mh.far.root):null})})()`)); } }
} finally { c.close(); process.exit(0); }
