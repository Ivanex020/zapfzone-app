-- =====================================================================
-- ZAPFZONE APP V1 · optional TEST catalog (same IDs as the app's built-in catalog)
-- Every product is marked is_test = true. Prices are TEST prices, not real ones.
-- Replace them with real data from the Control Center before going live.
-- Safe to run again: existing rows are left unchanged (on conflict do nothing).
-- =====================================================================
insert into public.categories (id, name, sort) values
  ('energy', '{"de":"Energy Drinks","en":"Energy drinks","ua":"Енергетики","ru":"Энергетики"}'::jsonb, 10),
  ('soft', '{"de":"Softdrinks","en":"Soft drinks","ua":"Безалкогольні напої","ru":"Безалкогольные напитки"}'::jsonb, 20),
  ('water', '{"de":"Wasser","en":"Water","ua":"Вода","ru":"Вода"}'::jsonb, 30),
  ('beer', '{"de":"Bier & Biermix","en":"Beer & beer mix","ua":"Пиво та пивні мікси","ru":"Пиво и пивные миксы"}'::jsonb, 40),
  ('sweet', '{"de":"Süßigkeiten","en":"Sweets","ua":"Солодощі","ru":"Сладости"}'::jsonb, 50),
  ('choco', '{"de":"Schokolade","en":"Chocolate","ua":"Шоколад","ru":"Шоколад"}'::jsonb, 60),
  ('snack', '{"de":"Snacks","en":"Snacks","ua":"Снеки","ru":"Снеки"}'::jsonb, 70),
  ('chips', '{"de":"Chips","en":"Crisps","ua":"Чипси","ru":"Чипсы"}'::jsonb, 80),
  ('intl', '{"de":"Internationale Produkte","en":"International","ua":"Міжнародні товари","ru":"Международные товары"}'::jsonb, 90),
  ('eis', '{"de":"Eis","en":"Ice cream","ua":"Морозиво","ru":"Мороженое"}'::jsonb, 100),
  ('other', '{"de":"Weitere","en":"More","ua":"Інше","ru":"Другое"}'::jsonb, 110),
  ('juice', '{"de":"Säfte","en":"Juices","ua":"Соки","ru":"Соки"}'::jsonb, 120),
  ('coffee', '{"de":"Kaffee & Tee","en":"Coffee & tea","ua":"Кава та чай","ru":"Кофе и чай"}'::jsonb, 130),
  ('nuts', '{"de":"Nüsse","en":"Nuts","ua":"Горіхи","ru":"Орехи"}'::jsonb, 140)
on conflict (id) do nothing;

insert into public.products (id, category_id, name, brand, size_label, price_cents, old_price_cents, stock, is_test, is_alcohol, min_age, shippable, description) values
  ('e1', 'energy', 'Energy Original', 'Zone Volt', '250 ml', 169, 199, 24, true, false, 0, true, '{"de":"Frisch, spritzig, mit Koffein. Testprodukt."}'::jsonb),
  ('e2', 'energy', 'Energy Zero', 'Zone Volt', '250 ml', 199, null, 18, true, false, 0, true, '{"de":"Zuckerfrei und kräftig. Testprodukt."}'::jsonb),
  ('e3', 'energy', 'Energy Tropical', 'Zone Volt', '250 ml', 219, null, 9, true, false, 0, true, '{"de":"Tropische Früchte, leicht süß. Testprodukt."}'::jsonb),
  ('e4', 'energy', 'Energy Limette', 'Zone Volt', '500 ml', 289, null, 0, true, false, 0, true, '{"de":"Große Dose, Limette und Kräuter. Testprodukt, aktuell ausverkauft."}'::jsonb),
  ('s1', 'soft', 'Cola Klassik', 'Zone Fizz', '330 ml', 169, null, 30, true, false, 0, true, '{"de":"Der Klassiker, eiskalt. Testprodukt."}'::jsonb),
  ('s2', 'soft', 'Cola Zero', 'Zone Fizz', '330 ml', 152, 169, 22, true, false, 0, true, '{"de":"Ohne Zucker, voller Geschmack. Testprodukt."}'::jsonb),
  ('s3', 'soft', 'Limonade Zitrone', 'Zone Citrus', '330 ml', 149, null, 15, true, false, 0, true, '{"de":"Spritzig und erfrischend. Testprodukt."}'::jsonb),
  ('s4', 'soft', 'Orangenlimo', 'Zone Citrus', '330 ml', 149, null, 12, true, false, 0, true, '{"de":"Fruchtig mit feiner Säure. Testprodukt."}'::jsonb),
  ('s5', 'soft', 'Eistee Pfirsich', 'Zone Tea', '330 ml', 159, null, 8, true, false, 0, true, '{"de":"Schwarztee mit Pfirsich. Testprodukt."}'::jsonb),
  ('s6', 'soft', 'Ginger Ale', 'Zone Ginger', '330 ml', 179, null, 14, true, false, 0, true, '{"de":"Mit echter Ingwerschärfe. Testprodukt."}'::jsonb),
  ('w1', 'water', 'Mineralwasser still', 'Zone Aqua', '0,5 l', 99, null, 40, true, false, 0, true, '{"de":"Klar und leicht. Testprodukt."}'::jsonb),
  ('w2', 'water', 'Mineralwasser classic', 'Zone Aqua', '0,5 l', 99, null, 40, true, false, 0, true, '{"de":"Mit feiner Kohlensäure. Testprodukt."}'::jsonb),
  ('w3', 'water', 'Wasser Gurke-Minze', 'Zone Aqua', '0,5 l', 149, null, 10, true, false, 0, true, '{"de":"Mit Geschmack, ohne Zucker. Testprodukt."}'::jsonb),
  ('b1', 'beer', 'Pils aus der Dose', 'Zonenbräu', '0,5 l', 219, null, 50, true, true, 18, false, '{"de":"Herb und frisch. Nur vor Ort, Altersprüfung nötig."}'::jsonb),
  ('b2', 'beer', 'Helles Flasche', 'Zonenbräu', '0,5 l', 229, null, 30, true, true, 18, false, '{"de":"Mild und malzig. Nur vor Ort, Altersprüfung nötig."}'::jsonb),
  ('b3', 'beer', 'Weizen Flasche', 'Zonenbräu', '0,5 l', 279, null, 20, true, true, 18, false, '{"de":"Fruchtig und weich. Nur vor Ort, Altersprüfung nötig."}'::jsonb),
  ('z1', 'sweet', 'Fruchtgummi bunt', 'Zone Sweets', '200 g', 143, 179, 26, true, false, 0, true, '{"de":"Fruchtig und bunt. Testprodukt."}'::jsonb),
  ('z2', 'sweet', 'Lakritz Schnecken', 'Zone Sweets', '150 g', 199, null, 11, true, false, 0, true, '{"de":"Salzig-süß, klassische Form. Testprodukt."}'::jsonb),
  ('z3', 'sweet', 'Brausepulver Mix', 'Zone Sweets', '100 g', 129, null, 17, true, false, 0, true, '{"de":"Prickelnd im Mund. Testprodukt."}'::jsonb),
  ('c1', 'choco', 'Milchschokolade', 'Zone Cacao', '100 g', 189, null, 20, true, false, 0, true, '{"de":"Zart und cremig. Testprodukt."}'::jsonb),
  ('c2', 'choco', 'Zartbitter 70 %', 'Zone Cacao', '100 g', 229, null, 13, true, false, 0, true, '{"de":"Kräftig und dunkel. Testprodukt."}'::jsonb),
  ('c3', 'choco', 'Karamell-Riegel', 'Zone Cacao', '50 g', 129, null, 0, true, false, 0, true, '{"de":"Karamell mit Schokoladenmantel. Testprodukt, ausverkauft."}'::jsonb),
  ('n1', 'snack', 'Paprika-Nüsse', 'Zone Crunch', '200 g', 229, null, 16, true, false, 0, true, '{"de":"Geröstet mit Paprika. Testprodukt."}'::jsonb),
  ('n2', 'snack', 'Salznüsse', 'Zone Crunch', '200 g', 249, null, 19, true, false, 0, true, '{"de":"Leicht gesalzen. Testprodukt."}'::jsonb),
  ('n3', 'snack', 'Laugenbrezel', 'Zone Crunch', '200 g', 199, null, 7, true, false, 0, true, '{"de":"Knusprig und frisch. Testprodukt."}'::jsonb),
  ('ch1', 'chips', 'Chips Classic', 'Zone Crunch', '150 g', 197, 219, 23, true, false, 0, true, '{"de":"Klassisch gesalzen. Testprodukt."}'::jsonb),
  ('ch2', 'chips', 'Chips Sour Cream', 'Zone Crunch', '150 g', 219, null, 12, true, false, 0, true, '{"de":"Cremig-säuerlich. Testprodukt."}'::jsonb),
  ('ch3', 'chips', 'Tortilla Chili', 'Zone Crunch', '125 g', 239, null, 6, true, false, 0, true, '{"de":"Scharf und würzig. Testprodukt."}'::jsonb),
  ('x1', 'intl', 'Kirsch-Limo aus Tschechien', 'Zone World', '330 ml', 249, null, 5, true, false, 0, true, '{"de":"Internationale Auswahl. Testprodukt."}'::jsonb),
  ('x2', 'intl', 'Matcha-Limo aus Japan', 'Zone World', '330 ml', 299, null, 4, true, false, 0, true, '{"de":"Grüner Tee, leicht süß. Testprodukt."}'::jsonb),
  ('x3', 'intl', 'Ginger Beer aus England', 'Zone World', '330 ml', 269, null, 6, true, false, 0, true, '{"de":"Kräftige Ingwernote. Testprodukt."}'::jsonb),
  ('i1', 'eis', 'Milch-Eis Vanille', 'Zone Frost', '90 ml', 189, null, 10, true, false, 0, false, '{"de":"Nur Lieferung und Abholung, kein Versand."}'::jsonb),
  ('i2', 'eis', 'Eis am Stiel Erdbeere', 'Zone Frost', 'Stiel', 159, null, 14, true, false, 0, false, '{"de":"Nur Lieferung und Abholung, kein Versand."}'::jsonb),
  ('i3', 'eis', 'Eis am Stiel Schoko', 'Zone Frost', 'Stiel', 159, null, 0, true, false, 0, false, '{"de":"Nur Lieferung und Abholung. Ausverkauft."}'::jsonb),
  ('o1', 'other', 'Kaugummi Minze', 'Zone Basics', '14 Stück', 99, null, 33, true, false, 0, true, '{"de":"Frisch, zuckerfrei. Testprodukt."}'::jsonb),
  ('o2', 'other', 'Snack-Box klein', 'Zone Basics', 'Set', 499, null, 8, true, false, 0, true, '{"de":"Mix aus Snacks und Süßem. Testprodukt."}'::jsonb)
on conflict (id) do nothing;

insert into public.coupons (code, percent_off, description, is_test) values
  ('ZONE10', 10, '{"de":"10 % auf Snacks & Getränke (Test)","en":"10% off snacks & drinks (test)","ua":"10 % на снеки та напої (тест)","ru":"10 % на снеки и напитки (тест)"}'::jsonb, true),
  ('ZONE5', 5, '{"de":"5 % Willkommensrabatt (Test)","en":"5% welcome discount (test)","ua":"5 % вітальна знижка (тест)","ru":"5 % приветственная скидка (тест)"}'::jsonb, true)
on conflict (code) do nothing;
