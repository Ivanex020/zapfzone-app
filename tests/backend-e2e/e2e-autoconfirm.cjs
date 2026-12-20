// Registration when "Confirm email" is OFF in Supabase: sign-up returns a session at once.
// Needs mockauth.cjs started with AUTOCONFIRM=1 (see README).
const { chromium } = require('playwright'), { Client } = require('pg');
const APP = 'http://127.0.0.1:8765/zapfzone-app/', HOST = 'https://zztest.supabase.co';
const results = []; let failed = 0; const ok = (c, m) => { results.push((c ? 'PASS ' : 'FAIL ') + m); if (!c) failed++; };
const db = new Client({ connectionString: 'postgres://postgres:pgpw@127.0.0.1:5432/zz_e2e' });
(async () => {
  await db.connect();
  const key = (await (await fetch('http://127.0.0.1:9999/auth/v1/test/anon', { method: 'POST' })).json()).key;
  const browser = await chromium.launch(), errs = [];
  const c = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'de-DE' });
  await c.route('**/zz-config.js', r => r.fulfill({ contentType: 'application/javascript', body: 'window.ZZ_CONFIG={supabaseUrl:"' + HOST + '",supabaseKey:"' + key + '"};' }));
  const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'GET,POST,PATCH,PUT,DELETE,OPTIONS', 'access-control-expose-headers': '*' };
  await c.route(HOST + '/**', async r => {
    const req = r.request(); if (req.method() === 'OPTIONS') return r.fulfill({ status: 204, headers: cors });
    const u = new URL(req.url()); const target = u.pathname.startsWith('/rest/v1') ? 'http://127.0.0.1:3000' + u.pathname.slice(8) + u.search : 'http://127.0.0.1:9999' + u.pathname + u.search;
    const h = Object.assign({}, req.headers()); delete h.host;
    try { const resp = await r.fetch({ url: target, headers: h }); return r.fulfill({ response: resp, headers: Object.assign({}, resp.headers(), cors) }); } catch (e) { return r.abort(); }
  });
  const p = await c.newPage();
  p.on('pageerror', e => errs.push(e.message));
  p.on('console', m => { if (m.type() === 'error' && !/live\.json|404|status of 4/.test(m.text())) errs.push(m.text()); });
  const mail = 'freundin-' + Date.now().toString(36) + '@example.test';
  async function register(email) {
    await p.click('#obReg'); await p.waitForSelector('#auFirst');
    await p.fill('#auFirst', 'Anna'); await p.fill('#auMail', email); await p.fill('#auPw', 'test26'); await p.fill('#auPw2', 'test26');
    await p.check('#auAge'); await p.check('#auTerms'); await p.click('#auGo');
  }
  await p.goto(APP); await p.waitForTimeout(3300);
  await register(mail);
  await p.waitForFunction(() => window.ZZB && ZZB.signedIn() && ZZB.data, null, { timeout: 10000 }).catch(() => {});
  await p.waitForTimeout(800);
  ok(await p.evaluate(() => ZZB.signedIn()), 'sign-up without e-mail confirmation signs in at once');
  ok(await p.isVisible('#app') && await p.isHidden('#onb'), 'app opens right after registration (no "check your e-mail" screen)');
  ok(!(await p.isVisible('#auResend')), 'no confirmation screen shown');
  const row = (await db.query('select p.first_name, z.member_no from auth.users u join profiles p on p.id=u.id join zclub_accounts z on z.user_id=u.id where u.email=$1', [mail])).rows[0];
  ok(row && row.first_name === 'Anna', 'profile created on server');
  ok(row && await p.evaluate(m => S.memberId === m && S.name === 'Anna', row.member_no), 'app uses server member number and name');
  await p.reload(); await p.waitForTimeout(3500);
  ok(await p.evaluate(() => ZZB.signedIn()) && await p.isVisible('#app'), 'still signed in after reload');
  // same address again from a fresh device
  await p.evaluate(() => { localStorage.clear(); }); await p.reload(); await p.waitForTimeout(3500);
  await register(mail); await p.waitForTimeout(1500);
  ok(/schon ein Konto|bereits/i.test(await p.textContent('#auErr')), 'existing address shows a clear message: ' + (await p.textContent('#auErr')));
  ok(errs.length === 0, 'no JS errors ' + errs.join(' | '));
  await browser.close(); await db.end();
  console.log(results.join('\n')); console.log((results.length - failed) + '/' + results.length + ' passed'); process.exit(failed ? 1 : 0);
})().catch(e => { console.error(e); console.log(results.join('\n')); process.exit(1); });
