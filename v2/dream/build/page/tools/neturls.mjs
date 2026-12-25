import { open, sleep } from './cdp.mjs';
const c = await open({ port: 9563, w: 1200, h: 700 });
try { await c.send('Page.navigate', { url: process.env.URL }); await sleep(9000);
  for (const r of Object.values(c.net)) if (/manifest|dream|more\.json|\.dpk/.test(r.url)) console.log(r.status || '', r.bytes, r.url.slice(0, 120));
  console.log(await c.ev(`JSON.stringify({ready:window.__paint&&window.__paint.ready,dream:window.__paint&&window.__paint.dream&&window.__paint.dream.state,base:document.baseURI,search:location.search})`)); console.log(c.errs.slice(0,4));
} finally { c.close(); process.exit(0); }
