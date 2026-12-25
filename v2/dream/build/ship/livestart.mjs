import { open, sleep } from '/Users/cgair/Claude/Portfolio/Tennix/v2/dream/build/page/tools/cdp.mjs';
const O = '/Users/cgair/Claude/Portfolio/Tennix/v2/dream/build/ship/shots/';
const c = await open({ port: 9574, w: 2000, h: 1125 });
try {
  const t0 = Date.now(); await c.send('Page.navigate', { url: 'https://cesarxgarcia.vercel.app/' });
  let t = null; for (let i = 0; i < 600; i++) { const k = await c.ev('document.documentElement.className'); const s = await c.ev(`(()=>{const w=document.getElementById('court')&&document.getElementById('court').contentWindow,P=w&&w.__paint;return P&&P.clock?P.clock.s:-1})()`); if (s > 0.02) { t = Date.now() - t0; console.log('clock', s); break; } await sleep(100); }
  console.log('ready after ms', t, await c.ev(`(()=>{const w=document.getElementById('court')&&document.getElementById('court').contentWindow,P=w&&w.__paint;return JSON.stringify({src:document.getElementById('court')&&document.getElementById('court').src,dream:P&&P.dream&&P.dream.state,mh:P&&P.mhState,s:P&&P.clock&&P.clock.s})})()`));
  
  console.log('errors', c.errs.slice(0, 6));
} finally { c.close(); process.exit(0); }
