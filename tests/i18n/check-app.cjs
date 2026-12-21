// Translation check for the app (DE/EN/UA/RU): key parity, empty texts, texts left
// identical to German, raw keys on screen. Runs the real app in Chromium (device mode).
//   python3 -m http.server 8765   (from the folder that contains zapfzone-app/)
//   node tests/i18n/check-app.cjs [--json out.json]
const { chromium } = require('playwright');
const URL_APP = process.env.APP_URL || 'http://127.0.0.1:8765/zapfzone-app/';
const LG = ['de', 'en', 'ua', 'ru'];
// identical to German is fine for brand names, units, symbols, numbers, single words used internationally
const SAME_OK = /^(?:[\s\d.,:;!?%€+\-–—·/()|#*×→←↑↓…"'„“”«»]*|.*\b(?:ZAPFZONE|Z-Club|Z-CLUB|Z-FINDER|Z-Points|Z-Reaction|Z-Quiz|QR|DEMO|VIP|GOLD|SILVER|BRONZE|OK|E-Mail|Online|Shop|Home|Snacks?|Energy|Cola|Kiosk|Durstlöscher)\b.*|[A-Z0-9 _-]{1,12}|\{\w+\}.*)$/;
(async () => {
  const b = await chromium.launch();
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
  await c.route('**/zz-config.js', r => r.fulfill({ contentType: 'application/javascript', body: 'window.ZZ_CONFIG={};' }));
  await c.addInitScript(() => { if (!localStorage.getItem('zapfzone-app-v1')) localStorage.setItem('zapfzone-app-v1', JSON.stringify({ v: 3, name: 'Test', onboarded: true, lang: 'de', memberId: 'ZZ-TEST01' })); });
  const p = await c.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(URL_APP); await p.waitForFunction(() => typeof go === 'function' && window.ZZ_V2_TX, null, { timeout: 15000 });
  const rep = await p.evaluate(({ LG, SAME }) => {
    const sameOk = new RegExp(SAME);
    const out = {};
    function obj(name, d) { // {de:{k:v}, en:{...}}
      const keys = new Set(); LG.forEach(l => Object.keys(d[l] || {}).forEach(k => keys.add(k)));
      // a text that is empty in every language is switched off on purpose (e.g. demo notes)
      keys.forEach(k => { if (LG.every(l => (d[l] || {})[k] !== undefined && String((d[l] || {})[k]).trim() === '')) keys.delete(k); });
      // Slavic plural forms exist only where the language needs them
      ['cart_items_few', 'cart_items_many'].forEach(k => { if (d.ua && d.ua[k] && d.ru && d.ru[k] && !(d.de || {})[k]) keys.delete(k); });
      const r = { keys: keys.size, missing: {}, empty: {}, sameAsDe: {} };
      LG.forEach(l => { r.missing[l] = []; r.empty[l] = []; r.sameAsDe[l] = []; keys.forEach(k => { const v = (d[l] || {})[k]; if (v === undefined) r.missing[l].push(k); else if (String(v).trim() === '') r.empty[l].push(k); else if (l !== 'de' && typeof v === 'string' && v === (d.de || {})[k] && !sameOk.test(v)) r.sameAsDe[l].push(k); }); });
      out[name] = r;
    }
    function arr(name, d, idx) { // {k:[de,en,ua,ru,...]}
      const conv = {}; LG.forEach((l, i) => { conv[l] = {}; Object.keys(d).forEach(k => { const row = d[k]; if (Array.isArray(row) && row[idx[i]] !== undefined && row[idx[i]] !== null) conv[l][k] = row[idx[i]]; }); });
      obj(name, conv);
    }
    arr('TX (index.html + zz-v2)', TX, [0, 1, 2, 3]);
    obj('I18N (index.html)', I18N);
    obj('SK_T (Stammkarte)', SK_T);
    if (window.ZZV1 && ZZV1.V) obj('V (zz-v1.js, accounts/wheel)', ZZV1.V);
    // quiz bank: every question has 4 texts, 4 options x 4 languages, explanation x 4
    const qz = window.ZZ_QUIZ || []; let bad = [];
    qz.forEach(q => { if (!q.q || q.q.length < 4 || q.q.some(x => !x)) bad.push(q.id + ':q'); if (!q.a || q.a.length !== 4 || q.a.some(o => Array.isArray(o) ? (o.length < 4 || o.some(x => !x)) : !(typeof o === 'string' && o))) bad.push(q.id + ':a'); if (!q.x || q.x.length < 4 || q.x.some(x => !x)) bad.push(q.id + ':x'); });
    out['Quiz bank (zz-quiz-bank.js)'] = { keys: qz.length, missing: { de: [], en: [], ua: [], ru: [] }, empty: { de: [], en: [], ua: [], ru: [] }, sameAsDe: { de: [], en: [], ua: [], ru: [] }, bad };
    return out;
  }, { LG, SAME: SAME_OK.source });
  // raw keys on screen: open every main view in every language
  const views = ['home', 'shop', 'club', 'activities', 'quiz', 'reaction', 'spin', 'discover', 'ach', 'profile', 'cart', 'orders', 'news', 'events', 'loc'];
  const raw = {};
  for (const l of LG) {
    raw[l] = [];
    await p.evaluate(l => setLang(l), l);
    for (const v of views) {
      const r = await p.evaluate(v => { try { go(v); } catch (e) { return { err: String(e) }; } const el = document.querySelector('#v-' + v) || document.body; const txt = el.innerText; const keys = Object.keys(TX).concat(Object.keys(I18N.de)); const found = (txt.match(/\b[a-z][a-z0-9]*_[a-z0-9_]+\b/g) || []).filter(k => keys.includes(k) || /^(v2|g2|qz|rx|sv|acc|gw|zf|cp)_/.test(k)); return { found }; }, v);
      if (r.err) raw[l].push(v + ': ' + r.err); else if (r.found.length) raw[l].push(v + ': ' + [...new Set(r.found)].join(','));
    }
  }
  await b.close();
  let fail = 0; const lines = [];
  for (const [n, r] of Object.entries(rep)) {
    const m = LG.map(l => l + ' ' + (r.keys - r.missing[l].length - r.empty[l].length) + '/' + r.keys + (r.sameAsDe[l].length ? ' (gleich DE: ' + r.sameAsDe[l].length + ')' : '')).join(' · ');
    const miss = LG.reduce((s, l) => s + r.missing[l].length + r.empty[l].length, 0) + ((r.bad || []).length);
    if (miss) fail++;
    lines.push((miss ? 'FAIL ' : 'PASS ') + n + ': ' + m + (miss ? '\n     missing: ' + JSON.stringify(Object.fromEntries(LG.map(l => [l, r.missing[l].concat(r.empty[l]).slice(0, 12)]))) + (r.bad && r.bad.length ? ' bad: ' + r.bad.slice(0, 10) : '') : ''));
  }
  for (const l of LG) { const ok = !raw[l].length; if (!ok) fail++; lines.push((ok ? 'PASS ' : 'FAIL ') + 'no raw keys on screen (' + l + ')' + (ok ? '' : ': ' + raw[l].join(' | '))); }
  if (errs.length) { fail++; lines.push('FAIL JS errors: ' + errs.slice(0, 3).join(' | ')); } else lines.push('PASS no JS errors');
  console.log(lines.join('\n'));
  const ji = process.argv.indexOf('--json'); if (ji > 0) require('fs').writeFileSync(process.argv[ji + 1], JSON.stringify({ rep, raw }, null, 1));
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
