# Backend end-to-end test (local, free)

Runs the real app in Chromium with the real supabase-js against:
- local PostgreSQL 16 with `supabase/tests/local_supabase_stub.sql` and all migrations,
- PostgREST 12 (static binary from github.com/PostgREST/postgrest releases),
- `mockauth.cjs`, a tiny stand-in for Supabase Auth (sign-up, confirm, login, refresh, reset).

Playwright routes `https://zztest.supabase.co/rest/v1/*` to PostgREST and `/auth/v1/*` to the mock.
Nothing here talks to a real Supabase project.

```bash
npm i pg playwright
export JWT_SECRET=zz-local-test-secret-0123456789-abcdefghij
# database zz_e2e: stub + migrations, role authenticator (password authpw), postgres password pgpw
postgrest pg.conf &          # db-uri=postgres://authenticator:authpw@127.0.0.1:5432/zz_e2e, db-anon-role=anon, jwt-secret=$JWT_SECRET, port 3000
node mockauth.cjs &          # port 9999
python3 -m http.server 8765  # from the folder that contains zapfzone-app/
node e2e-backend.cjs         # 44 checks
```

## Without e-mail confirmation

Supabase with "Confirm email" switched off returns a session at sign-up. To test that path:

```bash
AUTOCONFIRM=1 node mockauth.cjs &
node e2e-autoconfirm.cjs     # 8 checks
```
