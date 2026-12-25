import { open, up } from './cdp.mjs';
const c = await open({ port: 9563, w: 800, h: 450 });
try { await up(c, 'http://localhost:4195/v2/dreamy.html', 4000);
  console.log(await c.ev(`(()=>{const P=window.__paint;const o={};for(const k of Object.keys(P)){const v=P[k];o[k]=typeof v==='object'&&v?('{'+Object.keys(v).slice(0,14).join(',')+'}'):typeof v};return JSON.stringify(o)})()`));
} finally { c.close(); process.exit(0); }
