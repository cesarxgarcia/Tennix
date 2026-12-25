// One question to the running page: EXPR is evaluated after the page is up.  EXPR='…' PORT=9522 node q.mjs
import { open, up } from './cdp.mjs';
const c = await open({ port: +(process.env.PORT || 9522) }); await up(c, process.env.URL || 'http://localhost:4195/v2/?paint&court=new&bare', +(process.env.SETTLE || 5000));
console.log(await c.ev(process.env.EXPR)); console.log('errors', c.errs.slice(0, 5)); c.close(); process.exit(0);
