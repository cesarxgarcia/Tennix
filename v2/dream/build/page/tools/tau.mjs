import { open, up } from './cdp.mjs'; import fs from 'fs';
const c = await open({ port: 9565, w: 1200, h: 700 });
try { await up(c, 'http://localhost:4195/v2/?paint&court=new&bare', 3000);
  const r = await c.ev(`(()=>{const P=window.__paint,o=[];for(let f=0;f<=270;f++)o.push(+P.clock.of(f/60).toFixed(4));return JSON.stringify({L:P.clock.L,S1:P.clock.S1,tau:o})})()`);
  fs.writeFileSync('/private/tmp/claude-501/s/871175872534/scratchpad/sprint/tau.json', r); const d = JSON.parse(r); console.log(d.L, d.S1, [0,6,17,18,30,52,62,80,105,115,127,150,180,209,240,266].map(f=>f+':'+d.tau[f]).join('  '));
} finally { c.close(); process.exit(0); }
