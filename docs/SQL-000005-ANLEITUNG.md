# SQL 20261221000005 (loyalty v2) — как применить к рабочей базе

**Статус:** подготовлено и проверено локально (PostgreSQL 16 + RLS-тесты: «ALL RLS TESTS PASSED», «ALL V2 TESTS PASSED»).
К рабочему проекту Supabase **не применено**. Применяет только владелец.

## Что делает файл

| Часть | Что меняется | Риск для данных |
|---|---|---|
| `loyalty_settings` | одна строка: 10 Z-Points за 1 €, 10 штампов на карту. Менять может только админ. | нет, новая таблица |
| `zclub_transactions` | новая колонка `amount_cents` (сумма покупки) и уникальный номер чека для покупок | старые записи не меняются; если в базе уже есть **две покупки с одинаковым номером чека**, индекс не создастся (см. шаг 2) |
| `staff_book_purchase()` | касса: сумма + номер чека (обязателен), курс берётся с сервера, повторный чек не начисляется, по желанию штамп | нет |
| `zclub_stamps`, `zclub_stamp_redemptions`, `staff_redeem_stamp_card()` | карта постоянного клиента на сервере | нет, новые таблицы |
| `game_attempts`, `start_game_attempt()`, `finish_game_attempt()` | 3 попытки Z-Reaction и 1 зачётная викторина в день (Берлин) считает сервер | нет |
| `admin_adjust_points()` | теперь только админ; «Kauf» больше нельзя провести свободной суммой | существующие балансы не меняются |

Файл можно запускать повторно (idempotent). Ничего не удаляет.

## Шаги (по одному)

1. Откройте https://supabase.com/dashboard → проект **zapfzone** → слева **SQL Editor** → кнопка **New query**.
2. Проверка дублей номеров чеков. Вставьте и нажмите **Run**:
   ```sql
   select upper(trim(ref)) as receipt, count(*) from public.zclub_transactions
   where source = 'purchase' and ref is not null group by 1 having count(*) > 1;
   ```
   Ожидаемо: «No rows returned». Если строки есть — пришлите мне скриншот, ничего не запускайте дальше.
3. Откройте файл `supabase/migrations/20261221000005_loyalty_v2.sql` в GitHub (после merge) → кнопка **Raw** → выделите всё (Ctrl+A / Cmd+A) → скопируйте.
4. В SQL Editor: **New query** → вставьте → **Run**. Ожидаемо: «Success. No rows returned».
5. Проверка:
   ```sql
   select points_per_euro, stamps_per_card from public.loyalty_settings;
   ```
   Ожидаемо: `10 | 10`.
6. Откройте админку → «Kunden & Kasse» → «Kasse». Жёлтое предупреждение «Server-Update fehlt» должно исчезнуть.

## Откат

Новые таблицы/функции не мешают старой версии приложения. Если нужно вернуть старое поведение кассы, достаточно
откатить админку (старая версия вызывает `admin_adjust_points` с `purchase`, это потребует вернуть старую функцию —
напишите мне, я подготовлю SQL).
