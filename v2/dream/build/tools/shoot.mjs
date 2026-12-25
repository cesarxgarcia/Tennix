// node see.mjs <out.png> [js to run after the film player is up] : the catalog page's Film player, as a picture
import { spawn } from 'node:child_process';
import { writeFileSync, readFileSync, rmSync } from 'node:fs';
const S = '/private/tmp/claude-501/s/871175872534/scratchpad/', PORT = +(process.env.PORT || 9345), prof = S + 'hl/prof_cat' + PORT; try { rmSync(prof, { recursive: true, force: true }); } catch {}
const chrome = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', '--remote-debugging-port=' + PORT, '--user-data-dir=' + prof, '--no-first-run', '--use-angle=metal', '--enable-gpu', 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let tabs; for (let i = 0; i < 60; i++) { try { tabs = await (await fetch('http://127.0.0.1:' + PORT + '/json')).json(); break; } catch { await sleep(250); } }
const ws = new WebSocket(tabs.find((t) => t.type === 'page').webSocketDebuggerUrl); await new Promise((r) => ws.onopen = r);
let id = 0; const pend = {}, errs = [];
const send = (method, params = {}) => new Promise((r) => { const i = ++id; pend[i] = r; ws.send(JSON.stringify({ id: i, method, params })); });
ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && pend[d.id]) { pend[d.id](d); delete pend[d.id]; }
  else if (d.method === 'Runtime.exceptionThrown') errs.push(JSON.stringify(d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text).slice(0, 300));
  else if (d.method === 'Runtime.consoleAPICalled' && d.params.type === 'error') errs.push(d.params.args.map((a) => a.value || a.description).join(' ').slice(0, 300)); };
const ev = async (expr) => { const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true }); return r.result.exceptionDetails ? 'ERR ' + JSON.stringify(r.result.exceptionDetails.exception?.description || r.result.exceptionDetails).slice(0, 500) : r.result.result.value; };
process.on('uncaughtException', (e) => { console.log('FAILED', e.message); chrome.kill(); process.exit(1); }); process.on('unhandledRejection', (e) => { console.log('FAILED', e && e.message); chrome.kill(); process.exit(1); });
await send('Runtime.enable'); await send('Page.enable'); await send('Emulation.setDeviceMetricsOverride', { width: +(process.env.W || 1400), height: +(process.env.H || 900), deviceScaleFactor: 1, mobile: false });
await send('Page.navigate', { url: process.env.URL });
const O = process.env.OUT;
const shot = async (n) => { const r = await send('Page.captureScreenshot', { format: 'jpeg', quality: 90 }); writeFileSync(O + n + '.jpg', Buffer.from(r.result.data, 'base64')); };
let st = ''; for (let i = 0; i < 300; i++) { st = await ev(`window.__paint ? window.__paint.mhState + ' ' + !!window.__paint.ready : 'no'`); if (/^(in|none|off) true/.test(st)) break; await sleep(100); }
if (!/true$/.test(st)) { console.log('NOT UP (the server sometimes drops a file: run again)', st, errs.slice(0, 3)); ws.close(); chrome.kill(); process.exit(2); }
await sleep(+(process.env.SETTLE || 6000));
if (process.env.PRE) console.log('pre', await ev(process.env.PRE));
const fs = (process.env.FS || '0,10,17,40,120,166,205,266').split(',').map(Number);
for (const f of fs) { await ev(`(()=>{window.__paint.clock.s=${f}/60;})()`); await sleep(700); await shot('F' + String(f).padStart(3, '0')); }
if (process.env.MS) console.log('ms a frame', await ev(`(async()=>{const P=window.__paint;const run=async(s)=>{P.clock.s=s;let n=0;const t0=performance.now();while(performance.now()-t0<1500){await new Promise(r=>requestAnimationFrame(r));n++}return (1500/n).toFixed(1)};return 'f10 '+await run(10/60)+' f150 '+await run(150/60)+' f266 '+await run(266/60)})()`));
if (process.env.POST) console.log('post', await ev(process.env.POST));
console.log('errors', errs.slice(0, 8)); ws.close(); chrome.kill(); process.exit(0);
