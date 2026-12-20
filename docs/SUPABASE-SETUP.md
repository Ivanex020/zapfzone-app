# Подключение Supabase (Free) к ZAPFZONE App

Это пошаговая инструкция для Ивана. Всё делается в браузере, бесплатно, без банковской карты.
Никаких ключей и паролей Claude не придумывает: их создаёшь ты, а в приложение попадают только два **публичных** значения.

Проверено 20.12.2026 по официальной странице цен Supabase (supabase.com/pricing):

| Free Plan | Лимит |
|---|---|
| Активные проекты | 2 |
| База данных | 500 MB на проект |
| Пользователи (MAU) | 50 000 в месяц |
| Файловое хранилище | 1 GB |
| Исходящий трафик | 5 GB |
| Неактивность | проект **ставится на паузу через 1 неделю** без активности (данные остаются, проект включается вручную в Dashboard) |

Важно про письма (подтверждение e-mail, сброс пароля):
встроенная почта Supabase отправляет письма **только адресам участников твоей команды в Supabase** и максимум **2 письма в час**. Для теста с собственным e-mail этого хватает. Для настоящих клиентов нужен свой SMTP (шаг 7). Бесплатный вариант, например, Brevo Free (до 300 писем в день), но перед подключением проверь их текущие условия.

---

## 1. Аккаунт и проект

1. Открой https://supabase.com и нажми **Start your project**. Войди через GitHub (аккаунт Ivanex020) или e-mail.
2. **New project**:
   - Organization: твоя личная (план **Free**).
   - Name: `zapfzone`.
   - Database Password: нажми **Generate**, сохрани в менеджере паролей. **Никому не отправляй**, в том числе Claude.
   - Region: **Central EU (Frankfurt)** — данные клиентов остаются в ЕС (важно для DSGVO).
3. **Create new project** и подожди 1–2 минуты.

Если Supabase предлагает перейти на Pro или ввести карту, откажись: всё ниже работает на Free.

## 2. Создать таблицы и правила доступа

1. Слева **SQL Editor** → **New query**.
2. Открой в GitHub файл [`supabase/migrations/20261220000001_zapfzone_v1_schema.sql`](../supabase/migrations/20261220000001_zapfzone_v1_schema.sql), нажми **Raw**, скопируй всё и вставь в редактор.
3. Нажми **Run**. Должно быть `Success. No rows returned`.

Этот файл ничего не удаляет: его можно запускать повторно. Он создаёт 17 таблиц, включает Row Level Security на каждой и добавляет серверные функции (Glücksrad, Demo-заказ, начисление Z-Points только администратором, удаление аккаунта).

4. (По желанию) Тестовый каталог: так же выполни [`20261220000002_test_catalog_seed.sql`](../supabase/migrations/20261220000002_test_catalog_seed.sql).
   Он добавляет те же 36 тестовых товаров, что и в приложении (все помечены `is_test`, цены тестовые), без купонов: свои купоны ты создаёшь в Control Center (Kunden & Kasse → Gutscheine).
   Без него регистрация, избранное и корзина работают, но **Demo-заказ через сервер** не пройдёт (серверу нужны цены из таблицы `products`), и приложение сохранит заказ только на устройстве.
5. Уровни Z-Club (150 € / 300 € / 500 €): выполни [`20261220000003_zclub_levels_1500_3000_5000.sql`](../supabase/migrations/20261220000003_zclub_levels_1500_3000_5000.sql). Меняет только функцию уровня, баллы не трогает.
6. Если раньше выполнял старую версию шага 4: удали тестовые купоны файлом [`20261220000004_remove_test_coupons.sql`](../supabase/migrations/20261220000004_remove_test_coupons.sql) (удаляет только ZONE10 и ZONE5).

## 3. Настройки входа (Authentication)

**Authentication → Sign In / Providers → Email**:
- Email provider: **включён**.
- Confirm email: **включён** (пользователь подтверждает адрес).
- Minimum password length: **6** (так же проверяет приложение: минимум 6 символов, буква и цифра).
- Secure password change: включить (по желанию).

