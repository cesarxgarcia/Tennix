// where the main thread's time goes on the live site from opening until the loop's clock moves
import { open, sleep } from '/Users/cgair/Claude/Portfolio/Tennix/v2/dream/build/page/tools/cdp.mjs';
const c = await open({ port: 9580, w: 1600, h: 900, cache: true });
try {
  await c.send('Profiler.enable'); await c.send('Profiler.setSamplingInterval', { interval: 500 }); await c.send('Profiler.start');
  const t0 = Date.now(); await c.send('Page.navigate', { url: process.env.URL || 'https://cesarxgarcia.vercel.app/' }); let st = null;
  for (let i = 0; i < 400; i++) { const s = await c.ev(`(()=>{const f=document.getElementById('court'),w=f&&f.contentWindow,P=w&&w.__paint;return P&&P.clock?P.clock.s:-1})()`); if (s > 0.02) { st = Date.now() - t0; break; } await sleep(50); }
  const r = await c.send('Profiler.stop'), pr = r.result.profile, self = {}, dt = pr.timeDeltas, byId = Object.fromEntries(pr.nodes.map((n) => [n.id, n]));
  pr.samples.forEach((id, i) => { const n = byId[id], f = n.callFrame, k = (f.functionName || '(anon)') + ' ' + (f.url || '').split('/').slice(-1)[0] + ':' + f.lineNumber; self[k] = (self[k] || 0) + (dt[i] || 0) / 1000; });
  const tot = Object.values(self).reduce((a, b) => a + b, 0); console.log('loop starts', st, 'ms; profiled', Math.round(tot), 'ms');
  for (const [k, v] of Object.entries(self).sort((a, b) => b[1] - a[1]).slice(0, 26)) console.log(String(Math.round(v)).padStart(6), 'ms ', k.slice(0, 90));
} finally { c.close(); process.exit(0); }
