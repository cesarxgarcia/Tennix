// Shoots the dreamy landing (landing/dreamy.html) at given seconds of the whole thing (the playhead's own seconds).
//   OUT=/abs/dir/ TS=0.5,3,6 [TAG=] [W= H=] [URL=] node land.mjs
import { open, up, sleep } from './cdp.mjs';
const E = process.env, URL_ = E.URL || 'http://localhost:4195/landing/dreamy.html?tune', OUT = E.OUT || '';
const c = await open({ port: +(E.PORT || 9562), w: +(E.W || 2000), h: +(E.H || 1125) });
try {
  await c.send('Page.navigate', { url: URL_ }); await sleep(3000);
  console.log('landing', await c.ev(`(async()=>{for(let i=0;i<400;i++){const L=window.__landing,P=L&&L.paint&&L.paint();if(L&&L.clock&&P&&P.dream&&P.dream.state==='in')break;await new Promise(r=>setTimeout(r,50));}
    const L=window.__landing,P=L&&L.paint&&L.paint();if(!L||!L.clock)return 'no landing clock';await new Promise(r=>setTimeout(r,1500));
    return JSON.stringify({total:L.total,loopL:L.clock.L,bounceS:L.clock.bounceS,dream:P&&P.dream&&P.dream.state,mh:P&&P.mhState,src:document.getElementById('court').src,walkers:P&&P.mh?P.mh.walkers.filter(w=>w.root.parent).length:null})})()`));
  if (OUT) for (const t of (E.TS || '1').split(',').filter(Boolean).map(Number)) { await c.ev(`window.__landing.seek(${t})`); await sleep(900); await c.shot(OUT + (E.TAG || 'L') + t.toFixed(2).padStart(5, '0') + '.jpg'); }
  console.log('errors', c.errs.slice(0, 8));
} finally { c.close(); process.exit(0); }
