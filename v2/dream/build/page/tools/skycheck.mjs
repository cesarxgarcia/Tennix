// Is the sky looked up the way the page draws it? For points of the sky on screen, the colour dream.js's formula reads
// from the sky picture (with the page's turn, and with the opposite turn for contrast) is set beside the pixel on screen.
import { open, up, sleep, LIVE } from './cdp.mjs';
import { writeFileSync } from 'node:fs';
const c = await open({ port: +(process.env.PORT || 9522) }); await up(c, 'http://localhost:4195/v2/?paint&court=new&bare&lens=2', 4000);
await c.ev(`(()=>{const P=window.__paint;P.clock.s=40/60;const g=P.scene.children.find((o)=>o.isGroup&&o.children.some((k)=>k.isInstancedMesh)&&o.children.some((k)=>k.isMesh&&k.material&&k.material.alphaMap&&k.geometry.type==='PlaneGeometry'));if(g)g.visible=false;if(P.ball)P.ball.visible=false;})()`); await sleep(800);
const r = await c.ev(`(async()=>{const T=await import('three');const P=window.__paint,cam=P.cam,sc=P.scene,img=sc.background.image,cv=document.createElement('canvas');cv.width=img.width;cv.height=img.height;const g=cv.getContext('2d');g.drawImage(img,0,0);
  const R=P.renderer.domElement.getBoundingClientRect(),out=[];cam.updateMatrixWorld();
  const rot=(sgn)=>{const e=sc.backgroundRotation.clone();e.x*=sgn;e.y*=sgn;e.z*=sgn;return new T.Matrix3().setFromMatrix4(new T.Matrix4().makeRotationFromEuler(e))};const A=rot(-1),B=rot(1);
  const at=(d,M)=>{const q=d.clone().applyMatrix3(M),u=Math.atan2(q.z,q.x)/(2*Math.PI)+0.5,v=Math.asin(q.y)/Math.PI+0.5,p=g.getImageData(Math.min(img.width-1,Math.floor(u*img.width)),Math.min(img.height-1,Math.floor((1-v)*img.height)),1,1).data;return [p[0],p[1],p[2]]};
  for(let j=0;j<8;j++)for(let i=0;i<16;i++){const nx=-0.9+1.8*i/15,ny=0.25+0.67*j/7,d=new T.Vector3(nx,ny,0.5).unproject(cam).sub(cam.position).normalize();out.push({x:Math.round(R.left+(nx*0.5+0.5)*R.width),y:Math.round(R.top+(1-(ny*0.5+0.5))*R.height),a:at(d,A),b:at(d,B)})}
  return JSON.stringify({pts:out,bgI:sc.backgroundIntensity,rot:sc.backgroundRotation.toArray()})})()`);
await c.shot(LIVE + 'proof/mirror/sky.jpg', 95); writeFileSync(LIVE + 'proof/mirror/sky.json', r); console.log(String(r).slice(0, 120), c.errs.slice(0, 3)); c.close(); process.exit(0);
