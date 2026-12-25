// lit things: linear light leaving a surface -> screen value (the page's film curve AND grade), on a grey ramp and three leaf colours
import { open, up } from './cdp.mjs';
const c = await open({ port: +(process.env.PORT || 9523) }); await up(c, 'http://localhost:4195/v2/?paint&court=new&bare', 5000);
console.log(await c.ev(`(async()=>{const T=await import('three'),P=window.__paint;P.clock.s=40/60;await new Promise(r=>requestAnimationFrame(r));await new Promise(r=>requestAnimationFrame(r));
  const m=new T.Mesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({color:0x808080,toneMapped:true,fog:false}));const d=2,h=2*d*Math.tan(P.cam.fov*Math.PI/360)*0.6;m.matrixAutoUpdate=false;m.frustumCulled=false;
  P.cam.updateMatrixWorld();m.matrix.copy(P.cam.matrixWorld).multiply(new T.Matrix4().makeTranslation(0,0,-d)).scale(new T.Vector3(h,h,1));m.matrixWorld.copy(m.matrix);m.matrixWorldAutoUpdate=false;P.scene.add(m);
  const cv=document.createElement('canvas');cv.width=cv.height=64;const g=cv.getContext('2d',{willReadFrequently:true}),el=P.renderer.domElement;
  const read=async(r,gg,b)=>{m.material.color.setRGB(r,gg,b,T.LinearSRGBColorSpace);const s=[0,0,0];let n=0;for(let k=0;k<2;k++){await new Promise(q=>requestAnimationFrame(q));await new Promise(q=>requestAnimationFrame(q));
    g.drawImage(el,el.width/2-32,el.height/2-32,64,64,0,0,64,64);const d=g.getImageData(0,0,64,64).data;for(let i=0;i<d.length;i+=4){s[0]+=d[i];s[1]+=d[i+1];s[2]+=d[i+2];n++}}return s.map(v=>Math.round(v/n))};
  const o=[];for(const v of [0.003,0.006,0.01,0.015,0.02,0.03,0.04,0.06,0.08,0.12,0.18,0.3,0.5,0.8,1.2,2])o.push(v+' -> '+(await read(v,v,v)).join(','));
  for(const v of [[0.01,0.018,0.006],[0.02,0.035,0.012],[0.03,0.05,0.02],[0.04,0.07,0.025],[0.02,0.03,0.025],[0.03,0.045,0.04]])o.push(v.join(',')+' -> '+(await read(...v)).join(','));return o.join('\\n')})()`));
c.close(); process.exit(0);