Google и Apple пока **не включай** (нужны дополнительные аккаунты разработчика; Apple Developer платный).

## 4. Адреса приложения (URL Configuration)

**Authentication → URL Configuration**:
- Site URL: `https://ivanex020.github.io/zapfzone-app/`
- Redirect URLs → **Add URL**: `https://ivanex020.github.io/zapfzone-app/`

Без этого ссылки из писем (подтверждение и сброс пароля) не вернут пользователя в приложение.

## 5. Два публичных значения для приложения

1. **Project Settings → Data API**: скопируй **Project URL** (вида `https://abcdefgh.supabase.co`).
2. **Project Settings → API Keys**: скопируй **Publishable key** (начинается с `sb_publishable_`).
   Если видишь только вкладку Legacy, подойдёт ключ **anon public** (начинается с `eyJ`).

Эти два значения публичные, их можно прислать мне в чат или самому вписать в файл `zz-config.js` в репозитории `zapfzone-app` (GitHub → файл → карандаш → Commit changes):

```js
window.ZZ_CONFIG = {
  supabaseUrl: "https://abcdefgh.supabase.co",
  supabaseKey: "sb_publishable_..."
};
```

**Никогда не присылай и не вставляй**: `secret` key (`sb_secret_…`), `service_role` key, пароль базы данных. Если такой ключ случайно попал в GitHub или чат — сразу **Project Settings → API Keys → Roll / Revoke**.
Приложение само откажется работать, если в `zz-config.js` окажется secret key.

## 6. Сделать себя администратором

1. Зарегистрируйся в приложении своим e-mail и подтверди адрес.
2. В **SQL Editor** выполни (подставь свой e-mail):

```sql
insert into public.admin_users (user_id, role)
select id, 'admin' from auth.users where email = 'ТВОЙ_EMAIL'
on conflict (user_id) do update set role = 'admin';
```

Роль `staff` (продавец в киоске) может только начислять Z-Points за покупку и менять статусы заказов. Роль `admin` может всё.

Начислить Z-Points за подтверждённую покупку (пока через SQL Editor, позже кнопкой в Control Center): функция `admin_adjust_points` работает только от имени вошедшего администратора, поэтому из SQL Editor проще так:

```sql
-- 300 Z-Points участнику ZZ-ABC123 за покупку с чеком BON-1
do $$
begin
  perform set_config('request.jwt.claims',
    json_build_object('sub', (select id from auth.users where email = 'ТВОЙ_EMAIL'))::text, true);
  perform public.admin_adjust_points('ZZ-ABC123', 300, 'Kauf im Kiosk', 'purchase', 'BON-1');
end $$;
```

## 7. Письма для настоящих клиентов (свой SMTP)

Пока не настроено, письма приходят только участникам твоей команды Supabase (2 в час).
Когда будешь готов принимать настоящих пользователей:
1. Создай бесплатный аккаунт у почтового сервиса с SMTP (например, Brevo Free — проверь условия и лимиты перед регистрацией).
2. Подтверди адрес отправителя (лучше на своём домене zapfzone.de, если он есть).
3. **Authentication → Emails → SMTP Settings → Enable custom SMTP**, вставь host, port, user, password из сервиса.
4. В **Authentication → Emails → Templates** можно перевести письма на немецкий.

## 8. Проверка

1. Открой https://ivanex020.github.io/zapfzone-app/ → Profil → **Konto erstellen**.
2. Получи письмо, нажми ссылку, войди.
3. Добавь товар в избранное, открой приложение на втором устройстве, войди — избранное там же.
4. В Supabase **Table Editor → favorites** видна строка.

## Что делать, если проект «уснул»

Free-проект ставится на паузу после недели без активности. Приложение тогда показывает «Synchronisation fehlgeschlagen», а гостевой режим продолжает работать. В Dashboard нажми **Restore project**.
