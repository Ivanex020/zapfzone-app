# Control Center и общий бэкенд

С 20.12.2026 в админке есть раздел **«Клиенты и касса»** (`js/server.js`): вход администратора, касса (Z-Points по QR / номеру участника), клиенты, демо-заказы, уведомления, купоны и перенос каталога в таблицу `products`. Остальная админка работает как раньше: данные в браузере, публикация через `data/live.json`.

## Как админка подключится к тому же Supabase

- Тот же `Project URL` и тот же **publishable key** (публичный). Секретный ключ в админке **не нужен и запрещён**.
- Вход администратора: `supabase.auth.signInWithPassword` своим e-mail.
- Права проверяет база: функция `public.is_admin()` смотрит в таблицу `public.admin_users`. Обычный пользователь с тем же ключом получит отказ RLS.

## Что разрешено администратору (уже в SQL)

| Действие | Как |
|---|---|
| Товары, категории, цены, наличие, акции (`old_price_cents`) | `insert/update/delete` в `products`, `categories` (RLS: только `is_admin()`) |
| Купоны | таблица `coupons` (только admin), выдача клиенту — `user_coupons` |
| Уведомления всем или одному клиенту | `insert` в `notifications` (`user_id = null` — всем) |
| Заказы | чтение всех, смена `status` (admin и staff) |
| Z-Points за покупку | `rpc('admin_adjust_points', {p_member_no, p_delta, p_reason, p_source:'purchase', p_ref})` (staff — только `purchase`, admin — всё) |
| Клиенты | чтение `profiles` и `zclub_accounts` (admin и staff), без паролей — пароли хранит только Supabase Auth |

## Порядок встраивания (следующий этап)

1. В админке новый экран «Server» с полями URL/key (берутся из того же `zz-config.js`) и входом администратора.
2. Каталог: кнопка «В Supabase» рядом с «Veröffentlichen»: записывает товары в `products` (upsert по `id`), `is_test=false` для настоящих товаров.
3. Kassen-Modus: поле Mitgliedsnummer / QR + сумма чека → `admin_adjust_points`.
4. Список заказов (Demo) и смена статуса.
5. Только после этого приложение переключается на каталог из `products`.

Публичная админка остаётся безопасной: без входа администратора она не видит ни одного клиента.
