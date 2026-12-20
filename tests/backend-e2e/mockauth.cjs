// Minimal GoTrue-compatible auth mock for local end-to-end tests only.
// Users are real rows in auth.users of the local test database (so the sign-up trigger runs).
const http = require('http'), crypto = require('crypto'), { Client } = require('pg');
const SECRET = process.env.JWT_SECRET;
const AUTO = process.env.AUTOCONFIRM === '1';   // like Supabase with "Confirm email" switched off
const db = new Client({ connectionString: 'postgres://postgres:pgpw@127.0.0.1:5432/zz_e2e' });
const pw = {}, confirmed = {}, sent = [];
const b64 = o => Buffer.from(JSON.stringify(o)).toString('base64url');
function jwt(claims) { const h = b64({ alg: 'HS256', typ: 'JWT' }), p = b64(claims); return h + '.' + p + '.' + crypto.createHmac('sha256', SECRET).update(h + '.' + p).digest('base64url'); }
function verify(t) { try { const [h, p, s] = t.split('.'); if (crypto.createHmac('sha256', SECRET).update(h + '.' + p).digest('base64url') !== s) return null; return JSON.parse(Buffer.from(p, 'base64url')); } catch (e) { return null; } }
async function userRow(where, v) { const r = await db.query('select id,email,raw_user_meta_data,created_at from auth.users where ' + where + ' = $1', [v]); return r.rows[0]; }
function userJson(u) { return { id: u.id, aud: 'authenticated', role: 'authenticated', email: u.email, email_confirmed_at: confirmed[u.id] || null, user_metadata: u.raw_user_meta_data, app_metadata: { provider: 'email' }, identities: [{ id: u.id, provider: 'email' }], created_at: u.created_at }; }
function session(u) { const now = Math.floor(Date.now() / 1000); return { access_token: jwt({ sub: u.id, role: 'authenticated', aud: 'authenticated', email: u.email, exp: now + 3600, iat: now }), token_type: 'bearer', expires_in: 3600, expires_at: now + 3600, refresh_token: 'r_' + u.id + '_' + crypto.randomUUID(), user: userJson(u) }; }
const refresh = {};
function send(res, code, obj) { res.writeHead(code, { 'content-type': 'application/json' }); res.end(obj == null ? '' : JSON.stringify(obj)); }
function err(res, code, ec, msg) { send(res, code, { code, error_code: ec, msg }); }
http.createServer((req, res) => {
  let body = ''; req.on('data', c => body += c); req.on('end', async () => {
    try {
      const u = new URL(req.url, 'http://x'), path = u.pathname.replace(/^\/auth\/v1/, ''), j = body ? JSON.parse(body) : {};
      const tok = (req.headers.authorization || '').replace(/^Bearer /, ''), claims = verify(tok);
      if (path === '/signup' && req.method === 'POST') {
        if (await userRow('email', j.email)) { if (AUTO) return err(res, 422, 'user_already_exists', 'User already registered'); const e = await userRow('email', j.email); return send(res, 200, Object.assign(userJson(e), { identities: [] })); }
        const r = await db.query('insert into auth.users (email, raw_user_meta_data) values ($1,$2) returning id,email,raw_user_meta_data,created_at', [j.email, j.data || {}]);
        pw[r.rows[0].id] = j.password; sent.push({ type: 'signup', email: j.email });
        if (AUTO) { confirmed[r.rows[0].id] = new Date().toISOString(); const se = session(r.rows[0]); refresh[se.refresh_token] = r.rows[0].id; return send(res, 200, se); }
        return send(res, 200, userJson(r.rows[0]));
      }
      if (path === '/token' && u.searchParams.get('grant_type') === 'password') {
        const e = await userRow('email', j.email); if (!e || pw[e.id] !== j.password) return err(res, 400, 'invalid_credentials', 'Invalid login credentials');
        if (!confirmed[e.id]) return err(res, 400, 'email_not_confirmed', 'Email not confirmed');
        const s = session(e); refresh[s.refresh_token] = e.id; return send(res, 200, s);
      }
      if (path === '/token' && u.searchParams.get('grant_type') === 'refresh_token') {
        const id = refresh[j.refresh_token]; const e = id && await userRow('id', id); if (!e) return err(res, 400, 'refresh_token_not_found', 'Invalid Refresh Token');
        const s = session(e); refresh[s.refresh_token] = e.id; return send(res, 200, s);
      }
      if (path === '/user' && req.method === 'GET') { if (!claims) return err(res, 401, 'bad_jwt', 'invalid JWT'); const e = await userRow('id', claims.sub); if (!e) return err(res, 403, 'user_not_found', 'User from sub claim in JWT does not exist'); return send(res, 200, userJson(e)); }
      if (path === '/user' && req.method === 'PUT') { if (!claims) return err(res, 401, 'bad_jwt', 'invalid JWT'); const e = await userRow('id', claims.sub); if (j.password) { if (pw[e.id] === j.password) return err(res, 422, 'same_password', 'New password should be different'); pw[e.id] = j.password; } return send(res, 200, userJson(e)); }
      if (path === '/logout') { res.writeHead(204); return res.end(); }
      if (path === '/recover') { sent.push({ type: 'recover', email: j.email }); return send(res, 200, {}); }
      if (path === '/resend') { sent.push({ type: 'resend', email: j.email }); return send(res, 200, {}); }
      if (path === '/test/confirm') { const e = await userRow('email', j.email); confirmed[e.id] = new Date().toISOString(); return send(res, 200, { ok: true }); }
      if (path === '/test/sent') return send(res, 200, sent);
      if (path === '/test/anon') return send(res, 200, { key: jwt({ role: 'anon', iss: 'test', exp: Math.floor(Date.now() / 1000) + 86400 }) });
      return err(res, 404, 'not_found', 'not found ' + path);
    } catch (e) { console.error(e); err(res, 500, 'unexpected_failure', String(e.message)); }
  });
}).listen(9999, async () => { await db.connect(); console.log('mock auth on 9999'); });
