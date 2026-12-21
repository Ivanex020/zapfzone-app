// End-to-end test: real supabase-js in the app against local PostgREST + Postgres (RLS) + auth mock.
const { chromium } = require('playwright'), { Client } = require('pg');
const APP = 'http://127.0.0.1:8765/zapfzone-app/', HOST = 'https://zztest.supabase.co';
const results = []; let failed = 0;
function ok(c, m) { results.push((c ? 'PASS ' : 'FAIL ') + m); if (!c) failed++; }
const db = new Client({ connectionString: 'postgres://postgres:pgpw@127.0.0.1:5432/zz_e2e' });
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function anonKey() { const r = await fetch('http://127.0.0.1:9999/auth/v1/test/anon', { method: 'POST' }); return (await r.json()).key; }
async function ctx(browser, key, errs, name) {
  const c = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'de-DE' });
  await c.route('**/zz-config.js', r => r.fulfill({ contentType: 'application/javascript', body: 'window.ZZ_CONFIG={supabaseUrl:"' + HOST + '",supabaseKey:"' + key + '"};' }));
  const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'GET,POST,PATCH,PUT,DELETE,OPTIONS', 'access-control-expose-headers': '*' };
  await c.route(HOST + '/**', async r => {
    const req = r.request(); if (req.method() === 'OPTIONS') return r.fulfill({ status: 204, headers: cors });
    const u = new URL(req.url()); let target;
    if (u.pathname.startsWith('/rest/v1')) target = 'http://127.0.0.1:3000' + u.pathname.slice(8) + u.search; else target = 'http://127.0.0.1:9999' + u.pathname + u.search;
    const h = Object.assign({}, req.headers()); delete h['host'];
    try { const resp = await r.fetch({ url: target, headers: h }); return r.fulfill({ response: resp, headers: Object.assign({}, resp.headers(), cors) }); }
    catch (e) { return r.abort(); }
  });
  const p = await c.newPage();
  p.on('pageerror', e => errs.push(name + ' pageerror: ' + e.message));
  p.on('console', m => { if (m.type() === 'error' && !/live\.json|404|status of 40[03]/.test(m.text())) errs.push(name + ' console: ' + m.text()); });
  p.on('dialog', d => d.accept(d.type() === 'prompt' ? 'LÖSCHEN' : undefined));
  return { c, p };
}
(async () => {
  await db.connect();
  const key = await anonKey(), errs = [];
  const browser = await chromium.launch();
  const A = await ctx(browser, key, errs, 'A'); const p = A.p;
  await p.goto(APP); await p.waitForTimeout(3300);
  ok(await p.isVisible('#obReg'), 'onboarding offers "Konto erstellen" when backend is configured');
  ok(await p.isHidden('#obName') && await p.isHidden('#obGo') && await p.isVisible('#obLogin'), 'start screen: no name field, only sign in / create account');
  ok(await p.isHidden('#app'), 'app stays closed without an account');
  // guest data before account
  await p.click('#obReg'); await p.waitForTimeout(300);
  await p.click('#auGo'); await p.waitForTimeout(100);
  ok((await p.textContent('#auFirstErr')).length > 0 && (await p.textContent('#auMailErr')).length > 0, 'registration validates required fields');
  await p.fill('#auFirst', 'Ivan'); await p.fill('#auMail', 'ivan@example.test'); await p.fill('#auPw', 'abc'); await p.fill('#auPw2', 'abd');
  await p.click('#auGo'); await p.waitForTimeout(100);
  ok((await p.textContent('#auPwErr')).length > 0 && (await p.textContent('#auPw2Err')).length > 0, 'weak / mismatching password rejected');
  await p.fill('#auPw', 'zapf26'); await p.fill('#auPw2', 'zapf26'); await p.fill('#auRef', 'zz-ab12'); await p.check('#auAge'); await p.check('#auTerms');
  await p.click('#auGo'); await p.waitForTimeout(150);
  ok((await p.textContent('#auRefErr')).length > 0, 'invalid invite code rejected');
  await p.fill('#auRef', 'zz-ab12cd');
  await p.click('#auGo'); await p.waitForSelector('#auResend', { timeout: 8000 });
  ok(/ivan@example\.test/.test(await p.textContent('#sheetBody')), 'confirmation screen names the e-mail address');
  const u = (await db.query("select u.id, p.first_name, p.terms_accepted_at, z.member_no from auth.users u join profiles p on p.id=u.id join zclub_accounts z on z.user_id=u.id where email='ivan@example.test'")).rows[0];
  ok(u && u.first_name === 'Ivan' && u.terms_accepted_at && /^ZZ-/.test(u.member_no), 'server created profile, consent time and Z-Club account');
  ok((await db.query("select raw_user_meta_data->>'referred_by' r from auth.users where email='ivan@example.test'")).rows[0].r === 'ZZ-AB12CD', 'invite code sent with the registration');
  // login before confirmation
  await p.click('#auToLogin'); await p.waitForTimeout(200);
  await p.fill('#auPw', 'zapf26'); await p.click('#auGo'); await p.waitForTimeout(1200);
  ok(/bestätigt/.test(await p.textContent('#auErr')), 'login before confirmation shows clear message');
  ok(await p.isVisible('#auRes2'), 'resend button offered');
  await fetch('http://127.0.0.1:9999/auth/v1/test/confirm', { method: 'POST', body: JSON.stringify({ email: 'ivan@example.test' }) });
  await p.fill('#auPw', 'wrong-pass1'); await p.click('#auGo'); await p.waitForTimeout(1000);
  ok(/falsch/.test(await p.textContent('#auErr')), 'wrong password shows error');
  await p.fill('#auPw', 'zapf26'); await p.click('#auGo');
  await p.waitForFunction(() => window.ZZB && ZZB.signedIn() && ZZB.data, null, { timeout: 10000 });
  ok(await p.evaluate(() => !document.querySelector('#app').hidden), 'login opens the app');
  ok(await p.evaluate(id => S.memberId === id, u.member_no), 'member QR uses the server member number');
  // favourites + cart sync to server
  // real catalog ids; the catalog has no prices yet, so the test gives one product a test price
  // on the server and in the page (as the admin would) to be able to put it in the cart
  await db.query("insert into products(id, name, price_cents, is_test, active, stock) values ('cocacola-original-05', 'Coca-Cola 0,5 l', 199, true, true, 50) on conflict (id) do update set price_cents = 199, active = true, stock = 50");
  await p.evaluate(() => { go('shop'); PRODUCTS.find(x => x.id === 'cocacola-original-05').price = 1.99; toggleFav('monster-mango-loco-500'); toggleFav('redbull-original-250'); addToCart('cocacola-original-05', 3); });
  await sleep(2500);
  const fav = (await db.query('select product_id from favorites where user_id=$1 order by 1', [u.id])).rows.map(r => r.product_id);
  const cart = (await db.query('select item_key, qty from cart_items ci join carts c on c.id=ci.cart_id where c.user_id=$1', [u.id])).rows;
  ok(fav.join() === 'monster-mango-loco-500,redbull-original-250', 'favourites saved on server (' + fav.join() + ')');
  ok(cart.length === 1 && cart[0].item_key === 'cocacola-original-05' && cart[0].qty === 3, 'cart saved on server');
  // reload keeps session
  await p.reload(); await p.waitForTimeout(3500);
  await p.waitForFunction(() => window.ZZB && ZZB.signedIn() && ZZB.data, null, { timeout: 8000 }).catch(() => {});
  ok(await p.evaluate(() => ZZB.signedIn() && !document.querySelector('#app').hidden), 'session survives a reload');
  // second device
  const Bc = await ctx(browser, key, errs, 'B'); const q = Bc.p;
  await q.goto(APP + '#login'); await q.waitForTimeout(3300);
  await q.waitForSelector('#auMail', { timeout: 5000 });
  await q.fill('#auMail', 'ivan@example.test'); await q.fill('#auPw', 'zapf26'); await q.click('#auGo');
  await q.waitForFunction(() => window.ZZB && ZZB.signedIn() && ZZB.data, null, { timeout: 10000 });
  await q.waitForTimeout(500);
  ok(await q.evaluate(() => S.favs.slice().sort().join() === 'monster-mango-loco-500,redbull-original-250'), 'device B sees the same favourites');
  ok(await q.evaluate(() => S.cart['cocacola-original-05'] === 3), 'device B sees the same cart');
  ok(await q.evaluate(() => S.name === 'Ivan'), 'device B gets the profile name');
  await q.evaluate(() => { toggleFav('monster-mango-loco-500'); setLang('ru'); }); await sleep(2500);
  await p.evaluate(() => ZZB.pull()); await p.waitForTimeout(500);
  ok(await p.evaluate(() => S.favs.join() === 'redbull-original-250'), 'change on device B arrives on device A');
  ok(await p.evaluate(() => S.lang === 'ru'), 'language setting syncs between devices');
  await p.evaluate(() => setLang('de')); await sleep(1500);
  // tampering from the browser console
  const tamper = await p.evaluate(async () => {
    const c = ZZB.client, uid = ZZB.user.id, out = {};
    out.pts = (await c.from('zclub_accounts').update({ points: 99999 }).eq('user_id', uid).select()).data;
    out.tx = (await c.from('zclub_transactions').insert({ user_id: uid, delta: 500, reason: 'x', source: 'admin' })).error ? 'denied' : 'allowed';
    out.wheel = (await c.from('wheel_rounds').insert({ user_id: uid, day: '2030-01-01', round: 1, points: 100 })).error ? 'denied' : 'allowed';
    out.price = (await c.from('products').update({ price_cents: 1 }).eq('id', 'cocacola-original-05').select()).data;
    out.admin = (await c.rpc('admin_adjust_points', { p_member_no: ZZB.zclub.member_no, p_delta: 500, p_reason: 'self' })).error ? 'denied' : 'allowed';
    out.order = (await c.from('orders').insert({ order_no: 'ZZ-FAKE', user_id: uid, fulfillment: 'pickup', subtotal_cents: 0, total_cents: 0 })).error ? 'denied' : 'allowed';
    out.others = (await c.from('profiles').select('id')).data.length;
    return out;
  });
  const pts = (await db.query('select points from zclub_accounts where user_id=$1', [u.id])).rows[0].points;
  ok(pts === 0 && (!tamper.pts || tamper.pts.length === 0), 'browser cannot set own Z-Points');
  ok(tamper.tx === 'denied' && tamper.admin === 'denied', 'browser cannot book Z-Club transactions');
  ok(tamper.wheel === 'denied', 'browser cannot write wheel results');
  ok(!tamper.price || tamper.price.length === 0, 'browser cannot change prices');
  ok(tamper.order === 'denied', 'browser cannot insert orders directly');
  ok(tamper.others === 1, 'user sees only own profile');
  // wheel on server
  await p.evaluate(() => go('spin')); await p.waitForTimeout(1200);
  await p.click('#spinGo'); await p.waitForTimeout(6000);
  const wr = (await db.query('select round, points from wheel_rounds where user_id=$1', [u.id])).rows;
  ok(wr.length === 1 && wr[0].round === 1, 'wheel round decided and stored on server (' + (wr[0] && wr[0].points) + ' GP)');
  const shown = await p.evaluate(() => document.querySelector('#spinRes').textContent);
  ok(wr[0] && shown.indexOf(String(wr[0].points)) >= 0, 'app shows the server result');
  // demo order via server
  await p.evaluate(() => go('cart')); await p.waitForTimeout(400);
  await p.click('#coNext'); await p.waitForTimeout(200); await p.click('#coNext'); await p.waitForTimeout(200);
  await p.fill('#cName', 'Ivan M'); await p.fill('#cMail', 'ivan@example.test'); await p.click('#coNext'); await p.waitForTimeout(200);
  await p.check('#agbIn'); await p.click('#coPlace'); await p.waitForTimeout(2500);
  const ord = (await db.query('select order_no, is_demo, total_cents from orders where user_id=$1', [u.id])).rows;
  ok(ord.length === 1 && ord[0].is_demo, 'demo order stored on server, flagged demo (' + (ord[0] && ord[0].order_no) + ')');
  ok(await p.evaluate(no => S.orders.some(o => o.id === no && o.srv), ord[0] && ord[0].order_no), 'order history shows the server order');
  await p.waitForTimeout(1200);
  ok(await p.evaluate(() => S.inbox.some(n => n.srv && n.cat === 'order')), 'order notification arrives from server');
  // admin books real points (staff in kiosk)
  const adm = (await db.query("insert into auth.users(email) values ('admin@example.test') returning id")).rows[0].id;
  await db.query("insert into admin_users values ($1,'admin')", [adm]);
  await db.query('begin'); await db.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify({ sub: adm })]);
  // purchase of 150.00 € at the till (SQL 000005: receipt number required, 10 Z-Points per €)
  await db.query("select staff_book_purchase($1, 15000, 'BON-1', true)", [u.member_no]); await db.query('commit');
  await p.evaluate(() => ZZB.pull()); await p.evaluate(() => go('club')); await p.waitForTimeout(600);
  const club = await p.textContent('#v-club .v2-bal');
  ok(/1500|1\.500/.test(club) && /SILVER/.test(club), 'Z-Club shows real server points and level SILVER');
  await p.waitForFunction(() => /1\/10/.test((document.querySelector('#v-club .v2-sk-tx b') || {}).textContent || ''), null, { timeout: 4000 }).catch(() => {});
  ok(/1\/10/.test(await p.textContent('#v-club .v2-sk-tx b')), 'Z-Club shows the stamp booked with the purchase (1/10)');
  ok(await p.evaluate(() => { const first = document.querySelector('#v-club section, #v-club .card'); return !!first && first.classList.contains('v2-qr-card') && !!first.querySelector('#v2Qr img, #v2Qr svg, #v2Qr canvas, #v2Qr table'); }), 'member QR is the first block in Z-Club');
  // profile edit
  await p.evaluate(() => go('profile')); await p.waitForTimeout(500);
  await p.fill('#pLast', 'Matusevych'); await p.click('#pSave'); await p.waitForTimeout(1500);
  ok((await db.query('select last_name from profiles where id=$1', [u.id])).rows[0].last_name === 'Matusevych', 'profile edit saved on server');
  await p.screenshot({ path: '/tmp/e2e-profile.png' });
  // password reset request
  await p.evaluate(() => zzOpenAuth('forgot', { email: 'ivan@example.test' })); await p.click('#auGo'); await p.waitForTimeout(800);
  ok((await p.textContent('#auOk')).length > 0, 'password reset request confirmed');
  const sent = await (await fetch('http://127.0.0.1:9999/auth/v1/test/sent', { method: 'POST' })).json();
  ok(sent.some(s => s.type === 'recover'), 'reset e-mail requested from auth');
  await p.evaluate(() => closeSheet());
  // sign out keeps accounts apart
  await p.evaluate(() => go('profile')); await p.waitForTimeout(400); await p.click('#logout'); await p.waitForTimeout(1500);
  ok(await p.evaluate(() => !ZZB.signedIn() && Object.keys(S.cart).length === 0 && S.favs.length === 0), 'sign-out removes account cart and favourites from the device');
  ok(await p.isVisible('#onb') && await p.isHidden('#app'), 'after sign-out the start screen (sign in / create account) is shown');
  // delete account on device B
  await q.evaluate(() => { setLang('de'); go('profile'); }); await q.waitForTimeout(800); await q.click('#accDel'); await q.waitForTimeout(2500);
  ok((await db.query("select count(*)::int n from auth.users where email='ivan@example.test'")).rows[0].n === 0, 'account deletion removes the user');
  ok((await db.query('select count(*)::int n from favorites where user_id=$1', [u.id])).rows[0].n === 0, 'deletion cascades to user data');
  ok(errs.length === 0, 'no JavaScript errors (' + errs.join(' | ') + ')');
  console.log(results.join('\n')); console.log(failed ? failed + ' FAILED' : 'ALL ' + results.length + ' PASSED');
  await browser.close(); await db.end(); process.exit(failed ? 1 : 0);
})().catch(e => { console.error(e); console.log(results.join('\n')); process.exit(1); });
