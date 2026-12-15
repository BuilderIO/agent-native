import { chromium } from '@playwright/test';
const b = await chromium.connectOverCDP('http://127.0.0.1:9222');
const page = b.contexts()[0].pages()[0];
await page.bringToFront();
const errs: string[] = [], bad: string[] = [];
page.on('console', m => { if (m.type()==='error') errs.push(m.text()); });
page.on('pageerror', e => errs.push('PAGEERROR '+e.message));
page.on('response', r => { if (r.status()>=400) bad.push(r.status()+' '+r.url()); });
const r = await page.request.post('http://127.0.0.1:8080/analytics/_agent-native/auth/local-dev');
const rs = r.status(); const rb = (await r.text()).slice(0,200);
await page.goto('http://127.0.0.1:8080/analytics/data-sources', {waitUntil:'load', timeout:30000}).catch(e=>errs.push('goto '+e.message));
await page.waitForTimeout(6000);
const body = await page.evaluate(()=>document.body.innerText);
const idx = body.indexOf('Google Sheets');
console.log(JSON.stringify({url:page.url(), login:[rs,rb],
 own: body.includes('your own Google account'),
 shared: body.includes('Shared integration'),
 snippet: idx>=0? body.slice(Math.max(0,idx-150), idx+500):body.slice(0,800),
 errs, bad}, null, 1));
process.exit(0);
