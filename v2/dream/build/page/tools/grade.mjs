// The page's whole colour transfer, measured: a flat patch drawn the way the far picture is (unlit, colour as in the file, no fog) goes through the
// page's tone curve and grade; the middle of the screen is read back. 17 x 17 x 17 file colours -> live/out/backdrop_grade.json.
//   PORT=9523 node grade.mjs            env: N (levels a channel, default 17), URL
import { open, up } from './cdp.mjs'; import { writeFileSync } from 'fs';
const E = process.env, N = +(E.N || 17), URL_ = E.URL || 'http://localhost:4195/v2/?paint&court=new&bare';
const c = await open({ port: +(E.PORT || 9523) }); await up(c, URL_, 5000);
console.log('setup', await c.ev(`(async()=>{const T=await import('three'),P=window.__paint;P.clock.s=40/60;await new Promise(r=>requestAnimationFrame(r));await new Promise(r=>requestAnimationFrame(r));
  const m=new T.Mesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({color:0x808080,toneMapped:false,fog:false}));const d=2,h=2*d*Math.tan(P.cam.fov*Math.PI/360)*0.6;m.scale.set(h,h,1);m.matrixAutoUpdate=false;m.frustumCulled=false;
  P.cam.updateMatrixWorld();m.matrix.copy(P.cam.matrixWorld).multiply(new T.Matrix4().makeTranslation(0,0,-d)).scale(new T.Vector3(h,h,1));m.matrixWorld.copy(m.matrix);m.matrixWorldAutoUpdate=false;P.scene.add(m);window.__gm=m;window.__T=T;
  const cv=document.createElement('canvas');cv.width=cv.height=64;window.__g=cv.getContext('2d',{willReadFrequently:true});const el=P.renderer.domElement;
  window.__read=async(r,g,b)=>{m.material.color.setRGB(r/255,g/255,b/255,T.SRGBColorSpace);const s=[0,0,0];let n=0;for(let k=0;k<2;k++){await new Promise(q=>requestAnimationFrame(q));await new Promise(q=>requestAnimationFrame(q));
    window.__g.drawImage(el,el.width/2-32,el.height/2-32,64,64,0,0,64,64);const d=window.__g.getImageData(0,0,64,64).data;for(let i=0;i<d.length;i+=4){s[0]+=d[i];s[1]+=d[i+1];s[2]+=d[i+2];n++}}return s.map(v=>+(v/n).toFixed(2))};
  const L=P.setLook({});return JSON.stringify({canvas:[el.width,el.height],tm:P.renderer.toneMapping,exp:P.renderer.toneMappingExposure,look:{curve:L.curve,exp:L.exp,sky:L.sky,bg:L.bg,grade:L.grade},lensLevel:P.lens&&P.lens.level})})()`));
const lv = Array.from({ length: N }, (_, i) => Math.round(i * 255 / (N - 1))), out = [];
for (const r of lv) { const row = await c.ev(`(async()=>{const o=[];for(const g of ${JSON.stringify(lv)})for(const b of ${JSON.stringify(lv)})o.push(await window.__read(${r},g,b));return JSON.stringify(o)})()`); out.push(JSON.parse(row)); }
// repeatability and the grey ramp
const again = JSON.parse(await c.ev(`(async()=>{const o=[];for(const v of [[105,141,165],[61,86,96],[103,139,163],[128,128,128],[255,255,255],[0,0,0]])o.push([v,await window.__read(...v)]);return JSON.stringify(o)})()`));
writeFileSync('/Users/cgair/Claude/Portfolio/Tennix/v2/dream/build/page/backdrop_grade.json', JSON.stringify({ note: 'file colour (sRGB 0-255) -> screen colour (sRGB 0-255), measured in the page. screen[i][j][k] is for file colour (levels[i], levels[j], levels[k]) = (R, G, B).', levels: lv, screen: out.map((row) => { const o = []; for (let j = 0; j < N; j++) o.push(row.slice(j * N, j * N + N)); return o; }) }));
console.log('checks', JSON.stringify(again)); console.log('errors', c.errs.slice(0, 3)); c.close(); process.exit(0);
