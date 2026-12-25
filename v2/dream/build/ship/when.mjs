// when each thing is true on the live site, cold: the loop's code up, players in, world in, ready, the clock moving
import { open, sleep } from '/Users/cgair/Claude/Portfolio/Tennix/v2/dream/build/page/tools/cdp.mjs';
const c = await open({ port: 9579, w: 1600, h: 900, cache: true });
try {
  const t0 = Date.now(); await c.send('Page.navigate', { url: process.env.URL || 'https://cesarxgarcia.vercel.app/' }); const seen = {};
  for (let i = 0; i < 400; i++) { const s = await c.ev(`(()=>{const f=document.getElementById('court'),w=f&&f.contentWindow,P=w&&w.__paint;return JSON.stringify({paint:!!P,scene:!!(P&&P.scene),mh:P&&P.mhState==='in',dream:!!(P&&P.dream&&P.dream.state==='in'),ready:!!(P&&P.ready),cls:document.documentElement.className,clock:!!(P&&P.clock&&P.clock.s>0.02)})})()`);
    let j = {}; try { j = JSON.parse(s); } catch {} const t = Date.now() - t0; for (const k of ['paint', 'scene', 'mh', 'dream', 'ready', 'clock']) if (j[k] && !(k in seen)) seen[k] = t; if (j.cls && !seen['cls ' + j.cls]) seen['cls ' + j.cls] = t; if (seen.clock && t > seen.clock + 500) break; await sleep(25); }
  console.log(JSON.stringify(seen));
} finally { c.close(); process.exit(0); }
