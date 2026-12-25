import { open, up, sleep } from './cdp.mjs';
const c = await open({ port: 9562, w: 2000, h: 1125 });
try {
  await up(c, 'http://localhost:4195/v2/dreamy.html', 5000);
  console.log(await c.ev(`(async()=>{const P=window.__paint;for(let i=0;i<200&&!(P.dream&&P.mhState!=='loading');i++)await new Promise(r=>setTimeout(r,50));await P.dream.ready;await new Promise(r=>setTimeout(r,1200));
   P.clock.s=${process.env.T||2.62};await new Promise(r=>setTimeout(r,600));
   let T; try{T=await import('three')}catch(e){return 'no three: '+e.message}
   const rc=new T.Raycaster(),out=[];const W=innerWidth,H=innerHeight;
   const ids=new Map(Object.entries(P.dream.assets).map(([k,a])=>[a.holder,k]));const name=o=>{for(let p=o;p;p=p.parent){if(ids.has(p))return 'DREAM:'+ids.get(p)+'/'+(o.material&&o.material.name||'')}const a=[];for(let p=o;p;p=p.parent)a.push(p.name||p.type);return a.slice(0,4).join('<')+'/'+(o.material&&(o.material.name||o.material.type))};
   for(const [x,y] of JSON.parse('${process.env.PTS}')){rc.setFromCamera(new T.Vector2(x/W*2-1,-(y/H*2-1)),P.cam);
     const hs=rc.intersectObjects(P.scene.children,true).filter(h=>{if(!h.object.isMesh||h.distance<5)return false;for(let p=h.object;p;p=p.parent)if(!p.visible)return false;return true});
     out.push(x+','+y+': '+hs.slice(0,2).map(h=>name(h.object)+' @'+h.point.toArray().map(v=>v.toFixed(1)).join(',')+' d'+h.distance.toFixed(0)+(h.object.material&&h.object.material.transparent?' T':'')).join('  |  '))}
   return 'cam '+P.cam.position.toArray().map(v=>v.toFixed(2))+'\\n'+out.join('\\n')})()`));
  console.log('errors', c.errs.slice(0,4));
} finally { c.close(); process.exit(0); }
