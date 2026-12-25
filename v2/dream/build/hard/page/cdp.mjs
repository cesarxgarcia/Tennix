// headless Chrome driven over its debugging port (the way dream/tools/shoot.mjs does it), as a small library
import { spawn } from 'node:child_process';
import { writeFileSync, rmSync } from 'node:fs';
export const LIVE = '/Users/cgair/Claude/Portfolio/Tennix/v2/dream/build/hard/page/';
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export async function open({ port = 9520, w = 1400, h = 900, cache = false } = {}) {
  const prof = LIVE + 'prof/p' + port; try { rmSync(prof, { recursive: true, force: true }); } catch {}
  const chrome = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', '--remote-debugging-port=' + port, '--user-data-dir=' + prof, '--no-first-run', '--use-angle=metal', '--enable-gpu', '--disable-gpu-vsync', '--disable-frame-rate-limit', 'about:blank'].filter((a) => process.env.VSYNC ? !/vsync|frame-rate/.test(a) : true), { stdio: 'ignore' });
  let tabs; for (let i = 0; i < 80; i++) { try { tabs = await (await fetch('http://127.0.0.1:' + port + '/json')).json(); break; } catch { await sleep(250); } }
  const ws = new WebSocket(tabs.find((t) => t.type === 'page').webSocketDebuggerUrl); await new Promise((r) => ws.onopen = r);
  let id = 0; const pend = {}, errs = [], net = {}, logs = [];
  const send = (method, params = {}) => new Promise((r) => { const i = ++id; pend[i] = r; ws.send(JSON.stringify({ id: i, method, params })); });
  ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && pend[d.id]) { pend[d.id](d); delete pend[d.id]; }
    else if (d.method === 'Runtime.exceptionThrown') errs.push(JSON.stringify(d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text).slice(0, 400));
    else if (d.method === 'Runtime.consoleAPICalled') { const t = d.params.args.map((a) => a.value ?? a.description).join(' ').slice(0, 400); if (d.params.type === 'error') errs.push(t); else logs.push(t); }
    else if (d.method === 'Network.responseReceived') net[d.params.requestId] = { url: d.params.response.url, t: d.params.timestamp };
    else if (d.method === 'Network.loadingFinished' && net[d.params.requestId]) { net[d.params.requestId].bytes = d.params.encodedDataLength; net[d.params.requestId].done = d.params.timestamp; } };
  const ev = async (expr) => { const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true }); return r.result.exceptionDetails ? 'ERR ' + JSON.stringify(r.result.exceptionDetails.exception?.description || r.result.exceptionDetails).slice(0, 900) : r.result.result.value; };
  await send('Runtime.enable'); await send('Page.enable'); await send('Network.enable'); await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false });
  if (!cache) await send('Network.setCacheDisabled', { cacheDisabled: true });
  const shot = async (path, q = 90) => { const r = await send('Page.captureScreenshot', { format: 'jpeg', quality: q }); writeFileSync(path, Buffer.from(r.result.data, 'base64')); };
  const close = () => { try { ws.close(); } catch {} chrome.kill(); };
  process.on('uncaughtException', (e) => { console.log('FAILED', e.message); chrome.kill(); process.exit(1); }); process.on('unhandledRejection', (e) => { console.log('FAILED', e && e.message); chrome.kill(); process.exit(1); });
  return { send, ev, shot, close, errs, net, logs, pid: chrome.pid };
}
// the page, up and settled: resolves 'in true' style state, or throws
export async function up(c, url, settle = 6000) {
  await c.send('Page.navigate', { url }); let st = '';
  for (let i = 0; i < 400; i++) { st = await c.ev(`window.__paint ? window.__paint.mhState + ' ' + !!window.__paint.ready : 'no'`); if (/^(in|none|off) true/.test(st)) break; await sleep(100); }
  if (!/true$/.test(st)) { console.log('NOT UP (the server sometimes drops a file: run again)', st, c.errs.slice(0, 3)); c.close(); process.exit(2); }
  await sleep(settle); return st;
}
