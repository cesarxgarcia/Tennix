// node loadprof.mjs <out.json> [mbps] : opens the live site cold, lists every download with sizes and times, and when the loop starts
import { open, sleep } from '/Users/cgair/Claude/Portfolio/Tennix/v2/dream/build/page/tools/cdp.mjs';
import { writeFileSync } from 'node:fs';
const out = process.argv[2], mbps = +(process.argv[3] || 0), URL_ = process.env.URL || 'https://cesarxgarcia.vercel.app/';
const c = await open({ port: 9575 + (mbps ? 1 : 0), w: 1600, h: 900, cache: true });
try {
  if (mbps) await c.send('Network.emulateNetworkConditions', { offline: false, latency: 40, downloadThroughput: mbps * 125000, uploadThroughput: 5 * 125000 });
  const t0 = Date.now(); await c.send('Page.navigate', { url: URL_ });
  let start = null, veil = null, dreamIn = null;
  for (let i = 0; i < 1800; i++) {
    const s = await c.ev(`(()=>{const f=document.getElementById('court'),w=f&&f.contentWindow,P=w&&w.__paint,v=document.getElementById('veil');return JSON.stringify({s:P&&P.clock?P.clock.s:-1,d:P&&P.dream?P.dream.state:'',v:v?v.className:'none',mh:P&&P.mhState})})()`);
    let j = {}; try { j = JSON.parse(s); } catch {}
    const t = Date.now() - t0; if (dreamIn === null && j.d === 'in') dreamIn = t; if (veil === null && /off/.test(j.v || '')) veil = t; if (start === null && j.s > 0.02) { start = t; }
    if (start !== null && t > start + 14000) break; await sleep(50);
  }
  const res = await c.ev(`(()=>{const o=[];const add=(w,tag)=>{const b=w.performance.timeOrigin-performance.timeOrigin;for(const e of w.performance.getEntriesByType('resource'))o.push({u:e.name,s:Math.round(e.startTime+b),e:Math.round(e.responseEnd+b),tr:e.transferSize,enc:e.encodedBodySize,dec:e.decodedBodySize,w:tag});};add(window,'top');const f=document.getElementById('court');if(f&&f.contentWindow)add(f.contentWindow,'court');return JSON.stringify(o)})()`);
  writeFileSync(out, JSON.stringify({ mbps, start, veil, dreamIn, res: JSON.parse(res) })); console.log('mbps', mbps, 'loop starts ms', start, 'veil off', veil, 'dream in', dreamIn, 'entries', JSON.parse(res).length, 'errors', c.errs.slice(0, 3));
} finally { c.close(); process.exit(0); }
