// what is on show in the dreamy page (every mesh that is visible with all its parents), with or without a blocked file:  BLOCK=trees.bin node vis.mjs out.json
import { open, up, sleep } from '/Users/cgair/Claude/Portfolio/Tennix/v2/dream/build/page/tools/cdp.mjs';
import { writeFileSync } from 'node:fs';
const c = await open({ port: 9578, w: 1200, h: 700 });
try {
  if (process.env.BLOCK) await c.send('Network.setBlockedURLs', { urls: process.env.BLOCK.split(',').map((s) => '*' + s + '*') });
  await up(c, 'http://localhost:4195/v2/dreamy.html', 5000);
  const out = {};
  for (const t of [0.3, 1.2, 2.6, 4.5, 9]) { await c.ev(`(()=>{const P=window.__paint;P.clock.s=${t};})()`); await sleep(700);
    out[t] = JSON.parse(await c.ev(`(()=>{const P=window.__paint,o=[];P.scene.traverse((m)=>{if(!(m.isMesh||m.isPoints||m.isLine)||!m.geometry)return;let v=true;for(let q=m;q;q=q.parent)if(!q.visible){v=false;break;}if(!v)return;const n=m.geometry.index?m.geometry.index.count:(m.geometry.attributes.position?m.geometry.attributes.position.count:0);o.push(n*(m.isInstancedMesh?m.count:1));});o.sort((a,b)=>a-b);return JSON.stringify({meshes:o.length,sum:o.reduce((a,b)=>a+b,0),list:o})})()`)); }
  writeFileSync(process.argv[2], JSON.stringify(out)); console.log(process.env.BLOCK || 'plain', Object.entries(out).map(([t, v]) => t + ':' + v.meshes + '/' + v.sum).join('  '), 'errors', c.errs.slice(0, 4), 'warn-ish logs', c.logs.filter((l) => /trees/.test(l)).slice(0, 2));
} finally { c.close(); process.exit(0); }
