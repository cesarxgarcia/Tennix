// node tools/cams.mjs : reads the loop's real camera (and ball, players, walkers, sun, today's props) from the running page, frame by frame
import { spawn } from 'node:child_process';
import { writeFileSync, rmSync, mkdirSync } from 'node:fs';
const HERE = '/Users/cgair/Claude/Portfolio/Tennix/v2/dream/build/layout/', PORT = +(process.env.PORT || 9510), prof = HERE + 'tmp/prof' + PORT; try { rmSync(prof, { recursive: true, force: true }); } catch {}
mkdirSync(HERE + 'tmp', { recursive: true });
const chrome = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', '--remote-debugging-port=' + PORT, '--user-data-dir=' + prof, '--no-first-run', '--use-angle=metal', '--enable-gpu', 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let tabs; for (let i = 0; i < 60; i++) { try { tabs = await (await fetch('http://127.0.0.1:' + PORT + '/json')).json(); break; } catch { await sleep(250); } }
const ws = new WebSocket(tabs.find((t) => t.type === 'page').webSocketDebuggerUrl); await new Promise((r) => ws.onopen = r);
let id = 0; const pend = {}, errs = [];
const send = (method, params = {}) => new Promise((r) => { const i = ++id; pend[i] = r; ws.send(JSON.stringify({ id: i, method, params })); });
ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && pend[d.id]) { pend[d.id](d); delete pend[d.id]; }
  else if (d.method === 'Runtime.exceptionThrown') errs.push(JSON.stringify(d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text).slice(0, 300)); };
const ev = async (expr) => { const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true }); return r.result.exceptionDetails ? 'ERR ' + JSON.stringify(r.result.exceptionDetails.exception?.description || r.result.exceptionDetails).slice(0, 800) : r.result.result.value; };
const die = (c, ...a) => { console.log(...a); try { ws.close(); } catch {} chrome.kill(); process.exit(c); };
process.on('uncaughtException', (e) => die(1, 'FAILED', e.message)); process.on('unhandledRejection', (e) => die(1, 'FAILED', e && e.message));
await send('Runtime.enable'); await send('Page.enable'); await send('Emulation.setDeviceMetricsOverride', { width: 1400, height: 900, deviceScaleFactor: 1, mobile: false });
await send('Page.navigate', { url: process.env.URL || 'http://localhost:4195/v2/?paint&court=new&bare' });
let st = ''; for (let i = 0; i < 300; i++) { st = await ev(`window.__paint ? window.__paint.mhState + ' ' + !!window.__paint.ready : 'no'`); if (/^(in|none|off) true/.test(st)) break; await sleep(100); }
if (!/true$/.test(st)) die(2, 'NOT UP', st, errs.slice(0, 3));
await sleep(7000);
// wait for the walkers too
for (let i = 0; i < 100; i++) { const n = await ev(`window.__paint.mh ? window.__paint.mh.walkers.length : -1`); if (n === 3) break; await sleep(200); }
const out = await ev(`(async()=>{ const P=window.__paint, T=P.cam.constructor, V=P.cam.position.constructor; const r=(v,n=5)=>+v.toFixed(n), arr=(a,n=5)=>Array.from(a,(v)=>r(v,n));
  const v=new V(), frames=[]; const mh=P.mh;
  for(let f=0;f<=266;f++){ P.clock.s=f/60; window.__paintTick(0); const c=P.cam; c.updateMatrixWorld(true);
    const o={f, pos:arr(c.position.toArray()), quat:arr(c.quaternion.toArray(),6), fov:r(c.fov,4), aspect:r(c.aspect,5), near:c.near, far:c.far, mw:arr(c.matrixWorld.elements,6), proj:arr(c.projectionMatrix.elements,6)};
    P.ball.getWorldPosition(v); o.ball=arr(v.toArray(),4); o.ballVis=!!P.ball.visible;
    if(mh){ o.nearVis=!!mh.near.root.visible; o.farVis=!!mh.far.root.visible; mh.near.pose(f); o.near=arr(mh.near.hip(v).toArray(),4); mh.far.pose(f); o.far=arr(mh.far.hip(v).toArray(),4);
      o.walkVis=mh.walkers.map(w=>!!w.root.visible); }
    o.t=r(P.clock.at(f/60).t,5); frames.push(o); }
  // walkers: their hips for every loop frame and on past the end (every 6th frame for 40 s)
  const walkers=[]; if(mh) for(const w of mh.walkers){ const a=[]; for(let f=100;f<=266+2400;f+=(f<266?1:6)){ w.pose(f); a.push([f,...arr(w.hip(v).toArray(),3)]); } walkers.push({f0:w.J.f0,nf:w.J.nf,cyc:w.J.cyc,path:a}); }
  P.clock.s=266/60; window.__paintTick(0);
  const sunDir=P.sun.position.clone().sub(P.sun.target.position).normalize();
  // what stands in the scene today: every top-level thing and the props, with its box
  const B3=new (P.scene.children[0].geometry?.boundingBox?.constructor||Object)();
  const things=[]; const box=(o)=>{ let mn=[1e9,1e9,1e9],mx=[-1e9,-1e9,-1e9],n=0; o.updateMatrixWorld(true); o.traverse((m)=>{ if(!m.isMesh||!m.visible||!m.geometry) return; const g=m.geometry; if(!g.boundingBox) g.computeBoundingBox(); const b=g.boundingBox; if(!b||!isFinite(b.min.x)) return; for(const x of [b.min.x,b.max.x]) for(const y of [b.min.y,b.max.y]) for(const z of [b.min.z,b.max.z]){ v.set(x,y,z).applyMatrix4(m.matrixWorld); const q=v.toArray(); for(let k=0;k<3;k++){ mn[k]=Math.min(mn[k],q[k]); mx[k]=Math.max(mx[k],q[k]); } } n++; }); return n?{min:arr(mn,2),max:arr(mx,2),meshes:n}:null; };
  const walk=(o,d,path)=>{ if(d>2) return; o.children.forEach((c,i)=>{ const b=box(c); if(b) things.push({path:path+'/'+i+(c.name?':'+c.name:''),type:c.type,vis:c.visible,inst:c.isInstancedMesh?c.count:0,pos:arr(c.getWorldPosition(v).toArray(),2),box:b}); if(c.children.length&&!c.isMesh) walk(c,d+1,path+'/'+i); }); };
  walk(P.scene,0,'');
  return JSON.stringify({ L:P.clock.L, S1:P.clock.S1, bounceS:P.clock.bounceS, sunDir:arr(sunDir.toArray(),5), sunPos:arr(P.sun.position.toArray(),3), light:P.P.light, club:P.P.club, props:P.P.props, mhState:P.mhState, mhLast:mh&&mh.last, mhWalk:mh&&mh.walk, canvas:[P.renderer.domElement.width,P.renderer.domElement.height], frames, walkers, things }); })()`);
if (typeof out !== 'string' || out.startsWith('ERR')) die(1, 'EVAL FAILED', String(out).slice(0, 1500));
writeFileSync(HERE + 'cams_raw.json', out);
// where the picture sits in the 1400x900 screenshot (for the check against the base frames)
console.log('canvas rect', await ev(`JSON.stringify((()=>{const r=window.__paint.renderer.domElement.getBoundingClientRect();return [r.left,r.top,r.width,r.height]})())`));
console.log('bytes', out.length, 'errors', errs.slice(0, 5)); die(0, 'ok');
