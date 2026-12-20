# zapfzone-app

## Control Center (демо)

Опционально читает общие демо-данные из https://ivanex020.github.io/zapfzone-admin/ . Подробно: [docs/SHARED-DATA.md](docs/SHARED-DATA.md).

## ZAPFZONE APP V1

- Konten und Synchronisation über **Supabase Free** (optional): Einrichtung auf Russisch in [docs/SUPABASE-SETUP.md](docs/SUPABASE-SETUP.md).
- Ohne Eintrag in `zz-config.js` läuft die App im Gerätemodus (alles lokal).
- SQL: [supabase/migrations/](supabase/migrations/) · Tests: `supabase/tests/run-local.sh`, [tests/backend-e2e/](tests/backend-e2e/)
- Stand und nächste Schritte: [docs/V1-STATUS.md](docs/V1-STATUS.md) · Control Center: [docs/ADMIN-BACKEND.md](docs/ADMIN-BACKEND.md)
- Drittanbieter-Dateien in `vendor/` (supabase-js 2.120.1, MIT; qrcode-generator 1.4.4, MIT) und `fonts/` (DM Sans, Space Grotesk, OFL).

