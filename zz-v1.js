/* =====================================================================
   ZAPFZONE APP V1 · Konten, Synchronisation, Glücksrad (3 Runden),
   Mitteilungszentrale, echter Z-Club-Stand, Demo-Bestellung über Server.
   Wird nach dem Hauptskript und zz-backend.js geladen, vor zz-motion.js.
   Ohne Backend-Konfiguration bleibt alles im Gerätemodus.
   ===================================================================== */
(function () {
  "use strict";
  var B = window.ZZB || { configured: false, signedIn: function () { return false; }, onChange: function () {} };

  /* ---------------- Wörterbuch V1 (DE · EN · UA · RU) ---------------- */
  var V = {
    de: {
      acc_title: "Dein Konto", acc_guest: "Gastmodus", acc_guest_p: "Ohne Konto bleiben Favoriten, Warenkorb und Einstellungen nur auf diesem Gerät.",
      acc_off: "Konten sind noch nicht freigeschaltet", acc_off_p: "Der ZAPFZONE-Server ist noch nicht verbunden. Alles bleibt auf diesem Gerät. Anmelden ist bald möglich.",
      acc_mis: "Server-Konfiguration fehlerhaft", acc_mis_p: "In zz-config.js stehen ungültige Werte. Die App läuft im Gerätemodus.",
      acc_register: "Konto erstellen", acc_login: "Anmelden", acc_logout: "Abmelden", acc_signed: "Angemeldet als", acc_verified: "E-Mail bestätigt",
      acc_sync_idle: "Synchronisiert", acc_sync_syncing: "Synchronisiere …", acc_sync_error: "Synchronisation fehlgeschlagen", acc_sync_offline: "Offline · wird nachgeholt",
      acc_sync_now: "Jetzt synchronisieren", acc_synced_items: "Profil, Favoriten, Warenkorb, Einstellungen und Bestellungen werden mit deinem Konto auf allen Geräten gespeichert.",
      acc_pw: "Passwort ändern", acc_delete: "Konto löschen", acc_delete_q: "Konto und alle Daten auf dem Server endgültig löschen? Das kann nicht rückgängig gemacht werden.",
      acc_delete_q2: "Zur Bestätigung LÖSCHEN eingeben:", acc_delete_word: "LÖSCHEN", acc_deleted: "Dein Konto wurde gelöscht.",
      acc_bye: "Abgemeldet. Daten deines Kontos bleiben auf dem Server.",
      au_login_t: "Willkommen zurück", au_login_p: "Melde dich mit deiner E-Mail an.", au_reg_t: "Konto erstellen", au_reg_p: "Ein Konto für App und Kiosk. Wir speichern nur, was nötig ist.",
      au_first: "Vorname", au_last: "Nachname (optional)", au_email: "E-Mail", au_pw: "Passwort", au_pw2: "Passwort bestätigen", au_pw_hint: "Mindestens 6 Zeichen, mit Buchstaben und Zahl.",
      au_show: "Anzeigen", au_hide: "Verbergen", au_terms: "Ich akzeptiere die Nutzungsbedingungen und habe die Datenschutzhinweise gelesen.", au_terms_link: "Datenschutzhinweise lesen",
      au_age: "Ich bin mindestens 16 Jahre alt.", au_go_reg: "Konto erstellen", au_go_login: "Anmelden", au_forgot: "Passwort vergessen?", au_have: "Schon ein Konto?", au_new: "Neu hier?",
      au_forgot_t: "Passwort zurücksetzen", au_forgot_p: "Wir schicken dir einen Link, mit dem du ein neues Passwort festlegst.", au_send_link: "Link senden",
      au_forgot_ok: "Wenn ein Konto mit dieser Adresse existiert, ist ein Link unterwegs. Prüfe auch den Spam-Ordner.",
      au_confirm_t: "Bestätige deine E-Mail", au_confirm_p: "Wir haben eine E-Mail an {email} geschickt. Öffne den Link darin, um dein Konto zu aktivieren. Danach kannst du dich anmelden.",
      au_confirm_maybe: "Falls zu dieser Adresse schon ein Konto besteht, melde dich an oder setze dein Passwort zurück.",
      au_resend: "E-Mail erneut senden", au_resend_in: "Erneut senden in {s} s", au_resent: "Bestätigungs-E-Mail erneut gesendet.", au_back_login: "Zur Anmeldung",
      au_new_pw_t: "Neues Passwort", au_new_pw_p: "Lege ein neues Passwort für dein Konto fest.", au_save_pw: "Passwort speichern", au_pw_saved: "Passwort geändert.",
      au_welcome: "Willkommen, {name}!", au_wait: "Bitte warten …", au_cancel: "Abbrechen",
      v_first: "Bitte gib deinen Vornamen ein (2–40 Zeichen).", v_email: "Bitte gib eine gültige E-Mail-Adresse ein.", v_pw: "Mindestens 6 Zeichen, mit Buchstaben und Zahl.",
      v_pw2: "Die Passwörter stimmen nicht überein.", v_terms: "Bitte stimme den Bedingungen zu.", v_age: "Ein Konto ist ab 16 Jahren möglich.", v_pw_req: "Bitte gib dein Passwort ein.",
      e_generic: "Das hat nicht geklappt. Bitte versuche es später erneut.", e_offline: "Keine Verbindung. Prüfe dein Internet und versuche es erneut.",
      e_credentials: "E-Mail oder Passwort ist falsch.", e_not_confirmed: "Deine E-Mail ist noch nicht bestätigt. Prüfe dein Postfach.",
      e_exists: "Zu dieser E-Mail gibt es schon ein Konto.", e_weak: "Das Passwort ist zu schwach.", e_rate: "Zu viele Versuche. Bitte warte ein paar Minuten.",
      e_email: "Diese E-Mail-Adresse wird nicht akzeptiert.", e_signup_off: "Registrierung ist gerade geschlossen.", e_same_pw: "Bitte wähle ein anderes Passwort als bisher.",
      e_smtp: "E-Mail-Versand ist noch nicht eingerichtet. Bitte später erneut versuchen.", e_session: "Deine Sitzung ist abgelaufen. Bitte melde dich neu an.",
      e_not_configured: "Konten sind noch nicht freigeschaltet.",
      onb_or: "oder", onb_account: "Mit Konto anmelden", onb_create: "Konto erstellen", onb_guest_hint: "Ohne Konto weiter: Daten bleiben auf diesem Gerät.", onb_acc_sub: "Dein Konto für die Zone", onb_acc_p: "Ein Konto für App und Kiosk: Z-Club, Glücksrad und Favoriten auf jedem Gerät.", au_ref: "Einladungscode (optional)", v_ref: "Code: ZZ- und 6 Zeichen, z. B. ZZ-AB12CD.",
      pd_title: "Persönliche Daten", pd_phone: "Telefon (optional)", pd_saved: "Gespeichert und synchronisiert.", pd_email_ro: "E-Mail (Anmeldung)",
      cp_title: "Meine Gutscheine", cp_empty: "Noch keine Gutscheine. Gutscheine aus dem Z-Club erscheinen hier.", cp_used: "eingelöst", cp_test: "Test",
      help_title: "Hilfe & Support", help_q1: "Wie bekomme ich echte Z-Points?", help_a1: "Echte Z-Points werden nur nach einem bestätigten Kauf im Kiosk auf dein Konto gebucht. Zeige dafür deinen Mitglieds-QR.",
      help_q2: "Werden Bestellungen schon ausgeliefert?", help_a2: "Noch nicht. Bestellungen in der App sind eine Demo: nichts wird bezahlt, geliefert oder an den Kiosk geschickt.",
      help_q3: "Wie lösche ich mein Konto?", help_a3: "Unter Profil · Dein Konto · Konto löschen. Alle Daten auf dem Server werden entfernt.", help_contact: "Kontakt per E-Mail",
      priv_local: "Gastmodus: Deine Daten liegen nur auf diesem Gerät.", priv_acc: "Mit Konto speichern wir: E-Mail, Vorname, optional Nachname und Telefon, Sprache, Einstellungen, Favoriten, Warenkorb, Demo-Bestellungen und deinen Z-Club-Stand. Du kannst alles jederzeit löschen.",
      priv_draft: "Datenschutzhinweise · Entwurf", priv_body: "Verantwortlich: ZAPFZONE (Kontaktdaten folgen im Impressum). Zweck: Bereitstellung deines Kontos, Synchronisation zwischen Geräten und das Z-Club-Programm. Rechtsgrundlage: Vertrag (Art. 6 Abs. 1 b DSGVO) und Einwilligung (Art. 6 Abs. 1 a). Gespeichert werden E-Mail, Vorname, optional Nachname und Telefon, Sprache, Einstellungen, Favoriten, Warenkorb, Demo-Bestellungen, Z-Club-Buchungen und Spielrunden. Speicherort: Supabase (Region nach Wahl des Betreibers, empfohlen EU/Frankfurt). Deine Rechte: Auskunft, Berichtigung, Löschung (direkt in der App), Einschränkung, Datenübertragbarkeit und Beschwerde bei einer Aufsichtsbehörde. Dieser Text ist ein Entwurf und rechtlich noch nicht geprüft.",
      zc_real: "Echte Z-Points", zc_real_p: "Vom ZAPFZONE-Server, nur für bestätigte Käufe im Kiosk.", zc_member: "Mitgliedsnummer", zc_level: "Stufe",
      zc_next: "Noch {n} bis {lv}", zc_top: "Höchste Stufe erreicht", zc_tx: "Buchungen", zc_tx_empty: "Noch keine Buchungen. Zeige beim nächsten Einkauf deinen Mitglieds-QR.",
      zc_demo_lbl: "Demo-Punkte · nur auf diesem Gerät", zc_login: "Melde dich an, um echte Z-Points zu sammeln.",
      gw_title: "Glücksrad", gw_ready1: "Runde 1 ist bereit", gw_ready: "Runde {r} freigeschaltet", gw_over: "Für heute fertig", gw_lost: "Session beendet",
      gw_rules_t: "Regeln", gw_r1: "Ein Spiel-Durchgang pro Tag mit bis zu 3 Runden.", gw_r2: "Runde 1 ist sofort verfügbar.", gw_r3: "Runde 2: mindestens 50 Game Points in Runde 1.",
      gw_r4: "Runde 3 (Finale): mindestens 70 Game Points in Runde 2.", gw_r5: "Neuer Tag um 00:00 Uhr (Berlin). Nicht genutzte Runden verfallen.", gw_r6: "Keine Zusatz-Runden, auch nicht gegen Geld oder Punkte.",
      gw_r7: "Game Points sind ein eigener Spielstand, getrennt von Z-Points.", gw_round: "Runde {r}", gw_final: "Finale", gw_locked: "gesperrt", gw_open: "bereit", gw_missed: "nicht erreicht",
      gw_goal: "Nächstes Ziel", gw_goal2: "Mindestens 50 Game Points in Runde 1 öffnen Runde 2.", gw_goal3: "Mindestens 70 Game Points in Runde 2 öffnen das Finale.", gw_goal_done: "Alle Runden gespielt. Morgen geht es weiter.",
      gw_goal_final: "Finale freigeschaltet: die letzte Runde des Tages.", gw_goal_fail: "Ziel nicht erreicht. Morgen ab 00:00 Uhr gibt es einen neuen Durchgang.", gw_spin: "Runde {r} drehen", gw_spinning: "Dreht …", gw_next_in: "Neuer Durchgang in {t}",
      gw_pts: "{n} Game Points", gw_today: "Heute", gw_total: "Game Points gesamt", gw_hist: "Heutiger Durchgang", gw_hist_empty: "Heute noch nicht gespielt.",
      gw_unlock: "Runde {r} freigeschaltet!", gw_mode_srv: "Mit Konto: Das Ergebnis wird auf dem ZAPFZONE-Server gezogen und gespeichert. Limits gelten pro Konto.",
      gw_mode_loc: "Gastmodus: Das Ergebnis entsteht auf diesem Gerät. Das ist kein Schutz gegen Manipulation. Mit Konto zieht der Server.",
      gw_err: "Runde konnte nicht gespielt werden.", gw_card: "Bis zu 3 Runden pro Tag", gw_card_p: "Heute: {n} Game Points", gw_cta: "Zum Glücksrad", gw_cta_go: "Jetzt drehen",
      nc_title: "Mitteilungen", nc_all: "Alle", nc_offer: "Angebote", nc_order: "Bestellungen", nc_reward: "Z-Club Rewards", nc_activity: "Aktivitäten", nc_product: "Neue Produkte", nc_personal: "Für dich",
      nc_markall: "Alle gelesen", nc_del: "Löschen", nc_empty: "Keine Mitteilungen in dieser Kategorie.", nc_srv: "vom Server", nc_local: "Mitteilungen aus dieser App. Mit Konto kommen auch Nachrichten von ZAPFZONE dazu.",
      or_srv_fail: "Server nicht erreichbar. Die Demo-Bestellung wurde nur auf diesem Gerät gespeichert.", or_srv_ok: "Demo-Bestellung im Konto gespeichert. Nichts wurde bezahlt oder an den Kiosk geschickt.",
      or_srv_note: "Im Konto gespeichert · Demo", or_local_note: "Nur auf diesem Gerät · Demo"
    },
    en: {
      acc_title: "Your account", acc_guest: "Guest mode", acc_guest_p: "Without an account, favourites, cart and settings stay on this device only.",
      acc_off: "Accounts are not open yet", acc_off_p: "The ZAPFZONE server is not connected yet. Everything stays on this device. Sign-in is coming soon.",
      acc_mis: "Server configuration invalid", acc_mis_p: "zz-config.js contains invalid values. The app runs in device mode.",
      acc_register: "Create account", acc_login: "Sign in", acc_logout: "Sign out", acc_signed: "Signed in as", acc_verified: "E-mail confirmed",
      acc_sync_idle: "Synced", acc_sync_syncing: "Syncing …", acc_sync_error: "Sync failed", acc_sync_offline: "Offline · will catch up",
      acc_sync_now: "Sync now", acc_synced_items: "Profile, favourites, cart, settings and orders are saved with your account on all devices.",
      acc_pw: "Change password", acc_delete: "Delete account", acc_delete_q: "Permanently delete your account and all data on the server? This cannot be undone.",
      acc_delete_q2: "Type DELETE to confirm:", acc_delete_word: "DELETE", acc_deleted: "Your account was deleted.",
      acc_bye: "Signed out. Your account data stays on the server.",
      au_login_t: "Welcome back", au_login_p: "Sign in with your e-mail.", au_reg_t: "Create account", au_reg_p: "One account for app and kiosk. We only store what is needed.",
      au_first: "First name", au_last: "Last name (optional)", au_email: "E-mail", au_pw: "Password", au_pw2: "Confirm password", au_pw_hint: "At least 6 characters with a letter and a number.",
      au_show: "Show", au_hide: "Hide", au_terms: "I accept the terms of use and have read the privacy notice.", au_terms_link: "Read privacy notice",
      au_age: "I am at least 16 years old.", au_go_reg: "Create account", au_go_login: "Sign in", au_forgot: "Forgot password?", au_have: "Already have an account?", au_new: "New here?",
      au_forgot_t: "Reset password", au_forgot_p: "We'll send you a link to set a new password.", au_send_link: "Send link",
      au_forgot_ok: "If an account with this address exists, a link is on its way. Check your spam folder too.",
      au_confirm_t: "Confirm your e-mail", au_confirm_p: "We sent an e-mail to {email}. Open the link in it to activate your account. Then you can sign in.",
      au_confirm_maybe: "If an account already exists for this address, sign in or reset your password.",
      au_resend: "Resend e-mail", au_resend_in: "Resend in {s} s", au_resent: "Confirmation e-mail sent again.", au_back_login: "Back to sign in",
      au_new_pw_t: "New password", au_new_pw_p: "Set a new password for your account.", au_save_pw: "Save password", au_pw_saved: "Password changed.",
      au_welcome: "Welcome, {name}!", au_wait: "Please wait …", au_cancel: "Cancel",
      v_first: "Please enter your first name (2–40 characters).", v_email: "Please enter a valid e-mail address.", v_pw: "At least 6 characters with a letter and a number.",
      v_pw2: "The passwords do not match.", v_terms: "Please accept the terms.", v_age: "Accounts are available from age 16.", v_pw_req: "Please enter your password.",
      e_generic: "That didn't work. Please try again later.", e_offline: "No connection. Check your internet and try again.",
      e_credentials: "E-mail or password is wrong.", e_not_confirmed: "Your e-mail is not confirmed yet. Check your inbox.",
      e_exists: "An account with this e-mail already exists.", e_weak: "The password is too weak.", e_rate: "Too many attempts. Please wait a few minutes.",
      e_email: "This e-mail address is not accepted.", e_signup_off: "Sign-up is closed right now.", e_same_pw: "Please choose a different password.",
      e_smtp: "E-mail sending is not set up yet. Please try again later.", e_session: "Your session expired. Please sign in again.",
      e_not_configured: "Accounts are not open yet.",
      onb_or: "or", onb_account: "Sign in with account", onb_create: "Create account", onb_guest_hint: "Continue without an account: data stays on this device.", onb_acc_sub: "Your account for the zone", onb_acc_p: "One account for app and kiosk: Z-Club, lucky wheel and favourites on every device.", au_ref: "Invite code (optional)", v_ref: "Code: ZZ- and 6 characters, e.g. ZZ-AB12CD.",
      pd_title: "Personal data", pd_phone: "Phone (optional)", pd_saved: "Saved and synced.", pd_email_ro: "E-mail (sign-in)",
      cp_title: "My coupons", cp_empty: "No coupons yet. Coupons from Z-Club appear here.", cp_used: "redeemed", cp_test: "Test",
      help_title: "Help & support", help_q1: "How do I get real Z-Points?", help_a1: "Real Z-Points are booked to your account only after a confirmed purchase in the kiosk. Show your member QR.",
      help_q2: "Are orders delivered already?", help_a2: "Not yet. Orders in the app are a demo: nothing is paid, delivered or sent to the kiosk.",
      help_q3: "How do I delete my account?", help_a3: "Profile · Your account · Delete account. All data on the server is removed.", help_contact: "Contact by e-mail",
      priv_local: "Guest mode: your data stays on this device.", priv_acc: "With an account we store: e-mail, first name, optional last name and phone, language, settings, favourites, cart, demo orders and your Z-Club balance. You can delete everything at any time.",
      priv_draft: "Privacy notice · draft", priv_body: "Controller: ZAPFZONE (contact details will follow in the legal notice). Purpose: providing your account, syncing between devices and the Z-Club programme. Legal basis: contract (Art. 6(1)(b) GDPR) and consent (Art. 6(1)(a)). Stored: e-mail, first name, optional last name and phone, language, settings, favourites, cart, demo orders, Z-Club bookings and game rounds. Location: Supabase (region chosen by the operator, EU/Frankfurt recommended). Your rights: access, rectification, erasure (directly in the app), restriction, portability and complaint to a supervisory authority. This text is a draft and has not been legally reviewed.",
      zc_real: "Real Z-Points", zc_real_p: "From the ZAPFZONE server, only for confirmed purchases in the kiosk.", zc_member: "Member number", zc_level: "Level",
      zc_next: "{n} more to {lv}", zc_top: "Top level reached", zc_tx: "Bookings", zc_tx_empty: "No bookings yet. Show your member QR at your next purchase.",
      zc_demo_lbl: "Demo points · this device only", zc_login: "Sign in to collect real Z-Points.",
      gw_title: "Lucky wheel", gw_ready1: "Round 1 is ready", gw_ready: "Round {r} unlocked", gw_over: "Done for today", gw_lost: "Session over",
      gw_rules_t: "Rules", gw_r1: "One game session per day with up to 3 rounds.", gw_r2: "Round 1 is available right away.", gw_r3: "Round 2: at least 50 Game Points in round 1.",
      gw_r4: "Round 3 (final): at least 70 Game Points in round 2.", gw_r5: "New day at midnight (Berlin). Unused rounds expire.", gw_r6: "No extra rounds, not for money or points.",
      gw_r7: "Game Points are a separate score, apart from Z-Points.", gw_round: "Round {r}", gw_final: "Final", gw_locked: "locked", gw_open: "ready", gw_missed: "not reached",
      gw_goal: "Next goal", gw_goal2: "At least 50 Game Points in round 1 unlock round 2.", gw_goal3: "At least 70 Game Points in round 2 unlock the final.", gw_goal_done: "All rounds played. See you tomorrow.",
      gw_goal_final: "Final unlocked: the last round of the day.", gw_goal_fail: "Goal not reached. A new session starts tomorrow at midnight.", gw_spin: "Spin round {r}", gw_spinning: "Spinning …", gw_next_in: "New session in {t}",
      gw_pts: "{n} Game Points", gw_today: "Today", gw_total: "Total Game Points", gw_hist: "Today's session", gw_hist_empty: "Not played today yet.",
      gw_unlock: "Round {r} unlocked!", gw_mode_srv: "With an account: the result is drawn and stored on the ZAPFZONE server. Limits apply per account.",
      gw_mode_loc: "Guest mode: the result is created on this device. This is no protection against tampering. With an account the server draws.",
      gw_err: "The round could not be played.", gw_card: "Up to 3 rounds per day", gw_card_p: "Today: {n} Game Points", gw_cta: "Open lucky wheel", gw_cta_go: "Spin now",
      nc_title: "Notifications", nc_all: "All", nc_offer: "Offers", nc_order: "Orders", nc_reward: "Z-Club rewards", nc_activity: "Activities", nc_product: "New products", nc_personal: "For you",
      nc_markall: "Mark all read", nc_del: "Delete", nc_empty: "No notifications in this category.", nc_srv: "from server", nc_local: "Notifications from this app. With an account, messages from ZAPFZONE are added.",
      or_srv_fail: "Server unreachable. The demo order was saved on this device only.", or_srv_ok: "Demo order saved to your account. Nothing was paid or sent to the kiosk.",
      or_srv_note: "Saved to account · demo", or_local_note: "This device only · demo"
    },
    ua: {
      acc_title: "Твій акаунт", acc_guest: "Гостьовий режим", acc_guest_p: "Без акаунта обране, кошик і налаштування зберігаються лише на цьому пристрої.",
      acc_off: "Акаунти ще не відкриті", acc_off_p: "Сервер ZAPFZONE ще не підключено. Усе зберігається на цьому пристрої. Вхід з'явиться найближчим часом.",
      acc_mis: "Помилка конфігурації сервера", acc_mis_p: "У zz-config.js неправильні значення. Застосунок працює в режимі пристрою.",
      acc_register: "Створити акаунт", acc_login: "Увійти", acc_logout: "Вийти", acc_signed: "Ви увійшли як", acc_verified: "E-mail підтверджено",
      acc_sync_idle: "Синхронізовано", acc_sync_syncing: "Синхронізація …", acc_sync_error: "Помилка синхронізації", acc_sync_offline: "Офлайн · буде надіслано пізніше",
      acc_sync_now: "Синхронізувати", acc_synced_items: "Профіль, обране, кошик, налаштування й замовлення зберігаються в акаунті на всіх пристроях.",
      acc_pw: "Змінити пароль", acc_delete: "Видалити акаунт", acc_delete_q: "Остаточно видалити акаунт і всі дані на сервері? Це не можна скасувати.",
      acc_delete_q2: "Для підтвердження введіть ВИДАЛИТИ:", acc_delete_word: "ВИДАЛИТИ", acc_deleted: "Акаунт видалено.",
      acc_bye: "Ви вийшли. Дані акаунта залишаються на сервері.",
      au_login_t: "З поверненням", au_login_p: "Увійди за допомогою e-mail.", au_reg_t: "Створити акаунт", au_reg_p: "Один акаунт для застосунку та кіоску. Зберігаємо лише необхідне.",
      au_first: "Ім'я", au_last: "Прізвище (необов'язково)", au_email: "E-mail", au_pw: "Пароль", au_pw2: "Підтвердь пароль", au_pw_hint: "Щонайменше 6 символів, з літерою та цифрою.",
      au_show: "Показати", au_hide: "Сховати", au_terms: "Я приймаю умови користування та ознайомився з політикою конфіденційності.", au_terms_link: "Політика конфіденційності",
      au_age: "Мені щонайменше 16 років.", au_go_reg: "Створити акаунт", au_go_login: "Увійти", au_forgot: "Забули пароль?", au_have: "Вже є акаунт?", au_new: "Вперше тут?",
      au_forgot_t: "Скидання пароля", au_forgot_p: "Ми надішлемо посилання для нового пароля.", au_send_link: "Надіслати посилання",
      au_forgot_ok: "Якщо акаунт з цією адресою існує, посилання вже в дорозі. Перевір також спам.",
      au_confirm_t: "Підтвердь e-mail", au_confirm_p: "Ми надіслали лист на {email}. Відкрий посилання в ньому, щоб активувати акаунт. Після цього можна увійти.",
      au_confirm_maybe: "Якщо для цієї адреси вже є акаунт, увійди або скинь пароль.",
      au_resend: "Надіслати ще раз", au_resend_in: "Повторно через {s} с", au_resent: "Лист підтвердження надіслано ще раз.", au_back_login: "До входу",
      au_new_pw_t: "Новий пароль", au_new_pw_p: "Встанови новий пароль для акаунта.", au_save_pw: "Зберегти пароль", au_pw_saved: "Пароль змінено.",
      au_welcome: "Вітаємо, {name}!", au_wait: "Зачекай …", au_cancel: "Скасувати",
      v_first: "Введи ім'я (2–40 символів).", v_email: "Введи правильну e-mail адресу.", v_pw: "Щонайменше 6 символів, з літерою та цифрою.",
      v_pw2: "Паролі не збігаються.", v_terms: "Прийми умови.", v_age: "Акаунт доступний з 16 років.", v_pw_req: "Введи пароль.",
      e_generic: "Не вдалося. Спробуй пізніше.", e_offline: "Немає з'єднання. Перевір інтернет і спробуй ще раз.",
      e_credentials: "Неправильний e-mail або пароль.", e_not_confirmed: "E-mail ще не підтверджено. Перевір пошту.",
      e_exists: "Акаунт з цим e-mail вже існує.", e_weak: "Пароль занадто слабкий.", e_rate: "Забагато спроб. Зачекай кілька хвилин.",
      e_email: "Ця адреса не приймається.", e_signup_off: "Реєстрацію зараз закрито.", e_same_pw: "Обери інший пароль.",
      e_smtp: "Надсилання листів ще не налаштовано. Спробуй пізніше.", e_session: "Сесія закінчилась. Увійди знову.",
      e_not_configured: "Акаунти ще не відкриті.",
      onb_or: "або", onb_account: "Увійти в акаунт", onb_create: "Створити акаунт", onb_guest_hint: "Без акаунта: дані залишаються на цьому пристрої.", onb_acc_sub: "Твій акаунт для Zone", onb_acc_p: "Один акаунт для застосунку й кіоску: Z-Club, колесо фортуни й улюблене на будь-якому пристрої.", au_ref: "Код запрошення (необов'язково)", v_ref: "Код: ZZ- і 6 символів, напр. ZZ-AB12CD.",
      pd_title: "Особисті дані", pd_phone: "Телефон (необов'язково)", pd_saved: "Збережено й синхронізовано.", pd_email_ro: "E-mail (вхід)",
      cp_title: "Мої купони", cp_empty: "Купонів ще немає. Купони Z-Club з'являться тут.", cp_used: "використано", cp_test: "Тест",
      help_title: "Допомога та підтримка", help_q1: "Як отримати справжні Z-Points?", help_a1: "Справжні Z-Points нараховуються лише після підтвердженої покупки в кіоску. Покажи свій QR учасника.",
      help_q2: "Замовлення вже доставляються?", help_a2: "Ще ні. Замовлення в застосунку — демо: нічого не оплачується, не доставляється й не надсилається в кіоск.",
      help_q3: "Як видалити акаунт?", help_a3: "Профіль · Твій акаунт · Видалити акаунт. Усі дані на сервері буде видалено.", help_contact: "Написати e-mail",
      priv_local: "Гостьовий режим: дані лише на цьому пристрої.", priv_acc: "З акаунтом ми зберігаємо: e-mail, ім'я, за бажанням прізвище й телефон, мову, налаштування, обране, кошик, демо-замовлення і баланс Z-Club. Ти можеш усе видалити будь-коли.",
      priv_draft: "Політика конфіденційності · чернетка", priv_body: "Відповідальний: ZAPFZONE (контакти будуть в Impressum). Мета: робота акаунта, синхронізація між пристроями та програма Z-Club. Правова основа: договір (ст. 6(1)(b) GDPR) і згода (ст. 6(1)(a)). Зберігаються: e-mail, ім'я, за бажанням прізвище й телефон, мова, налаштування, обране, кошик, демо-замовлення, операції Z-Club та ігрові раунди. Місце: Supabase (регіон обирає оператор, рекомендовано ЄС/Франкфурт). Твої права: доступ, виправлення, видалення (прямо в застосунку), обмеження, перенесення та скарга до наглядового органу. Цей текст — чернетка, юридично не перевірений.",
      zc_real: "Справжні Z-Points", zc_real_p: "Із сервера ZAPFZONE, лише за підтверджені покупки в кіоску.", zc_member: "Номер учасника", zc_level: "Рівень",
      zc_next: "Ще {n} до {lv}", zc_top: "Найвищий рівень", zc_tx: "Операції", zc_tx_empty: "Операцій ще немає. Покажи QR учасника під час наступної покупки.",
      zc_demo_lbl: "Демо-бали · лише на цьому пристрої", zc_login: "Увійди, щоб збирати справжні Z-Points.",
      gw_title: "Колесо фортуни", gw_ready1: "Раунд 1 готовий", gw_ready: "Раунд {r} відкрито", gw_over: "На сьогодні все", gw_lost: "Сесію завершено",
      gw_rules_t: "Правила", gw_r1: "Одна ігрова сесія на день, до 3 раундів.", gw_r2: "Раунд 1 доступний одразу.", gw_r3: "Раунд 2: щонайменше 50 Game Points у раунді 1.",
      gw_r4: "Раунд 3 (фінал): щонайменше 70 Game Points у раунді 2.", gw_r5: "Новий день о 00:00 (за Берліном). Невикористані раунди згорають.", gw_r6: "Жодних додаткових раундів, ні за гроші, ні за бали.",
      gw_r7: "Game Points — окремий рахунок, не Z-Points.", gw_round: "Раунд {r}", gw_final: "Фінал", gw_locked: "закрито", gw_open: "готово", gw_missed: "не досягнуто",
      gw_goal: "Наступна ціль", gw_goal2: "Щонайменше 50 Game Points у раунді 1 відкривають раунд 2.", gw_goal3: "Щонайменше 70 Game Points у раунді 2 відкривають фінал.", gw_goal_done: "Усі раунди зіграно. До завтра.",
      gw_goal_final: "Фінал відкрито: останній раунд дня.", gw_goal_fail: "Ціль не досягнуто. Нова сесія завтра о 00:00.", gw_spin: "Крутити раунд {r}", gw_spinning: "Крутиться …", gw_next_in: "Нова сесія через {t}",
      gw_pts: "{n} Game Points", gw_today: "Сьогодні", gw_total: "Усього Game Points", gw_hist: "Сьогоднішня сесія", gw_hist_empty: "Сьогодні ще не грали.",
      gw_unlock: "Раунд {r} відкрито!", gw_mode_srv: "З акаунтом: результат визначає й зберігає сервер ZAPFZONE. Ліміти діють для акаунта.",
      gw_mode_loc: "Гостьовий режим: результат створюється на цьому пристрої. Це не захист від маніпуляцій. З акаунтом результат визначає сервер.",
      gw_err: "Раунд не вдалося зіграти.", gw_card: "До 3 раундів на день", gw_card_p: "Сьогодні: {n} Game Points", gw_cta: "До колеса", gw_cta_go: "Крутити",
      nc_title: "Сповіщення", nc_all: "Усі", nc_offer: "Пропозиції", nc_order: "Замовлення", nc_reward: "Нагороди Z-Club", nc_activity: "Активності", nc_product: "Нові товари", nc_personal: "Для тебе",
      nc_markall: "Прочитати всі", nc_del: "Видалити", nc_empty: "У цій категорії сповіщень немає.", nc_srv: "із сервера", nc_local: "Сповіщення застосунку. З акаунтом додаються повідомлення від ZAPFZONE.",
      or_srv_fail: "Сервер недоступний. Демо-замовлення збережено лише на цьому пристрої.", or_srv_ok: "Демо-замовлення збережено в акаунті. Нічого не оплачено й не надіслано в кіоск.",
      or_srv_note: "В акаунті · демо", or_local_note: "Лише на цьому пристрої · демо"
    },
    ru: {
      acc_title: "Твой аккаунт", acc_guest: "Гостевой режим", acc_guest_p: "Без аккаунта избранное, корзина и настройки хранятся только на этом устройстве.",
      acc_off: "Аккаунты ещё не открыты", acc_off_p: "Сервер ZAPFZONE ещё не подключён. Всё хранится на этом устройстве. Вход появится в ближайшее время.",
      acc_mis: "Ошибка конфигурации сервера", acc_mis_p: "В zz-config.js неверные значения. Приложение работает в режиме устройства.",
      acc_register: "Создать аккаунт", acc_login: "Войти", acc_logout: "Выйти", acc_signed: "Вы вошли как", acc_verified: "E-mail подтверждён",
      acc_sync_idle: "Синхронизировано", acc_sync_syncing: "Синхронизация …", acc_sync_error: "Ошибка синхронизации", acc_sync_offline: "Офлайн · отправим позже",
      acc_sync_now: "Синхронизировать", acc_synced_items: "Профиль, избранное, корзина, настройки и заказы сохраняются в аккаунте на всех устройствах.",
      acc_pw: "Сменить пароль", acc_delete: "Удалить аккаунт", acc_delete_q: "Окончательно удалить аккаунт и все данные на сервере? Это нельзя отменить.",
      acc_delete_q2: "Для подтверждения введите УДАЛИТЬ:", acc_delete_word: "УДАЛИТЬ", acc_deleted: "Аккаунт удалён.",
      acc_bye: "Вы вышли. Данные аккаунта остаются на сервере.",
      au_login_t: "С возвращением", au_login_p: "Войди с помощью e-mail.", au_reg_t: "Создать аккаунт", au_reg_p: "Один аккаунт для приложения и киоска. Храним только необходимое.",
      au_first: "Имя", au_last: "Фамилия (необязательно)", au_email: "E-mail", au_pw: "Пароль", au_pw2: "Повтори пароль", au_pw_hint: "Минимум 6 символов, с буквой и цифрой.",
      au_show: "Показать", au_hide: "Скрыть", au_terms: "Я принимаю условия использования и ознакомился с политикой конфиденциальности.", au_terms_link: "Политика конфиденциальности",
      au_age: "Мне не меньше 16 лет.", au_go_reg: "Создать аккаунт", au_go_login: "Войти", au_forgot: "Забыли пароль?", au_have: "Уже есть аккаунт?", au_new: "Впервые здесь?",
      au_forgot_t: "Сброс пароля", au_forgot_p: "Мы отправим ссылку для нового пароля.", au_send_link: "Отправить ссылку",
      au_forgot_ok: "Если аккаунт с этим адресом существует, ссылка уже в пути. Проверь также спам.",
      au_confirm_t: "Подтверди e-mail", au_confirm_p: "Мы отправили письмо на {email}. Открой ссылку в нём, чтобы активировать аккаунт. После этого можно войти.",
      au_confirm_maybe: "Если для этого адреса уже есть аккаунт, войди или сбрось пароль.",
      au_resend: "Отправить ещё раз", au_resend_in: "Повторно через {s} с", au_resent: "Письмо подтверждения отправлено ещё раз.", au_back_login: "Ко входу",
      au_new_pw_t: "Новый пароль", au_new_pw_p: "Задай новый пароль для аккаунта.", au_save_pw: "Сохранить пароль", au_pw_saved: "Пароль изменён.",
      au_welcome: "Добро пожаловать, {name}!", au_wait: "Подожди …", au_cancel: "Отмена",
      v_first: "Введи имя (2–40 символов).", v_email: "Введи корректный e-mail.", v_pw: "Минимум 6 символов, с буквой и цифрой.",
      v_pw2: "Пароли не совпадают.", v_terms: "Прими условия.", v_age: "Аккаунт доступен с 16 лет.", v_pw_req: "Введи пароль.",
      e_generic: "Не получилось. Попробуй позже.", e_offline: "Нет соединения. Проверь интернет и попробуй снова.",
      e_credentials: "Неверный e-mail или пароль.", e_not_confirmed: "E-mail ещё не подтверждён. Проверь почту.",
      e_exists: "Аккаунт с этим e-mail уже существует.", e_weak: "Пароль слишком слабый.", e_rate: "Слишком много попыток. Подожди несколько минут.",
      e_email: "Этот адрес не принимается.", e_signup_off: "Регистрация сейчас закрыта.", e_same_pw: "Выбери другой пароль.",
      e_smtp: "Отправка писем ещё не настроена. Попробуй позже.", e_session: "Сессия истекла. Войди снова.",
      e_not_configured: "Аккаунты ещё не открыты.",
      onb_or: "или", onb_account: "Войти в аккаунт", onb_create: "Создать аккаунт", onb_guest_hint: "Без аккаунта: данные остаются на этом устройстве.", onb_acc_sub: "Твой аккаунт для Zone", onb_acc_p: "Один аккаунт для приложения и киоска: Z-Club, колесо удачи и избранное на любом устройстве.", au_ref: "Код приглашения (необязательно)", v_ref: "Код: ZZ- и 6 символов, напр. ZZ-AB12CD.",
      pd_title: "Личные данные", pd_phone: "Телефон (необязательно)", pd_saved: "Сохранено и синхронизировано.", pd_email_ro: "E-mail (вход)",
      cp_title: "Мои купоны", cp_empty: "Купонов пока нет. Купоны Z-Club появятся здесь.", cp_used: "использован", cp_test: "Тест",
      help_title: "Помощь и поддержка", help_q1: "Как получить настоящие Z-Points?", help_a1: "Настоящие Z-Points начисляются только после подтверждённой покупки в киоске. Покажи свой QR участника.",
      help_q2: "Заказы уже доставляются?", help_a2: "Пока нет. Заказы в приложении — демо: ничего не оплачивается, не доставляется и не передаётся в киоск.",
      help_q3: "Как удалить аккаунт?", help_a3: "Профиль · Твой аккаунт · Удалить аккаунт. Все данные на сервере будут удалены.", help_contact: "Написать на e-mail",
      priv_local: "Гостевой режим: данные только на этом устройстве.", priv_acc: "С аккаунтом мы храним: e-mail, имя, по желанию фамилию и телефон, язык, настройки, избранное, корзину, демо-заказы и баланс Z-Club. Ты можешь всё удалить в любой момент.",
      priv_draft: "Политика конфиденциальности · черновик", priv_body: "Ответственный: ZAPFZONE (контакты будут в Impressum). Цель: работа аккаунта, синхронизация между устройствами и программа Z-Club. Правовая основа: договор (ст. 6(1)(b) GDPR) и согласие (ст. 6(1)(a)). Хранятся: e-mail, имя, по желанию фамилия и телефон, язык, настройки, избранное, корзина, демо-заказы, операции Z-Club и игровые раунды. Место: Supabase (регион выбирает оператор, рекомендуется ЕС/Франкфурт). Твои права: доступ, исправление, удаление (прямо в приложении), ограничение, переносимость и жалоба в надзорный орган. Этот текст — черновик, юридически не проверен.",
      zc_real: "Настоящие Z-Points", zc_real_p: "С сервера ZAPFZONE, только за подтверждённые покупки в киоске.", zc_member: "Номер участника", zc_level: "Уровень",
      zc_next: "Ещё {n} до {lv}", zc_top: "Высший уровень", zc_tx: "Операции", zc_tx_empty: "Операций пока нет. Покажи QR участника при следующей покупке.",
      zc_demo_lbl: "Демо-баллы · только на этом устройстве", zc_login: "Войди, чтобы собирать настоящие Z-Points.",
      gw_title: "Колесо удачи", gw_ready1: "Раунд 1 готов", gw_ready: "Раунд {r} открыт", gw_over: "На сегодня всё", gw_lost: "Сессия завершена",
      gw_rules_t: "Правила", gw_r1: "Одна игровая сессия в день, до 3 раундов.", gw_r2: "Раунд 1 доступен сразу.", gw_r3: "Раунд 2: минимум 50 Game Points в раунде 1.",
      gw_r4: "Раунд 3 (финал): минимум 70 Game Points в раунде 2.", gw_r5: "Новый день в 00:00 (по Берлину). Неиспользованные раунды сгорают.", gw_r6: "Никаких дополнительных раундов, ни за деньги, ни за баллы.",
      gw_r7: "Game Points — отдельный счёт, не Z-Points.", gw_round: "Раунд {r}", gw_final: "Финал", gw_locked: "закрыт", gw_open: "готов", gw_missed: "не достигнут",
      gw_goal: "Следующая цель", gw_goal2: "Минимум 50 Game Points в раунде 1 открывают раунд 2.", gw_goal3: "Минимум 70 Game Points в раунде 2 открывают финал.", gw_goal_done: "Все раунды сыграны. До завтра.",
      gw_goal_final: "Финал открыт: последний раунд дня.", gw_goal_fail: "Цель не достигнута. Новая сессия завтра в 00:00.", gw_spin: "Крутить раунд {r}", gw_spinning: "Крутится …", gw_next_in: "Новая сессия через {t}",
      gw_pts: "{n} Game Points", gw_today: "Сегодня", gw_total: "Всего Game Points", gw_hist: "Сегодняшняя сессия", gw_hist_empty: "Сегодня ещё не играли.",
      gw_unlock: "Раунд {r} открыт!", gw_mode_srv: "С аккаунтом: результат определяет и сохраняет сервер ZAPFZONE. Лимиты действуют для аккаунта.",
      gw_mode_loc: "Гостевой режим: результат создаётся на этом устройстве. Это не защита от манипуляций. С аккаунтом результат определяет сервер.",
      gw_err: "Раунд не удалось сыграть.", gw_card: "До 3 раундов в день", gw_card_p: "Сегодня: {n} Game Points", gw_cta: "К колесу", gw_cta_go: "Крутить",
      nc_title: "Уведомления", nc_all: "Все", nc_offer: "Предложения", nc_order: "Заказы", nc_reward: "Награды Z-Club", nc_activity: "Активности", nc_product: "Новые товары", nc_personal: "Для тебя",
      nc_markall: "Прочитать все", nc_del: "Удалить", nc_empty: "В этой категории уведомлений нет.", nc_srv: "с сервера", nc_local: "Уведомления приложения. С аккаунтом добавляются сообщения от ZAPFZONE.",
      or_srv_fail: "Сервер недоступен. Демо-заказ сохранён только на этом устройстве.", or_srv_ok: "Демо-заказ сохранён в аккаунте. Ничего не оплачено и не передано в киоск.",
      or_srv_note: "В аккаунте · демо", or_local_note: "Только на этом устройстве · демо"
    }
  };
  function lang() { var l = (typeof S !== "undefined" && S && S.lang) || "de"; return V[l] ? l : "de"; }
  function T(k, p) {
    var s = (V[lang()] && V[lang()][k]) || V.de[k] || k;
    return String(s).replace(/\{(\w+)\}/g, function (_, x) { return p && p[x] != null ? p[x] : ""; });
  }
  window.zzT = T;
  window.zzV1Check = function () {
    var bad = []; Object.keys(V).forEach(function (l) { Object.keys(V.de).forEach(function (k) { if (!V[l][k]) bad.push(l + "." + k); }); });
    return bad;
  };

  /* Textanpassungen im Hauptwörterbuch (DE, EN, UA, RU; PL/TR übernehmen EN) */
  function tx(k, de, en, ua, ru) { TX[k] = [de, en, ua, ru, en, en]; }
  tx("demo", "Demo", "Demo", "Демо", "Демо");
  tx("pr_test", "Testpreis", "Test price", "Тестова ціна", "Тестовая цена");
  tx("cl_note", "Demo-Punkte aus Tagesbonus, Quiz und Missionen zählen nur auf diesem Gerät. Echte Z-Points gibt es nur für bestätigte Käufe im Kiosk.", "Demo points from daily bonus, quiz and missions count on this device only. Real Z-Points come only from confirmed purchases in the kiosk.", "Демо-бали за щоденний бонус, квіз і місії рахуються лише на цьому пристрої. Справжні Z-Points — тільки за підтверджені покупки в кіоску.", "Демо-баллы за ежедневный бонус, квиз и миссии считаются только на этом устройстве. Настоящие Z-Points — только за подтверждённые покупки в киоске.");
  tx("rw1", "Willkommen im Club", "Welcome to the club", "Ласкаво просимо до клубу", "Добро пожаловать в клуб");
  tx("rw2", "5 % Gutschein (Demo)", "5% coupon (demo)", "Купон 5 % (демо)", "Купон 5 % (демо)");
  tx("rw3", "Gratis-Getränk (Demo)", "Free drink (demo)", "Безкоштовний напій (демо)", "Бесплатный напиток (демо)");
  tx("rw4", "VIP-Events (Demo)", "VIP events (demo)", "VIP-події (демо)", "VIP-события (демо)");
  tx("wh_tag", "Bis zu 3 Runden pro Tag", "Up to 3 rounds per day", "До 3 раундів на день", "До 3 раундов в день");
  tx("zr_wheel_free", "Im Glücksrad spielst du einmal am Tag bis zu drei Runden. Ab 50 Game Points in Runde 1 öffnet sich Runde 2, ab 70 in Runde 2 das Finale.", "The lucky wheel gives you one daily session with up to three rounds. 50 Game Points in round 1 unlock round 2, 70 in round 2 unlock the final.", "Колесо фортуни: одна сесія на день, до трьох раундів. 50 Game Points у раунді 1 відкривають раунд 2, 70 у раунді 2 — фінал.", "Колесо удачи: одна сессия в день, до трёх раундов. 50 Game Points в раунде 1 открывают раунд 2, 70 в раунде 2 — финал.");
  tx("zr_wheel_done", "Im Glücksrad spielst du einmal am Tag bis zu drei Runden.", "The lucky wheel gives you one daily session with up to three rounds.", "Колесо фортуни: одна сесія на день, до трьох раундів.", "Колесо удачи: одна сессия в день, до трёх раундов.");
  tx("co_pay_p", "Demo: Es wird nichts bezahlt und nichts abgebucht. Ein Zahlungsanbieter ist nicht angebunden.", "Demo: nothing is paid or charged. No payment provider is connected.", "Демо: нічого не оплачується і не списується. Платіжний сервіс не підключено.", "Демо: ничего не оплачивается и не списывается. Платёжный сервис не подключён.");
  tx("co_done_p", "Demo: Es wurde nichts bezahlt, nichts versendet und nichts an den Kiosk übermittelt.", "Demo: nothing was paid, shipped or sent to the kiosk.", "Демо: нічого не оплачено, не відправлено і не передано в кіоск.", "Демо: ничего не оплачено, не отправлено и не передано в киоск.");
  tx("co_place", "Demo-Bestellung abschicken", "Place demo order", "Надіслати демо-замовлення", "Оформить демо-заказ");
  tx("co_done", "Demo-Bestellung erstellt", "Demo order created", "Демо-замовлення створено", "Демо-заказ создан");
  tx("sh_sub", "Getränke, Snacks, Eis und mehr aus deinem Kiosk.", "Drinks, snacks, ice cream and more from your kiosk.", "Напої, снеки, морозиво та інше з твого кіоску.", "Напитки, снеки, мороженое и другое из твоего киоска.");
  tx("co_stamp", "Stempel gibt es nur für echte Käufe im Kiosk.", "Stamps are given only for real purchases in the kiosk.", "Штампи даються лише за справжні покупки в кіоску.", "Штампы даются только за настоящие покупки в киоске.");

  /* ---------------- kleine Helfer ---------------- */
  function h(s) { return esc(s == null ? "" : String(s)); }
  function busy(btn, on) { if (!btn) return; if (on) { btn.dataset.lbl = btn.innerHTML; btn.disabled = true; btn.innerHTML = '<span class="v1-spin" aria-hidden="true"></span>' + h(T("au_wait")); } else { btn.disabled = false; if (btn.dataset.lbl) btn.innerHTML = btn.dataset.lbl; } }
  function errText(e) { var k = B.errKey ? B.errKey(e) : "e_generic"; if (e && e.code === "not_configured") k = "e_not_configured"; return T(k); }
  function emailOk(v) { return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v); }
  function pwOk(v) { return v.length >= 6 && /[A-Za-zÄÖÜäöüß]/.test(v) && /\d/.test(v); }
  function field(id, label, type, extra, val) {
    return '<div class="fg"><label class="flbl" for="' + id + '">' + h(label) + '</label>' +
      (type === "password" ? '<div class="v1-pw"><input class="field" id="' + id + '" type="password" ' + (extra || "") + '><button type="button" class="v1-eye" data-eye="' + id + '" aria-pressed="false">' + h(T("au_show")) + '</button></div>'
        : '<input class="field" id="' + id + '" type="' + (type || "text") + '" value="' + h(val || "") + '" ' + (extra || "") + '>') +
      '<div class="ferr" id="' + id + 'Err" aria-live="polite"></div></div>';
  }
  function setErr(id, msg) { var e = document.getElementById(id + "Err"), f = document.getElementById(id); if (e) e.textContent = msg || ""; if (f) { if (msg) f.setAttribute("aria-invalid", "true"); else f.removeAttribute("aria-invalid"); } }
  function bindEyes(root) {
    root.querySelectorAll("[data-eye]").forEach(function (b) {
      b.onclick = function () { var f = document.getElementById(b.dataset.eye); var on = f.type === "password"; f.type = on ? "text" : "password"; b.textContent = on ? T("au_hide") : T("au_show"); b.setAttribute("aria-pressed", String(on)); };
    });
  }
  function rerender() { try { if (!$("#app").hidden && typeof cur !== "undefined") render(cur); } catch (e) { /* ignore */ } }

  /* ---------------- Anmeldung / Registrierung (Sheet) ---------------- */
  var resendUntil = 0, resendTimer = null;
  function openAuth(mode, data) {
    data = data || {};
    if (!B.configured) { toast(T("e_not_configured")); return; }
    var body = "";
    if (mode === "login") {
      body = '<div class="v1-au"><div class="eyebrow">ZAPFZONE</div><h2 class="v1-au-h">' + h(T("au_login_t")) + '</h2><p class="muted">' + h(T("au_login_p")) + '</p>' +
        '<form id="auForm" novalidate>' + field("auMail", T("au_email"), "email", 'autocomplete="email" inputmode="email" maxlength="120" required', data.email) +
        field("auPw", T("au_pw"), "password", 'autocomplete="current-password" maxlength="72" required') +
        '<div class="ferr" id="auErr" role="alert"></div><div id="auExtra"></div>' +
        '<button class="btn primary" id="auGo" type="submit">' + h(T("au_go_login")) + '</button></form>' +
        '<button class="linkbtn v1-link" id="auForgot">' + h(T("au_forgot")) + '</button>' +
        '<p class="v1-alt">' + h(T("au_new")) + ' <button class="linkbtn" id="auToReg">' + h(T("au_go_reg")) + '</button></p></div>';
    } else if (mode === "register") {
      body = '<div class="v1-au"><div class="eyebrow">ZAPFZONE</div><h2 class="v1-au-h">' + h(T("au_reg_t")) + '</h2><p class="muted">' + h(T("au_reg_p")) + '</p>' +
        '<form id="auForm" novalidate><div class="grid2">' + field("auFirst", T("au_first"), "text", 'autocomplete="given-name" maxlength="40" required', data.first || (S.name || "")) +
        field("auLast", T("au_last"), "text", 'autocomplete="family-name" maxlength="60"') + '</div>' +
        field("auMail", T("au_email"), "email", 'autocomplete="email" inputmode="email" maxlength="120" required', data.email) +
        field("auPw", T("au_pw"), "password", 'autocomplete="new-password" maxlength="72" required aria-describedby="auPwHint"') +
        '<p class="v1-hint" id="auPwHint">' + h(T("au_pw_hint")) + '</p>' +
        field("auPw2", T("au_pw2"), "password", 'autocomplete="new-password" maxlength="72" required') +
        field("auRef", T("au_ref"), "text", 'autocomplete="off" autocapitalize="characters" maxlength="9" placeholder="ZZ-XXXXXX"', data.ref || refCode()) +
        '<label class="check"><input type="checkbox" id="auAge"><span>' + h(T("au_age")) + '</span></label><div class="ferr" id="auAgeErr"></div>' +
        '<label class="check"><input type="checkbox" id="auTerms"><span>' + h(T("au_terms")) + ' <button type="button" class="linkbtn" id="auPriv">' + h(T("au_terms_link")) + '</button></span></label><div class="ferr" id="auTermsErr"></div>' +
        '<div class="ferr" id="auErr" role="alert"></div>' +
        '<button class="btn primary" id="auGo" type="submit">' + h(T("au_go_reg")) + '</button></form>' +
        '<p class="v1-alt">' + h(T("au_have")) + ' <button class="linkbtn" id="auToLogin">' + h(T("au_go_login")) + '</button></p></div>';
    } else if (mode === "forgot") {
      body = '<div class="v1-au"><h2 class="v1-au-h">' + h(T("au_forgot_t")) + '</h2><p class="muted">' + h(T("au_forgot_p")) + '</p>' +
        '<form id="auForm" novalidate>' + field("auMail", T("au_email"), "email", 'autocomplete="email" inputmode="email" maxlength="120" required', data.email) +
        '<div class="ferr" id="auErr" role="alert"></div><div class="v1-ok" id="auOk" role="status"></div>' +
        '<button class="btn primary" id="auGo" type="submit">' + h(T("au_send_link")) + '</button></form>' +
        '<button class="linkbtn v1-link" id="auToLogin">' + h(T("au_back_login")) + '</button></div>';
    } else if (mode === "confirm") {
      body = '<div class="v1-au v1-center"><div class="v1-mail" aria-hidden="true">' + (typeof ICON === "function" ? ICON("bell", 30) : "✉") + '</div><h2 class="v1-au-h">' + h(T("au_confirm_t")) + '</h2>' +
        '<p>' + h(T("au_confirm_p", { email: data.email })) + '</p>' + (data.maybe ? '<p class="muted" style="font-size:13px">' + h(T("au_confirm_maybe")) + '</p>' : '') +
        '<div class="ferr" id="auErr" role="alert"></div><div class="v1-ok" id="auOk" role="status"></div>' +
        '<button class="btn" id="auResend">' + h(T("au_resend")) + '</button><button class="btn primary" id="auToLogin" style="margin-top:10px">' + h(T("au_back_login")) + '</button></div>';
    } else if (mode === "newpw") {
      body = '<div class="v1-au"><h2 class="v1-au-h">' + h(T("au_new_pw_t")) + '</h2><p class="muted">' + h(T("au_new_pw_p")) + '</p>' +
        '<form id="auForm" novalidate>' + field("auPw", T("au_pw"), "password", 'autocomplete="new-password" maxlength="72" required') +
        '<p class="v1-hint">' + h(T("au_pw_hint")) + '</p>' + field("auPw2", T("au_pw2"), "password", 'autocomplete="new-password" maxlength="72" required') +
        '<div class="ferr" id="auErr" role="alert"></div><button class="btn primary" id="auGo" type="submit">' + h(T("au_save_pw")) + '</button></form></div>';
    }
    openSheet(body + '<button class="btn sm v1-close" data-close>' + h(T("au_cancel")) + '</button>');
    var root = $("#sheetBody"); bindEyes(root);
    var g = function (id) { return document.getElementById(id); };
    var toReg = g("auToReg"); if (toReg) toReg.onclick = function () { openAuth("register", { email: (g("auMail") || {}).value }); };
    var toLogin = g("auToLogin"); if (toLogin) toLogin.onclick = function () { openAuth("login", { email: data.email || (g("auMail") || {}).value }); };
    var fg = g("auForgot"); if (fg) fg.onclick = function () { openAuth("forgot", { email: g("auMail").value.trim() }); };
    var pv = g("auPriv"); if (pv) pv.onclick = function () { privacySheet(function () { openAuth("register", { email: "", first: "" }); }); };
    var form = g("auForm");
    if (mode === "login") form.onsubmit = function (ev) {
      ev.preventDefault();
      var em = g("auMail").value.trim(), pw = g("auPw").value; setErr("auMail"); setErr("auPw"); g("auErr").textContent = ""; g("auExtra").innerHTML = "";
      if (!emailOk(em)) { setErr("auMail", T("v_email")); g("auMail").focus(); return; }
      if (!pw) { setErr("auPw", T("v_pw_req")); g("auPw").focus(); return; }
      var btn = g("auGo"); busy(btn, true);
      B.signIn(em, pw).then(function () {
        closeSheet(); onboardDone();
      }).catch(function (e) {
        busy(btn, false); g("auErr").textContent = errText(e);
        if (B.errKey(e) === "e_not_confirmed") {
          g("auExtra").innerHTML = '<button type="button" class="btn sm" id="auRes2" style="margin:8px 0">' + h(T("au_resend")) + '</button>';
          g("auRes2").onclick = function () { openAuth("confirm", { email: em }); };
        }
      });
    };
    if (mode === "register") form.onsubmit = function (ev) {
      ev.preventDefault();
      var o = { firstName: g("auFirst").value.trim(), lastName: g("auLast").value.trim(), email: g("auMail").value.trim(), password: g("auPw").value, language: lang(), terms: g("auTerms").checked };
      ["auFirst", "auMail", "auPw", "auPw2", "auRef", "auAge", "auTerms"].forEach(function (i) { setErr(i); }); g("auErr").textContent = "";
      var ref = (g("auRef").value || "").trim().toUpperCase();
      var first = null, bad = function (id, msg) { setErr(id, msg); if (!first) first = id; };
      if (o.firstName.length < 2 || o.firstName.length > 40) bad("auFirst", T("v_first"));
      if (!emailOk(o.email)) bad("auMail", T("v_email"));
      if (!pwOk(o.password)) bad("auPw", T("v_pw"));
      if (g("auPw2").value !== o.password) bad("auPw2", T("v_pw2"));
      if (ref && !/^ZZ-[A-Z0-9]{6}$/.test(ref)) bad("auRef", T("v_ref"));
      else if (ref) o.referredBy = ref;
      if (!g("auAge").checked) bad("auAge", T("v_age"));
      if (!o.terms) bad("auTerms", T("v_terms"));
      if (first) { g(first).focus(); return; }
      var btn = g("auGo"); busy(btn, true);
      B.signUp(o).then(function (r) {
        if (!S.name) S.name = o.firstName;
        if (o.referredBy && o.referredBy !== S.memberId) S.referredBy = o.referredBy;
        save();
        if (r.needsConfirm) { resendUntil = Date.now() + 60000; openAuth("confirm", { email: o.email, maybe: r.maybeExists }); }
        else { closeSheet(); onboardDone(); }
      }).catch(function (e) { busy(btn, false); g("auErr").textContent = errText(e); });
    };
    if (mode === "forgot") form.onsubmit = function (ev) {
      ev.preventDefault();
      var em = g("auMail").value.trim(); setErr("auMail"); g("auErr").textContent = ""; g("auOk").textContent = "";
      if (!emailOk(em)) { setErr("auMail", T("v_email")); return; }
      var btn = g("auGo"); busy(btn, true);
      B.resetPassword(em).then(function () { busy(btn, false); g("auOk").textContent = T("au_forgot_ok"); })
        .catch(function (e) { busy(btn, false); g("auErr").textContent = errText(e); });
    };
    if (mode === "newpw") form.onsubmit = function (ev) {
      ev.preventDefault();
      var pw = g("auPw").value; setErr("auPw"); setErr("auPw2"); g("auErr").textContent = "";
      if (!pwOk(pw)) { setErr("auPw", T("v_pw")); return; }
      if (g("auPw2").value !== pw) { setErr("auPw2", T("v_pw2")); return; }
      var btn = g("auGo"); busy(btn, true);
      B.updatePassword(pw).then(function () { closeSheet(); toast("✓ " + T("au_pw_saved")); }).catch(function (e) { busy(btn, false); g("auErr").textContent = errText(e); });
    };
    if (mode === "confirm") {
      var rb = g("auResend");
      var tick = function () {
        if (!rb.isConnected) { clearInterval(resendTimer); return; }
        var s = Math.ceil((resendUntil - Date.now()) / 1000);
        if (s > 0) { rb.disabled = true; rb.textContent = T("au_resend_in", { s: s }); } else { rb.disabled = false; rb.textContent = T("au_resend"); clearInterval(resendTimer); }
      };
      clearInterval(resendTimer); tick(); if (resendUntil > Date.now()) resendTimer = setInterval(tick, 1000);
      rb.onclick = function () {
        busy(rb, true); g("auErr").textContent = "";
        B.resend(data.email).then(function () { busy(rb, false); g("auOk").textContent = T("au_resent"); resendUntil = Date.now() + 60000; resendTimer = setInterval(tick, 1000); tick(); })
          .catch(function (e) { busy(rb, false); g("auErr").textContent = errText(e); });
      };
    }
    var firstInput = root.querySelector("input:not([type=checkbox])"); if (firstInput && !matchMedia("(hover:none)").matches) setTimeout(function () { firstInput.focus(); }, 60);
  }
  window.zzOpenAuth = openAuth;

  function privacySheet(back) {
    openSheet('<div class="eyebrow">' + h(T("priv_draft")) + '</div><h2 class="v1-au-h">' + h(T("au_terms_link")) + '</h2><p class="v1-priv">' + h(T("priv_body")) + '</p>' +
      '<button class="btn" id="privBack"></button>');
    var b = $("#privBack"); b.textContent = back ? "← " + T("au_go_reg") : "OK";
    b.onclick = function () { if (back) back(); else closeSheet(); };
  }

  /* Nach Login aus dem Onboarding: App öffnen */
  function onboardDone() {
    if (!S.onboarded) {
      S.onboarded = true; if (!S.memberId) S.memberId = "ZZ-" + uid(6);
      try {
        if (!S.history.length) addXP(10, "hr_welcome");
        if (S.referredBy && !S.refBonusDone) { S.refBonusDone = true; addXP(25, "hr_ref"); }
      } catch (e) { /* ignore */ }
      save(); var o = $("#onb"); if (o) o.hidden = true; $("#app").hidden = false; go("home");
    }
  }

  /* ---------------- Onboarding: nur Anmelden / Registrieren ----------------
     With a backend the start screen asks for no name any more: an account is
     needed for the app. Name and invite code are part of the registration. */
  function refCode() {
    var q = new URLSearchParams(location.search).get("ref") || ($("#obRef") || {}).value || "";
    q = String(q).trim().toUpperCase();
    return /^ZZ-[A-Z0-9]{6}$/.test(q) ? q : "";
  }
  function onbButtons() {
    var go1 = $("#obGo"), onb = $("#onb"); if (!go1 || !onb || $("#v1Onb")) return;
    if (!B.configured) return;   /* device mode: old guest start screen */
    onb.classList.add("v1-onb-acc");
    ["#obName", "#obRef", "#obGo"].forEach(function (sel) { var e = $(sel); if (e) e.style.display = "none"; });
    Array.prototype.forEach.call(onb.querySelectorAll("label.check"), function (l) { l.style.display = "none"; });
    var ft = onb.querySelector('[data-t="onb_foot"]'); if (ft) ft.style.display = "none";
    var ey = onb.querySelector(".eyebrow"); if (ey) { ey.removeAttribute("data-t"); ey.textContent = T("onb_acc_sub"); }
    var box = document.createElement("div"); box.id = "v1Onb"; box.className = "v1-onb";
    box.innerHTML = '<p class="muted v1-onb-p">' + h(T("onb_acc_p")) + '</p>' +
      '<button class="btn primary" id="obLogin">' + h(T("onb_account")) + '</button><button class="btn" id="obReg">' + h(T("onb_create")) + '</button>';
    go1.insertAdjacentElement("afterend", box);
    $("#obLogin").onclick = function () { openAuth("login"); };
    $("#obReg").onclick = function () { openAuth("register", { ref: refCode() }); };
  }
  /* account required: without a session the start screen is shown */
  function needAccount() {
    if (!B.configured || B.signedIn()) return;
    if (S.onboarded) { S.onboarded = false; applying = true; try { save(); } finally { applying = false; } }
    var o = $("#onb"), a = $("#app"); if (o) o.hidden = false; if (a) a.hidden = true;
    try { closeSheet(); } catch (e) { /* ignore */ }
  }
  function refreshOnb() { var o = $("#v1Onb"); if (o) { o.remove(); } onbButtons(); }

  /* ---------------- Synchronisation ---------------- */
  var pushT = null, applying = false, pushErrShown = false;
  function knownKey(k) { return PRODUCTS.some(function (p) { return p.id === k; }) || (k.indexOf("b:") === 0 && BUNDLES.some(function (b) { return "b:" + b.id === k; })) || (window.ZZApp && ZZApp.knownId && ZZApp.knownId(k)); }
  function pushAll() {
    if (!B.signedIn() || !B.data) return Promise.resolve();
    return Promise.all([B.pushFavorites(S.favs || []), B.pushCart(S.cart || {}), B.pushSettings(S.notif, S.lang)]).then(function () {
      pushErrShown = false; if (B.syncState !== "idle") { B.syncState = "idle"; B.lastError = null; syncDot(); }
    }).catch(function (e) {
      B.syncState = navigator.onLine ? "error" : "offline"; B.lastError = B.errKey(e); syncDot();
      if (!pushErrShown && navigator.onLine) { pushErrShown = true; toast(T("acc_sync_error")); }
    });
  }
  B.beforePull = pushAll;
  var _save = window.save;
  window.save = function () {
    var r = _save.apply(this, arguments);
    if (!applying && B.signedIn() && B.data) { clearTimeout(pushT); pushT = setTimeout(pushAll, 700); }
    return r;
  };
  function mapOrder(o) {
    var mode = { shipping: "ship" }[o.fulfillment] || o.fulfillment, st = ["demo_received", "demo_preparing", "demo_ready", "demo_completed"].indexOf(o.status);
    return { id: o.order_no, t: Date.parse(o.created_at), srv: true, demo: true, items: (o.order_items || []).map(function (i) { return { k: i.product_id, name: i.name, q: i.qty, unit: i.unit_price_cents / 100, sum: i.line_total_cents / 100 }; }),
      sub: o.subtotal_cents / 100, disc: o.discount_cents / 100, promo: o.coupon_code, fee: o.fee_cents / 100, total: o.total_cents / 100, mode: mode, slot: o.slot, step: Math.max(0, st), payment: "none" };
  }
  var CAT_OF = { order: "order", level: "reward", ach: "reward", wheel: "activity", rx: "activity", quiz: "activity", daily: "activity", mission: "activity", event: "activity", stamp: "reward", card: "reward", info: "personal" };
  function applyPulled(ev) {
    var d = B.data; if (!d) return;
    applying = true;
    try {
      if (ev.merge && S.acct !== B.user.id) {
        /* first sign-in on this device: keep guest data apart, then merge it once into the account */
        S.guest = { cart: Object.assign({}, S.cart), favs: (S.favs || []).slice(), orders: (S.orders || []).filter(function (o) { return !o.srv; }), memberId: S.memberId };
        var merged = {}; (d.cart && d.cart.cart_items || []).forEach(function (x) { if (knownKey(x.item_key)) merged[x.item_key] = x.qty; });
        Object.keys(S.cart || {}).forEach(function (k) { if (S.cart[k] > 0) merged[k] = Math.min(99, Math.max(merged[k] || 0, S.cart[k])); });
        S.cart = merged;
        var fav = d.favorites.slice(); (S.favs || []).forEach(function (x) { if (fav.indexOf(x) < 0) fav.push(x); }); S.favs = fav;
        S.acct = B.user.id;
        if (d.profile && d.profile.language && d.profile.language !== S.lang && typeof setLang === "function") { applying = false; setLang(d.profile.language); applying = true; }
      } else {
        var c = {}; (d.cart && d.cart.cart_items || []).forEach(function (x) { if (knownKey(x.item_key)) c[x.item_key] = x.qty; });
        S.cart = c; S.favs = d.favorites.filter(function (x) { return knownKey(x); });
        if (d.profile && d.profile.language && d.profile.language !== S.lang && typeof setLang === "function") { applying = false; setLang(d.profile.language); applying = true; }
      }
      if (d.profile && d.profile.first_name) S.name = d.profile.first_name;
      if (d.settings && d.settings.notify) S.notif = Object.assign({}, S.notif, d.settings.notify);
      if (d.zclub) S.memberId = d.zclub.member_no;
      S.orders = d.orders.map(mapOrder);
      /* server notifications into the inbox */
      var st = {}; d.nstate.forEach(function (x) { st[x.notification_id] = x; });
      var L1 = lang();
      var srv = d.notifications.filter(function (n) { return !(st[n.id] && st[n.id].hidden_at); }).map(function (n) {
        var tt = (n.title && (n.title[L1] || n.title.de || n.title.en)) || "", bb = (n.body && (n.body[L1] || n.body.de || n.body.en)) || "";
        return { id: "srv_" + n.id, sid: n.id, t: Date.parse(n.created_at), k: null, m: tt + (bb ? " · " + bb : ""), type: n.category === "order" ? "order" : "info", cat: n.category, read: !!(st[n.id] && st[n.id].read_at), srv: true };
      });
      S.inbox = srv.concat((S.inbox || []).filter(function (n) { return !n.srv; })).sort(function (a, b) { return b.t - a.t; }).slice(0, 80);
      save();
    } finally { applying = false; }
    if (ev.merge) {
      pushAll();
      if (ev.event === "SIGNED_IN") toast(T("au_welcome", { name: S.name || "" }));
    }
    try { updateBadge(); updateBell(); updateProfBtn(); } catch (e) { /* ignore */ }
    rerender();
  }
  function onSignedOut() {
    /* do not mix accounts: account data leaves the device view, guest data comes back */
    var g = S.guest || {};
    S.cart = {}; S.favs = []; S.orders = g.orders || []; S.inbox = (S.inbox || []).filter(function (n) { return !n.srv; });
    if (g.memberId) S.memberId = g.memberId;
    delete S.acct; delete S.guest; delete S.promo;
    applying = true; try { save(); } finally { applying = false; }
    try { updateBadge(); updateBell(); updateProfBtn(); } catch (e) { /* ignore */ }
    rerender();
  }
  function syncDot() {
    var b = $("#profBtn"); if (!b) return;
    b.classList.toggle("v1-acct", B.signedIn());
    b.dataset.sync = B.signedIn() ? B.syncState : "";
    var s = $("#v1SyncTxt"); if (s) s.textContent = syncLabel();
  }
  function syncLabel() {
    var k = { idle: "acc_sync_idle", syncing: "acc_sync_syncing", error: "acc_sync_error", offline: "acc_sync_offline" }[B.syncState] || "acc_sync_idle";
    return T(k) + (B.syncState === "idle" && B.lastSync ? " · " + ago(B.lastSync) : "") + (B.syncState === "error" && B.lastError ? " · " + T(B.lastError) : "");
  }
  B.onChange(function (ev) {
    if (ev && ev.type === "pulled") { applyPulled(ev); if (!S.onboarded) onboardDone(); }
    else if (ev === "signedout") { onSignedOut(); needAccount(); }
    else if (ev === "recovery") setTimeout(function () { openAuth("newpw"); }, 300);
    else if (ev === "ready") refreshOnb();
    syncDot();
  });

  /* ---------------- Profil: Konto, Daten, Gutscheine, Hilfe ---------------- */
  var _renderProfile = window.renderProfile;
  window.renderProfile = function () {
    _renderProfile.apply(this, arguments);
    var v = $("#v-profile"), head = v.querySelector(".prof-h"); if (!head) return;
    var card = document.createElement("div"); card.className = "card v1-acc"; card.innerHTML = accountHTML();
    head.insertAdjacentElement("afterend", card);
    /* personal data: account fields when signed in */
    if (B.signedIn()) {
      var pc = $("#pName") && $("#pName").closest(".card");
      if (pc) {
        var p = B.profile || {};
        pc.insertAdjacentHTML("afterbegin", '<div class="v1-ro"><span class="muted">' + h(T("pd_email_ro")) + '</span><b>' + h(B.user.email) + '</b></div>');
        var nameFg = $("#pNameErr");
        nameFg.insertAdjacentHTML("afterend", '<label class="flbl" for="pLast" style="margin-top:10px">' + h(T("au_last")) + '</label><input class="field" id="pLast" maxlength="60" autocomplete="family-name" value="' + h(p.last_name || "") + '">' +
          '<label class="flbl" for="pPhone" style="margin-top:10px">' + h(T("pd_phone")) + '</label><input class="field" id="pPhone" type="tel" inputmode="tel" maxlength="24" autocomplete="tel" value="' + h(p.phone || "") + '"><div class="ferr" id="pPhoneErr"></div>');
        var eb = pc.querySelector(".eyebrow"); if (eb) eb.textContent = T("pd_title");
        var sv = $("#pSave"), old = sv.onclick;
        sv.onclick = function () {
          var nm = $("#pName").value.trim(), ph = $("#pPhone").value.trim(), ln = $("#pLast").value.trim();
          if (nm.length < 2) { old(); return; }
          if (ph && !/^[+0-9][0-9 /()-]{4,23}$/.test(ph)) { setErr("pPhone", TX.err_phone ? L("err_phone") : T("e_generic")); return; }
          busy(sv, true);
          B.saveProfile({ first_name: nm, last_name: ln, phone: ph }).then(function () { busy(sv, false); S.name = nm; S.bday = $("#pBday").value || null; save(); toast("✓ " + T("pd_saved")); renderProfile(); })
            .catch(function (e) { busy(sv, false); toast(errText(e)); });
        };
      }
    }
    /* privacy text depends on the mode */
    v.querySelectorAll(".card").forEach(function (c) {
      var eb = c.querySelector(".eyebrow"); if (eb && eb.textContent === L("pr_privacy")) {
        var p = c.querySelector("p"); if (p) p.textContent = B.signedIn() ? T("priv_acc") : T("priv_local");
        if (!c.querySelector("#privOpen")) { c.insertAdjacentHTML("beforeend", '<button class="linkbtn" id="privOpen" style="margin-top:8px">' + h(T("au_terms_link")) + '</button>'); }
      }
    });
    var po = $("#privOpen"); if (po) po.onclick = function () { privacySheet(null); };
    /* coupons + help before the sign-out button */
    var lo = $("#logout");
    if (lo) {
      lo.insertAdjacentHTML("beforebegin", helpHTML()); /* coupons: now in Z-Club (zz-v2.js) */
      if (B.signedIn()) { lo.textContent = T("acc_logout"); lo.onclick = doSignOut; }
    }
    bindAccount(v);
  };
  function accountHTML() {
    if (!B.configured) {
      return '<div class="v1-acc-h"><span class="v1-badge off">' + h(T("acc_guest")) + '</span></div><b class="v1-acc-t">' + h(T(B.misconfigured ? "acc_mis" : "acc_off")) + '</b><p class="muted v1-acc-p">' + h(T(B.misconfigured ? "acc_mis_p" : "acc_off_p")) + '</p>';
    }
    if (!B.signedIn()) {
      return '<div class="v1-acc-h"><span class="v1-badge off">' + h(T("acc_guest")) + '</span></div><b class="v1-acc-t">' + h(T("acc_title")) + '</b><p class="muted v1-acc-p">' + h(T("acc_guest_p")) + '</p>' +
        '<div class="grid2" style="margin-top:12px"><button class="btn primary sm" id="accReg">' + h(T("acc_register")) + '</button><button class="btn sm" id="accLogin">' + h(T("acc_login")) + '</button></div>';
    }
    var u = B.user, ver = !!u.email_confirmed_at;
    return '<div class="v1-acc-h"><span class="v1-badge on">' + h(T("acc_title")) + '</span><span class="v1-sync" data-s="' + h(B.syncState) + '"><i aria-hidden="true"></i><span id="v1SyncTxt">' + h(syncLabel()) + '</span></span></div>' +
      '<div class="v1-ro"><span class="muted">' + h(T("acc_signed")) + '</span><b>' + h(u.email) + '</b>' + (ver ? '<small class="pos">✓ ' + h(T("acc_verified")) + '</small>' : '') + '</div>' +
      '<p class="muted v1-acc-p">' + h(T("acc_synced_items")) + '</p>' +
      '<div class="v1-acc-btns"><button class="btn sm" id="accSync">' + h(T("acc_sync_now")) + '</button><button class="btn sm" id="accPw">' + h(T("acc_pw")) + '</button><button class="btn sm v1-danger" id="accDel">' + h(T("acc_delete")) + '</button></div>';
  }
  function couponsHTML() {
    var list = [];
    if (B.signedIn() && B.data) list = B.data.coupons.map(function (c) { var d = c.coupons || {}; var t = d.description && (d.description[lang()] || d.description.de) || c.code; return { t: t, code: c.code, used: !!c.used_at, test: d.is_test }; });
    else (S.coupons || []).forEach(function (c) { list.push({ t: typeof couponText === "function" ? couponText(c) : c, code: "", used: false, test: true }); });
    return '<div class="sec"><h2>' + h(T("cp_title")) + '</h2><span>' + list.length + '</span></div><div class="card" style="padding:4px 14px">' +
      (list.length ? list.map(function (c) { return '<div class="row"><span>' + h(c.t) + (c.test ? ' <span class="pr-test">' + h(T("cp_test")) + '</span>' : '') + '</span><span class="muted" style="font-size:12px">' + h(c.used ? T("cp_used") : c.code) + '</span></div>'; }).join("")
        : '<p class="muted" style="margin:12px 0">' + h(T("cp_empty")) + '</p>') + '</div>';
  }
  function helpHTML() {
    var qa = [["help_q1", "help_a1"], ["help_q2", "help_a2"], ["help_q3", "help_a3"]];
    return '<div class="sec"><h2>' + h(T("help_title")) + '</h2></div><div class="card v1-help">' +
      qa.map(function (x) { return '<details><summary>' + h(T(x[0])) + '</summary><p class="muted">' + h(T(x[1])) + '</p></details>'; }).join("") +
      '<a class="btn sm" href="mailto:info@zapfzone.de?subject=ZAPFZONE%20App" style="margin-top:10px">' + h(T("help_contact")) + '</a></div>';
  }
  function bindAccount(v) {
    var r = v.querySelector("#accReg"); if (r) r.onclick = function () { openAuth("register"); };
    var l = v.querySelector("#accLogin"); if (l) l.onclick = function () { openAuth("login"); };
    var s = v.querySelector("#accSync"); if (s) s.onclick = function () { busy(s, true); pushAll().then(function () { return B.pull(); }).then(function () { toast("✓ " + T("acc_sync_idle")); }).catch(function (e) { toast(errText(e)); }).finally(function () { if (s.isConnected) busy(s, false); }); };
    var p = v.querySelector("#accPw"); if (p) p.onclick = function () { openAuth("newpw"); };
    var d = v.querySelector("#accDel"); if (d) d.onclick = function () {
      if (!confirm(T("acc_delete_q"))) return;
      var w = prompt(T("acc_delete_q2")); if (w === null) return;
      if (w.trim().toUpperCase() !== T("acc_delete_word")) return;
      busy(d, true);
      B.deleteAccount().then(function () { toast(T("acc_deleted")); }).catch(function (e) { busy(d, false); toast(errText(e)); });
    };
  }
  function doSignOut() {
    var lo = $("#logout"); busy(lo, true);
    B.signOut().then(function () { toast(T("acc_bye")); }).catch(function (e) { busy(lo, false); toast(errText(e)); });
  }

  /* ---------------- Z-Club: echter Stand vom Server ---------------- */
  var _renderClub = window.renderClub;
  window.renderClub = function () {
    _renderClub.apply(this, arguments);
    var v = $("#v-club"), h1 = v.querySelector("h1"); if (!h1) return;
    var box = document.createElement("div"); box.className = "v1-zreal";
    if (B.signedIn() && B.zclub) {
      var z = B.zclub, lt = z.lifetime_points || 0, li = levelOf(lt), nx = LEVELS[li + 1], base = LEVELS[li].xp, pct = nx ? Math.min(100, (lt - base) / (nx.xp - base) * 100) : 100;
      box.innerHTML = '<div class="v1-zr-top"><div><div class="eyebrow">' + h(T("zc_real")) + '</div><div class="v1-zr-pts">' + z.points + '<span> Z-Points</span></div></div><span class="v1-lv v1-lv-' + LEVELS[li].name.toLowerCase() + '">' + h(LEVELS[li].name) + '</span></div>' +
        '<div class="bar" style="margin:10px 0 6px"><i style="width:' + pct.toFixed(1) + '%"></i></div><div class="muted" style="font-size:12px">' + h(nx ? T("zc_next", { n: nx.xp - lt, lv: nx.name }) : T("zc_top")) + ' · ' + h(T("zc_member")) + ' ' + h(z.member_no) + '</div>' +
        '<p class="muted" style="font-size:12px;margin:8px 0 0">' + h(T("zc_real_p")) + '</p>' +
        '<details class="v1-tx"><summary>' + h(T("zc_tx")) + ' (' + (z.tx || []).length + ')</summary>' +
        ((z.tx || []).length ? z.tx.slice(0, 20).map(function (t) { return '<div class="row"><div><b style="font-size:13px">' + h(t.reason) + '</b><div class="muted" style="font-size:11px">' + h(fmtDT(Date.parse(t.created_at))) + '</div></div><span class="' + (t.delta > 0 ? "pos" : "neg") + '">' + (t.delta > 0 ? "+" : "") + t.delta + '</span></div>'; }).join("") : '<p class="muted" style="font-size:13px">' + h(T("zc_tx_empty")) + '</p>') + '</details>';
    } else if (B.configured) {
      box.innerHTML = '<div class="eyebrow">' + h(T("zc_real")) + '</div><p class="muted" style="margin:6px 0 10px;font-size:13px">' + h(T("zc_login")) + '</p><button class="btn sm primary" id="zcLogin">' + h(T("acc_login")) + '</button>';
    } else box = null;
    if (box) h1.insertAdjacentElement("afterend", box);
    var zl = $("#zcLogin"); if (zl) zl.onclick = function () { openAuth("login"); };
    /* label the local (demo) counters */
    var lad = v.querySelector(".lad"); if (lad && lad.previousElementSibling) lad.previousElementSibling.insertAdjacentHTML("beforebegin", '<div class="v1-demo-lbl">' + h(T("zc_demo_lbl")) + '</div>');
  };

  /* ---------------- Glücksrad V1: 3 Runden pro Tag ---------------- */
  var GSEG = [10, 20, 30, 40, 50, 60, 80, 100], NEED = { 1: 50, 2: 70 };
  var gwRot = 0, gwBusy = false, gwSrv = null, gwSrvDay = null, gwAll = null;
  function gwLocal() { var d = bDay(); if (!S.gw || S.gw.day !== d) S.gw = { day: d, rounds: [] }; return S.gw; }
  function gwRounds() { if (B.signedIn()) return gwSrv && gwSrvDay === bDay() ? gwSrv : null; return gwLocal().rounds; }
  function gwState(rs) {
    var n = rs.length, last = rs[n - 1];
    var can = n === 0 || (n < 3 && last.points >= NEED[last.round]);
    return { n: n, last: last, can: can, next: can ? n + 1 : null, done: n === 3, failed: !can && n > 0 && n < 3, total: rs.reduce(function (a, r) { return a + r.points; }, 0) };
  }
  function gwLoad(force) {
    if (!B.signedIn()) return Promise.resolve();
    if (!force && gwSrv && gwSrvDay === bDay()) return Promise.resolve();
    return B.wheelToday().then(function (r) { gwSrv = (r && r.rounds || []).map(function (x) { return { round: x.round, points: x.points, t: Date.parse(x.created_at) }; }); gwSrvDay = bDay(); })
      .then(function () { return B.client.from("wheel_rounds").select("points").limit(2000); })
      .then(function (q) { if (q && !q.error) gwAll = q.data.reduce(function (a, x) { return a + x.points; }, 0); })
      .catch(function () { /* stays null → shows loading/error */ });
  }
  function drawG(hl) {
    var c = $("#wheelC"); if (!c) return;
    var ctx = c.getContext("2d"), n = GSEG.length, step = Math.PI * 2 / n, R = c.width / 2;
    ctx.clearRect(0, 0, c.width, c.height);
    GSEG.forEach(function (v, i) {
      var a0 = -Math.PI / 2 + i * step, mid = a0 + step / 2, hot = v >= 80, mid50 = v >= 50 && v < 80;
      var g = ctx.createRadialGradient(R, R, R * .15, R, R, R);
      if (hot) { g.addColorStop(0, "#e9d5ff"); g.addColorStop(.55, "#A855F7"); g.addColorStop(1, "#6E00FF"); }
      else if (mid50) { g.addColorStop(0, "#7e22ce"); g.addColorStop(1, "#3b0f6b"); }
      else if (i % 2) { g.addColorStop(0, "#2a1747"); g.addColorStop(1, "#120a1c"); } else { g.addColorStop(0, "#3b1d5e"); g.addColorStop(1, "#1a0f28"); }
      ctx.beginPath(); ctx.moveTo(R, R); ctx.arc(R, R, R - 2, a0, a0 + step); ctx.closePath(); ctx.fillStyle = g; ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,.16)"; ctx.lineWidth = 2; ctx.stroke();
      if (hl === i) { ctx.save(); ctx.beginPath(); ctx.moveTo(R, R); ctx.arc(R, R, R - 5, a0 + .01, a0 + step - .01); ctx.closePath(); ctx.fillStyle = "rgba(255,255,255,.14)"; ctx.fill(); ctx.strokeStyle = "#fff"; ctx.lineWidth = 5; ctx.shadowColor = "#e9d5ff"; ctx.shadowBlur = 24; ctx.stroke(); ctx.restore(); }
      ctx.save(); ctx.translate(R, R); ctx.rotate(mid); ctx.translate(R * .66, 0); ctx.rotate(Math.PI / 2); ctx.textAlign = "center"; ctx.fillStyle = "#fff";
      ctx.font = "700 60px 'Space Grotesk', sans-serif"; ctx.fillText(String(v), 0, 8);
      ctx.font = "700 18px 'Space Grotesk', sans-serif"; ctx.fillStyle = hot ? "#f5f3ff" : "#b9a9d6"; ctx.fillText("GP", 0, 36); ctx.restore();
    });
    ctx.beginPath(); ctx.arc(R, R, R - 3, 0, Math.PI * 2); ctx.strokeStyle = "rgba(255,255,255,.25)"; ctx.lineWidth = 3; ctx.stroke();
  }
  function trackHTML(rs) {
    var st = gwState(rs), out = "";
    for (var r = 1; r <= 3; r++) {
      var played = rs.find(function (x) { return x.round === r; }), cls, sub;
      if (played) { cls = (r < 3 && played.points < NEED[r]) ? "fail" : "done"; sub = T("gw_pts", { n: played.points }); }
      else if (st.next === r) { cls = "cur"; sub = T("gw_open"); }
      else if (st.failed || (st.n >= r)) { cls = "miss"; sub = T("gw_missed"); }
      else { cls = "lock"; sub = r === 1 ? T("gw_open") : T("gw_locked"); }
      out += (r > 1 ? '<span class="v1-tl' + (rs.length >= r - 1 && rs[r - 2] && rs[r - 2].points >= NEED[r - 1] ? " on" : "") + '"></span>' : "") +
        '<div class="v1-tn ' + cls + '"><b>' + (played && cls === "done" ? "✓" : r) + '</b><span>' + h(r === 3 ? T("gw_final") : T("gw_round", { r: r })) + '</span><small>' + h(sub) + '</small>' + (r > 1 ? '<em>≥ ' + NEED[r - 1] + ' GP</em>' : '<em>&nbsp;</em>') + '</div>';
    }
    return '<div class="v1-track" role="list">' + out + '</div>';
  }
  window.renderSpin = function () {
    var v = $("#v-spin"); if (!v) return;
    var srv = B.signedIn();
    if (srv && !(gwSrv && gwSrvDay === bDay())) {
      v.innerHTML = backBtn() + '<div class="eyebrow">' + h(T("gw_title")) + '</div><div class="sk" style="height:320px;margin-top:16px"></div>';
      bindGo(v); gwLoad(true).then(function () { if (cur === "spin") renderSpin(); }); return;
    }
    var rs = gwRounds() || [], st = gwState(rs);
    var head = st.can ? (st.n === 0 ? T("gw_ready1") : T("gw_ready", { r: st.next })) : (st.done ? T("gw_over") : T("gw_lost"));
    var goal = st.can ? (st.next === 1 ? T("gw_goal2") : st.next === 2 ? T("gw_goal3") : T("gw_goal_final")) : (st.done ? T("gw_goal_done") : T("gw_goal_fail"));
    var total = srv ? gwAll : (S.gameTotal || 0);
    v.innerHTML = backBtn() + '<div class="eyebrow">' + h(T("gw_title")) + '</div><h1 class="t-h1">' + h(head) + '</h1>' +
      trackHTML(rs) +
      '<div class="v1-goal"><span class="eyebrow">' + h(T("gw_goal")) + '</span><p>' + h(goal) + '</p></div>' +
      '<div class="wheelbox" id="wbox">' + bulbsHTML() + '<div class="wheelptr">' + PTR_SVG + '</div><canvas id="wheelC" width="600" height="600" style="transform:rotate(' + gwRot + 'deg)" role="img" aria-label="' + h(T("gw_title")) + '"></canvas><div class="wheelhub"><img alt="" src="' + DROP_IMG + '"></div></div>' +
      '<div style="text-align:center;margin-top:12px"><button class="btn primary" id="spinGo" ' + (st.can ? "" : "disabled") + ' style="max-width:320px;margin:0 auto">' +
      (st.can ? h(T("gw_spin", { r: st.next })) : esc(T("gw_next_in", { t: "\u0000" })).replace("\u0000", cdSpan())) + '</button></div>' +
      '<div class="spres" id="spinRes" aria-live="polite">' + (st.last ? '<div class="big">' + h(T("gw_pts", { n: st.last.points })) + '</div><p>' + h(T("gw_round", { r: st.last.round })) + '</p>' : '<p class="muted">' + h(T("gw_r7")) + '</p>') + '</div>' +
      '<div class="cstats v1-gstats"><div class="cstat"><span class="s">' + h(T("gw_today")) + '</span><span class="k">' + st.total + '</span></div><div class="cstat"><span class="s">' + h(T("gw_total")) + '</span><span class="k">' + (total == null ? "–" : total) + '</span></div><div class="cstat"><span class="s">' + h(T("gw_round", { r: "" }).trim()) + '</span><span class="k">' + st.n + '/3</span></div></div>' +
      '<div class="card" style="margin-top:14px"><div class="eyebrow" style="margin-bottom:6px">' + h(T("gw_hist")) + '</div>' +
      (rs.length ? rs.map(function (r) { return '<div class="row"><span>' + h(r.round === 3 ? T("gw_final") : T("gw_round", { r: r.round })) + (r.t ? ' <small class="muted">' + h(fmtDT(r.t)) + '</small>' : '') + '</span><b class="' + (r.round < 3 && r.points < NEED[r.round] ? "neg" : "pos") + '">' + r.points + ' GP</b></div>'; }).join("") : '<p class="muted" style="margin:4px 0 0">' + h(T("gw_hist_empty")) + '</p>') + '</div>' +
      '<details class="card v1-rules" style="margin-top:12px"' + (st.n === 0 ? " open" : "") + '><summary class="eyebrow">' + h(T("gw_rules_t")) + '</summary><ul>' + ["gw_r1", "gw_r2", "gw_r3", "gw_r4", "gw_r5", "gw_r6", "gw_r7"].map(function (k) { return '<li>' + h(T(k)) + '</li>'; }).join("") + '</ul></details>' +
      '<div class="note" style="margin-top:12px">' + h(T(srv ? "gw_mode_srv" : "gw_mode_loc")) + '</div>';
    var hl = st.last && !gwBusy ? GSEG.indexOf(st.last.points) : null; drawG(hl >= 0 ? hl : null);
    if (hl != null && hl >= 0 && window.zzWheelWin) zzWheelWin();
    bindGo(v);
    var b = $("#spinGo"); if (b && st.can) b.onclick = gwSpin;
  };
  function gwSpin() {
    if (gwBusy) return; var rs = gwRounds() || [], st = gwState(rs); if (!st.can) return;
    gwBusy = true; var btn = $("#spinGo"); if (btn) { btn.disabled = true; btn.textContent = T("gw_spinning"); }
    var p;
    if (B.signedIn()) p = B.playWheel().then(function (r) { return { round: r.round, points: r.points, idx: r.segment }; });
    else {
      var k = Math.floor(Math.random() * GSEG.length), loc = gwLocal(), res = { round: st.next, points: GSEG[k], t: Date.now() };
      /* save first: reloading during the animation gives no extra round */
      loc.rounds.push(res); S.gameTotal = (S.gameTotal || 0) + res.points; save();
      p = Promise.resolve({ round: res.round, points: res.points, idx: k });
    }
    p.then(function (r) {
      if (B.signedIn()) { (gwSrv = gwSrv || []).push({ round: r.round, points: r.points, t: Date.now() }); gwSrvDay = bDay(); if (gwAll != null) gwAll += r.points; }
      S.whHist = [{ t: Date.now(), i: -1, s: { k: "gp", v: r.points } }].concat(S.whHist || []).slice(0, 60);
      if (typeof track === "function") track("wheel"); save();
      var n = GSEG.length, step = 360 / n, jit = (Math.random() - .5) * step * .6, tMod = ((360 - (r.idx * step + step / 2) + jit) % 360 + 360) % 360, cMod = ((gwRot % 360) + 360) % 360;
      var from = gwRot; gwRot += 360 * 5 + ((tMod - cMod + 360) % 360);
      var c = $("#wheelC"), D = reduced() ? 0 : 5200;
      if (c) { if (window.zzWheelSpin && D) zzWheelSpin(c, from, gwRot, D, n); else c.style.transform = "rotate(" + gwRot + "deg)"; }
      var bx = $("#wbox"); if (bx) bx.classList.add("run"); haptic(20);
      setTimeout(function () {
        gwBusy = false;
        var unlocked = r.round < 3 && r.points >= NEED[r.round];
        if (typeof notify === "function") { S.inbox = [{ id: uid(8), t: Date.now(), k: null, m: T("gw_title") + " · " + T("gw_round", { r: r.round }) + ": " + T("gw_pts", { n: r.points }), type: "wheel", read: false }].concat(S.inbox || []).slice(0, 80); save(); updateBell(); }
        toast("✦ " + T("gw_pts", { n: r.points }) + (unlocked ? " · " + T("gw_unlock", { r: r.round + 1 }) : ""));
        haptic(30); confetti(unlocked || r.points >= 80 ? 45 : 18);
        if (cur === "spin") renderSpin();
      }, reduced() ? 60 : 5300);
    }).catch(function (e) {
      gwBusy = false; toast(T("gw_err") + " " + errText(e)); gwLoad(true).then(function () { if (cur === "spin") renderSpin(); });
    });
  }
  /* old one-spin marker is no longer used: the Activities card shows today's rounds */
  window.whToday = function () { return null; };
  function wheelCardPatch() {
    var rs = gwRounds() || [], st = gwState(rs);
    var hero = document.querySelector('#v-activities .hero[data-go="spin"]');
    if (hero) {
      var p = hero.querySelector(".hero-grid p"); if (p) p.innerHTML = h(st.can ? (st.n === 0 ? T("gw_ready1") : T("gw_ready", { r: st.next })) : (st.done ? T("gw_over") : T("gw_lost"))) + '<br><span class="muted">' + h(T("gw_card_p", { n: st.total })) + '</span>';
      var b = hero.querySelector(".btn"); if (b) b.textContent = st.can ? T("gw_cta_go") : T("gw_cta");
    }
    var tile = document.querySelector('#v-home .ap[data-go="spin"]');
    if (tile) { var s = tile.querySelector("span:last-child"); if (s) s.textContent = st.can ? T("gw_round", { r: st.next }) + " · " + T("gw_open") : T("gw_card_p", { n: st.total }); tile.classList.toggle("on", st.can); }
  }
  var _renderActivities = window.renderActivities;
  window.renderActivities = function () { _renderActivities.apply(this, arguments); wheelCardPatch(); if (B.signedIn() && !(gwSrv && gwSrvDay === bDay())) gwLoad().then(wheelCardPatch); };
  var _renderHome = window.renderHome;
  window.renderHome = function () { _renderHome.apply(this, arguments); wheelCardPatch(); };

  /* ---------------- Mitteilungszentrale ---------------- */
  var ncFilter = "all";
  function nCat(n) { return n.cat || CAT_OF[n.type] || "personal"; }
  window.openNotes = function () {
    var list = S.inbox || [], cats = ["all", "offer", "order", "reward", "activity", "product", "personal"];
    var shown = list.filter(function (n) { return ncFilter === "all" || nCat(n) === ncFilter; }), unread = list.filter(function (n) { return !n.read; }).length;
    var icon = function (n) { return (n.type === "stamp" || n.type === "card") ? '<img alt="" src="' + DROP_IMG + '" style="height:22px;width:auto">' : ICON(N_ICON[n.type] || "bell", 20); };
    openSheet('<div class="n-head"><div><h2 style="font-size:22px">' + h(T("nc_title")) + '</h2><div class="muted" style="font-size:13px;margin-top:2px">' + h(unread ? L("n_unread", { n: unread }) : L("n_allread")) + '</div></div>' + (unread ? '<button class="mbtn" id="nAll">' + h(T("nc_markall")) + '</button>' : '') + '</div>' +
      '<div class="chips v1-nchips" role="tablist">' + cats.map(function (c) { var cnt = c === "all" ? list.length : list.filter(function (n) { return nCat(n) === c; }).length; return '<button class="chip' + (ncFilter === c ? " on" : "") + '" data-nf="' + c + '" role="tab" aria-selected="' + (ncFilter === c) + '">' + h(T("nc_" + c)) + (cnt ? ' <small>' + cnt + '</small>' : '') + '</button>'; }).join("") + '</div>' +
      (shown.length ? '<div class="n-list" role="list">' + shown.slice(0, 50).map(function (n) {
        return '<div class="v1-nrow" role="listitem"><button class="n-item' + (n.read ? "" : " unread") + '" data-nid="' + h(n.id) + '"><span class="n-ic">' + icon(n) + '</span><span class="n-tx"><span>' + h(typeof noteText === "function" ? noteText(n) : n.m) + '</span><span class="n-t">' + h(ago(n.t)) + (n.srv ? ' · ' + h(T("nc_srv")) : '') + (n.read ? "" : ' · <b>' + h(L("n_new")) + '</b>') + '</span></span>' + (n.read ? '' : '<i class="n-dot" aria-hidden="true"></i>') + '</button>' +
          '<button class="v1-ndel" data-ndel="' + h(n.id) + '" aria-label="' + h(T("nc_del")) + '">✕</button></div>';
      }).join("") + '</div>' : emptyHTML("bell", L("zz_note_empty_t"), T("nc_empty"))) +
      '<p class="muted" style="font-size:12px;margin:14px 0 0">' + h(T("nc_local")) + '</p>' +
      '<div style="display:flex;gap:8px;margin-top:12px">' + (list.length ? '<button class="btn sm" id="nClear" style="flex:1">' + h(L("n_clear")) + '</button>' : '') + '<button class="btn sm" data-close style="flex:1">' + h(L("close")) + '</button></div>');
    var srvIds = function (arr) { return arr.filter(function (n) { return n.srv; }).map(function (n) { return n.sid; }); };
    $$("#sheetBody [data-nf]").forEach(function (b) { b.onclick = function () { ncFilter = b.dataset.nf; openNotes(); }; });
    $$("#sheetBody [data-nid]").forEach(function (b) { b.onclick = function () { var n = S.inbox.find(function (x) { return x.id === b.dataset.nid; }); if (n && !n.read) { n.read = true; save(); updateBell(); B.markNotifications && B.markNotifications(srvIds([n])).catch(function () {}); openNotes(); } }; });
    $$("#sheetBody [data-ndel]").forEach(function (b) { b.onclick = function () { var n = S.inbox.find(function (x) { return x.id === b.dataset.ndel; }); S.inbox = S.inbox.filter(function (x) { return x.id !== b.dataset.ndel; }); save(); updateBell(); if (n && n.srv) B.markNotifications(srvIds([n]), true).catch(function () {}); openNotes(); }; });
    var a = $("#nAll"); if (a) a.onclick = function () { var un = S.inbox.filter(function (n) { return !n.read; }); S.inbox.forEach(function (n) { n.read = true; }); save(); updateBell(); if (B.markNotifications) B.markNotifications(srvIds(un)).catch(function () {}); openNotes(); };
    var c = $("#nClear"); if (c) c.onclick = function () { if (confirm(L("n_clear_q"))) { var s = srvIds(S.inbox); S.inbox = []; save(); updateBell(); if (s.length) B.markNotifications(s, true).catch(function () {}); openNotes(); } };
  };

  /* ---------------- Demo-Bestellung über den Server (mit Konto) ---------------- */
  var _placeOrder = window.placeOrder, placing = false;
  window.placeOrder = function (c) {
    if (!B.signedIn()) return _placeOrder.apply(this, arguments);
    if (placing) return; placing = true;
    var co = coS(), items = {};
    c.lines.forEach(function (l) {
      if (l.b) l.items.forEach(function (p) { items[p.id] = (items[p.id] || 0) + l.q; });
      else items[l.p.id] = (items[l.p.id] || 0) + l.q;
    });
    var btn = $("#coPlace"); busy(btn, true);
    B.createDemoOrder({
      fulfillment: co.mode === "ship" ? "shipping" : co.mode, slot: co.mode === "ship" ? null : co.slot,
      contact: { name: co.cust.name, email: co.cust.email, phone: co.cust.phone || null },
      address: co.mode !== "pickup" ? co.addr : null,
      items: Object.keys(items).map(function (k) { return { product_id: k, qty: Math.min(99, items[k]) }; }), coupon: S.promo || null
    }).then(function (r) {
      placing = false;
      var o = { id: r.order_no, t: Date.now(), srv: true, demo: true, items: c.lines.map(function (l) { return { k: l.k, name: l.name, q: l.q, unit: l.unit, sum: l.sum }; }), sub: r.subtotal_cents / 100, disc: r.discount_cents / 100, promo: S.promo || null, fee: r.fee_cents / 100, total: r.total_cents / 100, mode: co.mode, slot: co.mode === "ship" ? null : co.slot, step: 0, payment: "none" };
      S.orders = [o].concat(S.orders || []);
      S.cart = {}; delete S.promo; co.step = 5; co.last = o.id; co.agb = false; save(); updateBadge(); haptic(30);
      toast(T("or_srv_ok")); renderDone(o.id);
      setTimeout(function () { B.pull().catch(function () {}); }, 800);
    }).catch(function (e) {
      placing = false; busy(btn, false);
      console.warn("ZAPFZONE demo order:", e && e.message);
      toast(T("or_srv_fail"));
      _placeOrder.call(window, c);
    });
  };
  /* order rows: say where the demo order is stored */
  var _orderSummary = window.orderSummary;
  window.orderSummary = function (o) { return _orderSummary.apply(this, arguments) + '<p class="v1-onote">' + h(T(o.srv ? "or_srv_note" : "or_local_note")) + '</p>'; };

  /* ---------------- Start ---------------- */
  var _setLang = window.setLang;
  window.setLang = function () { var r = _setLang.apply(this, arguments); refreshOnb(); syncDot(); return r; };
  window.ZZV1 = { openAuth: openAuth, T: T, V: V, reloadWheel: function () { return gwLoad(true); }, errText: errText, wheelStatus: function () { var rs = gwRounds(); return rs ? gwState(rs) : null; }, loadWheel: function () { return gwLoad(false); } };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", onbButtons); else onbButtons();
  /* no stored session at all: show the start screen right away (no flash of the app) */
  if (B.configured) {
    var hasSess = false; try { hasSess = !!localStorage.getItem("zapfzone-auth"); } catch (e) { /* ignore */ }
    if (!hasSess) needAccount();
    B.ready.then(function () { needAccount(); });
  }
  syncDot();
  /* the sign-in sheet can also be opened with #login / #register in the URL */
  if (/^#(login|register)$/.test(location.hash)) B.ready.then(function () { setTimeout(function () { if (!B.signedIn()) openAuth(location.hash.slice(1)); }, 3200); });
})();
