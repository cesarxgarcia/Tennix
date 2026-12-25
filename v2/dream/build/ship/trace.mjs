// node see.mjs <out.png> [js to run after the film player is up] : the catalog page's Film player, as a picture
import { spawn } from 'node:child_process';
import { writeFileSync, readFileSync, rmSync } from 'node:fs';
const S = '/Users/cgair/Claude/Portfolio/Tennix/v2/dream/build/ship/', PORT = +(process.env.PORT || 9345), prof = '/Users/cgair/Claude/Portfolio/Tennix/v2/dream/build/ship/prof_cat' + PORT; try { rmSync(prof, { recursive: true, force: true }); } catch {}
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
await send('Runtime.enable'); await send('Page.enable'); await send('Emulation.setDeviceMetricsOverride', { width: 1400, height: 900, deviceScaleFactor: 1, mobile: false });
const urls = new Set(); const on0 = ws.onmessage;
ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.method === 'Network.requestWillBeSent') urls.add(d.params.request.url); else if (d.method === 'Target.attachedToTarget') { const sid = d.params.sessionId; ws.send(JSON.stringify({ id: ++id, sessionId: sid, method: 'Network.enable' })); ws.send(JSON.stringify({ id: ++id, sessionId: sid, method: 'Runtime.runIfWaitingForDebugger' })); } on0(m); };
await send('Network.enable');
await send('Page.navigate', { url: process.env.URL });
let ok = 0; for (let i = 0; i < 400; i++) { const k = await ev(`document.documentElement.className`); if (/ready/.test(k) && i > 60) { ok = 1; break; } await sleep(100); }
await sleep(18000);
const st = await ev(`(()=>{const w=document.getElementById('court').contentWindow;return JSON.stringify({cls:document.documentElement.className,mh:w.__paint&&w.__paint.mhState,walk:w.__paint&&w.__paint.mh&&w.__paint.mh.walkers.length})})()`);
writeFileSync(process.env.LIST, [...urls].join('\n')); console.log(ok, st, urls.size, 'errors', errs.slice(0, 5)); ws.close(); chrome.kill(); process.exit(0);
