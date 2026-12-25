// the dream world's shapes as the page holds them, summed per shape, against sums taken from the files before slimming
import { open, up, sleep } from '/Users/cgair/Claude/Portfolio/Tennix/v2/dream/build/page/tools/cdp.mjs';
import { readFileSync } from 'node:fs';
const ref = JSON.parse(readFileSync('/Users/cgair/Claude/Portfolio/Tennix/v2/dream/build/ship/ref_sums.json', 'utf8'));
const c = await open({ port: 9577, w: 1200, h: 700 });
try {
  await up(c, process.env.URL || 'http://localhost:4195/v2/dreamy.html', 4000);
  const got = JSON.parse(await c.ev(`(()=>{const P=window.__paint,g=P.scene.getObjectByName('dream'),seen=new Set(),o=[];g.traverse((m)=>{if(!m.isMesh||!m.geometry||!m.geometry.index||seen.has(m.geometry.uuid))return;seen.add(m.geometry.uuid);const G=m.geometry,I=G.index.array,p=G.attributes.position.array,col=G.attributes.color&&G.attributes.color.array;let x=0,y=0,z=0,s2=0,r=0,gg=0,b=0;for(let k=0;k<I.length;k++){const i=I[k]*3,a=p[i],bb=p[i+1],cc=p[i+2];x+=a;y+=bb;z+=cc;s2+=a*a+bb*bb+cc*cc;if(col){r+=col[i];gg+=col[i+1];b+=col[i+2];}}o.push({n:I.length,s:[x,y,z],s2,col:col?[r,gg,b]:null,normal:!!G.attributes.normal,kind:m.material&&m.material.type});});return JSON.stringify({state:P.dream&&P.dream.state,o})})()`));
  let ok = 0, bad = []; const close = (a, b) => Math.abs(a - b) <= 1e-6 * Math.max(1, Math.abs(a), Math.abs(b));
  for (const r of ref) { const hit = got.o.find((g) => g.n === r.n && close(g.s2, r.s2) && r.s.every((v, k) => close(v, g.s[k])) && (r.col ? g.col && r.col.every((v, k) => v === g.col[k]) : true)); if (hit) ok++; else bad.push(r.f + ' n=' + r.n); }
  console.log('dream', got.state, 'shapes in page', got.o.length, 'reference meshes', ref.length, 'matched', ok, 'not matched', bad);
  console.log('without normals', got.o.filter((g) => !g.normal).length, 'of which not MeshBasicMaterial', got.o.filter((g) => !g.normal && g.kind !== 'MeshBasicMaterial').map((g) => g.kind));
  console.log('errors', c.errs.slice(0, 5));
} finally { c.close(); process.exit(0); }
