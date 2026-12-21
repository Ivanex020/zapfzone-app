/* =====================================================================
   ZAPFZONE · Backend-Schicht (Supabase Free)
   ---------------------------------------------------------------------
   * Lädt supabase-js (lokal unter vendor/) nur, wenn zz-config.js gefüllt ist.
   * Echte Konten: Registrierung, Login, Logout, E-Mail-Bestätigung,
     Passwort vergessen, Sitzung bleibt nach dem Neuladen erhalten.
   * Synchronisiert pro Konto: Profil, Einstellungen, Favoriten, Warenkorb.
   * Liest Z-Club-Konto, Buchungen, Demo-Bestellungen, Mitteilungen.
   * Schreibt Punkte, Preise und Spielergebnisse NIE selbst: dafür gibt es
     Server-Funktionen mit Prüfung in der Datenbank (siehe supabase/).
   Ohne Konfiguration ist alles ausgeschaltet (ZZB.configured === false).
   ===================================================================== */
(function () {
  "use strict";
  var CFG = window.ZZ_CONFIG || {};
  var URL_OK = typeof CFG.supabaseUrl === "string" && /^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/i.test(CFG.supabaseUrl.trim());
  var KEY = typeof CFG.supabaseKey === "string" ? CFG.supabaseKey.trim() : "";
  var KEY_OK = /^sb_publishable_[A-Za-z0-9_-]{10,}$/.test(KEY) || /^eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(KEY);
  /* a secret key must never be used in a browser */
  var KEY_SECRET = /^sb_secret_/.test(KEY);
  if (KEY_SECRET) console.error("ZAPFZONE: In zz-config.js steht ein SECRET key. Sofort entfernen und in Supabase rotieren. Backend bleibt aus.");

  var listeners = [];
  var B = {
    configured: URL_OK && KEY_OK && !KEY_SECRET,
    misconfigured: !!(CFG.supabaseUrl || CFG.supabaseKey) && !(URL_OK && KEY_OK && !KEY_SECRET),
    client: null,
    session: null,
    user: null,
    profile: null,
    zclub: null,
    online: navigator.onLine !== false,
    syncState: "off",          /* off | idle | syncing | error | offline */
    lastSync: 0,
    lastError: null,
    recovery: false,
    onChange: function (fn) { listeners.push(fn); },
    signedIn: function () { return !!(B.user && B.session); }
  };
  window.ZZB = B;

  function emit(ev) { listeners.forEach(function (fn) { try { fn(ev, B); } catch (e) { console.warn(e); } }); }
  function setSync(s, err) { B.syncState = s; if (err !== undefined) B.lastError = err; emit("sync"); }

  window.addEventListener("online", function () { B.online = true; if (B.signedIn()) { setSync("idle"); B.pull(); } });
  window.addEventListener("offline", function () { B.online = false; if (B.signedIn()) setSync("offline"); });

  /* ---------- library loading ---------- */
  var readyResolve;
  B.ready = new Promise(function (res) { readyResolve = res; });
  function loadLib() {
    return new Promise(function (res, rej) {
      if (window.supabase && window.supabase.createClient) return res();
      var s = document.createElement("script");
      s.src = "vendor/supabase-2.120.1.min.js";
      s.onload = function () { res(); };
      s.onerror = function () { rej(new Error("supabase-js could not be loaded")); };
      document.head.appendChild(s);
    });
  }

  if (!B.configured) { readyResolve(B); }
  else {
    loadLib().then(function () {
      B.client = window.supabase.createClient(CFG.supabaseUrl.trim(), KEY, {
        auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, storageKey: "zapfzone-auth" }
      });
      B.client.auth.onAuthStateChange(function (event, session) {
        var before = B.user && B.user.id;
        B.session = session || null;
        B.user = session ? session.user : null;
        if (event === "PASSWORD_RECOVERY") { B.recovery = true; emit("recovery"); }
        if (event === "SIGNED_OUT") { B.profile = null; B.zclub = null; setSync("off"); emit("signedout"); return; }
        if (B.user && B.user.id !== before) {
          /* run outside the auth callback (supabase-js recommendation) */
          setTimeout(function () { afterSignIn(event); }, 0);
        }
        emit("auth");
      });
      return B.client.auth.getSession().then(function (r) {
        var s = r && r.data && r.data.session;
        if (s && !B.session) { B.session = s; B.user = s.user; setTimeout(function () { afterSignIn("INITIAL"); }, 0); }
        readyResolve(B); emit("ready");
      });
    }).catch(function (e) {
      console.warn("ZAPFZONE backend:", e);
      B.lastError = "lib"; readyResolve(B); emit("ready");
    });
  }

  function afterSignIn(event) {
    setSync("syncing");
    B.client.rpc("ensure_my_account").then(function () { return B.pull({ merge: true, event: event }); })
      .catch(function (e) { setSync("error", errKey(e)); });
  }

  /* ---------- error mapping (codes → translation keys) ---------- */
  function errKey(e) {
    if (!e) return "e_generic";
    var c = (e.code || e.error_code || "") + "", m = (e.message || "") + "";
    if (!navigator.onLine || /fetch|network|Failed to fetch|NetworkError/i.test(m)) return "e_offline";
    if (c === "invalid_credentials" || /Invalid login credentials/i.test(m)) return "e_credentials";
    if (c === "email_not_confirmed" || /Email not confirmed/i.test(m)) return "e_not_confirmed";
    if (c === "user_already_exists" || /already registered/i.test(m)) return "e_exists";
    if (c === "weak_password" || /Password should/i.test(m)) return "e_weak";
    if (/rate limit|over_email_send_rate_limit|over_request_rate_limit/i.test(c + m)) return "e_rate";
    if (c === "email_address_invalid" || /invalid.*email/i.test(m)) return "e_email";
    if (c === "signup_disabled") return "e_signup_off";
    if (c === "same_password") return "e_same_pw";
    if (/not authorized|Email address not authorized/i.test(m)) return "e_smtp";
    if (/JWT|session/i.test(m)) return "e_session";
    return "e_generic";
  }
  B.errKey = errKey;
  function need() { if (!B.client) throw { code: "not_configured", message: "Backend not configured" }; }
  function redirectUrl() { return location.origin + location.pathname; }

  /* ---------- auth ---------- */
  B.signUp = function (o) {
    need();
    return B.client.auth.signUp({
      email: o.email, password: o.password,
      options: {
        emailRedirectTo: redirectUrl(),
        data: { first_name: o.firstName, last_name: o.lastName || "", language: o.language || "de", terms_accepted: o.terms ? "true" : "false", terms_version: "2026-12", referred_by: o.referredBy || "" }
      }
    }).then(function (r) {
      if (r.error) throw r.error;
      var u = r.data && r.data.user;
      /* With e-mail confirmation on, an existing address returns a user without identities */
      var exists = u && Array.isArray(u.identities) && u.identities.length === 0;
      return { needsConfirm: !r.data.session, maybeExists: exists };
    });
  };
  B.signIn = function (email, password) {
    need();
    return B.client.auth.signInWithPassword({ email: email, password: password }).then(function (r) { if (r.error) throw r.error; return r.data; });
  };
  B.signOut = function () {
    need();
    return B.client.auth.signOut().then(function (r) { if (r.error) throw r.error; });
  };
  B.resend = function (email) {
    need();
    return B.client.auth.resend({ type: "signup", email: email, options: { emailRedirectTo: redirectUrl() } }).then(function (r) { if (r.error) throw r.error; });
  };
  B.resetPassword = function (email) {
    need();
    return B.client.auth.resetPasswordForEmail(email, { redirectTo: redirectUrl() }).then(function (r) { if (r.error) throw r.error; });
  };
  B.updatePassword = function (pw) {
    need();
    return B.client.auth.updateUser({ password: pw }).then(function (r) { if (r.error) throw r.error; B.recovery = false; });
  };
  B.deleteAccount = function () {
    need();
    return B.client.rpc("delete_my_account").then(function (r) {
      if (r.error) throw r.error;
      return B.client.auth.signOut({ scope: "local" }).catch(function () {});
    });
  };

  /* ---------- profile & settings ---------- */
  B.saveProfile = function (p) {
    need();
    var row = {};
    ["first_name", "last_name", "phone", "language"].forEach(function (k) { if (k in p) row[k] = p[k] === "" && k !== "first_name" ? null : p[k]; });
    return B.client.from("profiles").update(row).eq("id", B.user.id).select().single().then(function (r) {
      if (r.error) throw r.error; B.profile = r.data; emit("profile"); return r.data;
    });
  };

  /* ---------- pull everything for the signed-in user ---------- */
  var pulling = null;
  B.pull = function (opt) {
    if (!B.signedIn()) return Promise.resolve(null);
    if (pulling) return pulling;
    opt = opt || {};
    setSync("syncing");
    var c = B.client, uid = B.user.id;
    var pre = (!opt.merge && typeof B.beforePull === "function") ? Promise.resolve().then(B.beforePull).catch(function () {}) : Promise.resolve();
    pulling = pre.then(function () { return Promise.all([
      c.from("profiles").select("*").eq("id", uid).maybeSingle(),
      c.from("user_settings").select("*").eq("user_id", uid).maybeSingle(),
      c.from("favorites").select("product_id,created_at").order("created_at", { ascending: false }),
      c.from("carts").select("id,coupon_code,cart_items(item_key,qty)").eq("user_id", uid).maybeSingle(),
      c.from("zclub_accounts").select("*").eq("user_id", uid).maybeSingle(),
      c.from("zclub_transactions").select("*").order("created_at", { ascending: false }).limit(50),
      c.from("orders").select("*,order_items(*)").order("created_at", { ascending: false }).limit(30),
      c.from("notifications").select("*").order("created_at", { ascending: false }).limit(50),
      c.from("notification_state").select("*"),
      c.from("user_coupons").select("code,granted_at,used_at,coupons(percent_off,description,is_test,active,valid_from,valid_until)")
    ]); }).then(function (rs) {
      var bad = rs.filter(function (r) { return r.error; });
      if (bad.length) throw bad[0].error;
      var d = {
        profile: rs[0].data, settings: rs[1].data,
        favorites: (rs[2].data || []).map(function (x) { return x.product_id; }),
        cart: rs[3].data, zclub: rs[4].data, tx: rs[5].data || [], orders: rs[6].data || [],
        notifications: rs[7].data || [], nstate: rs[8].data || [], coupons: rs[9].data || []
      };
      B.profile = d.profile; B.zclub = d.zclub ? Object.assign({}, d.zclub, { tx: d.tx }) : null;
      B.data = d; B.lastSync = Date.now();
      setSync(B.online ? "idle" : "offline", null);
      emit({ type: "pulled", merge: !!opt.merge, event: opt.event });
      return d;
    }).catch(function (e) {
      setSync("error", errKey(e)); throw e;
    }).finally(function () { pulling = null; });
    return pulling;
  };

  /* ---------- push: favourites, cart, settings (diff against last pulled state) ---------- */
  B.pushFavorites = function (localIds) {
    if (!B.signedIn() || !B.data) return Promise.resolve();
    var server = B.data.favorites || [], uid = B.user.id;
    var add = localIds.filter(function (x) { return server.indexOf(x) < 0 && /^[A-Za-z0-9_-]{1,64}$/.test(x); });
    var del = server.filter(function (x) { return localIds.indexOf(x) < 0; });
    var jobs = [];
    if (add.length) jobs.push(B.client.from("favorites").upsert(add.map(function (id) { return { user_id: uid, product_id: id }; }), { onConflict: "user_id,product_id", ignoreDuplicates: true }));
    if (del.length) jobs.push(B.client.from("favorites").delete().eq("user_id", uid).in("product_id", del));
    if (!jobs.length) return Promise.resolve();
    return Promise.all(jobs).then(function (rs) {
      rs.forEach(function (r) { if (r.error) throw r.error; });
      B.data.favorites = localIds.slice();
    });
  };
  B.pushCart = function (cart) {
    if (!B.signedIn() || !B.data || !B.data.cart) return Promise.resolve();
    var cid = B.data.cart.id, server = {};
    (B.data.cart.cart_items || []).forEach(function (x) { server[x.item_key] = x.qty; });
    var up = [], del = [];
    Object.keys(cart).forEach(function (k) {
      var q = Math.min(99, Math.floor(+cart[k] || 0));
      if (q > 0 && server[k] !== q && /^(b:)?[A-Za-z0-9_-]{1,64}$/.test(k)) up.push({ cart_id: cid, item_key: k, qty: q });
    });
    Object.keys(server).forEach(function (k) { if (!(cart[k] > 0)) del.push(k); });
    var jobs = [];
    if (up.length) jobs.push(B.client.from("cart_items").upsert(up, { onConflict: "cart_id,item_key" }));
    if (del.length) jobs.push(B.client.from("cart_items").delete().eq("cart_id", cid).in("item_key", del));
    if (!jobs.length) return Promise.resolve();
    return Promise.all(jobs).then(function (rs) {
      rs.forEach(function (r) { if (r.error) throw r.error; });
      B.data.cart.cart_items = Object.keys(cart).filter(function (k) { return cart[k] > 0; }).map(function (k) { return { item_key: k, qty: Math.min(99, cart[k]) }; });
    });
  };
  B.pushSettings = function (notify, language) {
    if (!B.signedIn() || !B.data) return Promise.resolve();
    var s = B.data.settings || {}, jobs = [];
    if (notify && JSON.stringify(s.notify || {}) !== JSON.stringify(notify)) {
      jobs.push(B.client.from("user_settings").upsert({ user_id: B.user.id, notify: notify }, { onConflict: "user_id" }).then(function (r) { if (r.error) throw r.error; B.data.settings = Object.assign({}, s, { notify: notify }); }));
    }
    if (language && B.profile && B.profile.language !== language) {
      jobs.push(B.saveProfile({ language: language }));
    }
    return Promise.all(jobs);
  };
  B.markNotifications = function (ids, hide) {
    if (!B.signedIn() || !ids.length) return Promise.resolve();
    var now = new Date().toISOString();
    var rows = ids.map(function (id) { var r = { user_id: B.user.id, notification_id: id, read_at: now }; if (hide) r.hidden_at = now; return r; });
    return B.client.from("notification_state").upsert(rows, { onConflict: "user_id,notification_id" }).then(function (r) { if (r.error) throw r.error; });
  };

  /* ---------- trusted server functions ---------- */
  B.checkCoupon = function (code) {
    need();
    return B.client.rpc("check_coupon", { p_code: code }).then(function (r) { if (r.error) throw r.error; return r.data; });
  };
  B.createDemoOrder = function (o) {
    need();
    return B.client.rpc("create_demo_order", {
      p_fulfillment: o.fulfillment, p_slot: o.slot || null, p_contact: o.contact || {}, p_address: o.address || null,
      p_items: o.items, p_coupon: o.coupon || null
    }).then(function (r) { if (r.error) throw r.error; return r.data; });
  };
  B.wheelToday = function () {
    if (!B.signedIn()) return Promise.resolve(null);
    return B.client.rpc("berlin_today").then(function (r) {
      if (r.error) throw r.error;
      var day = r.data;
      return B.client.from("wheel_rounds").select("round,points,created_at").eq("day", day).order("round").then(function (q) {
        if (q.error) throw q.error; return { day: day, rounds: q.data || [] };
      });
    });
  };
  B.playWheel = function () {
    need();
    return B.client.rpc("play_wheel_round").then(function (r) { if (r.error) throw r.error; return r.data; });
  };

  /* refresh when the app comes back to the foreground (other device may have changed data) */
  document.addEventListener("visibilitychange", function () {
    if (document.visibilityState === "visible" && B.signedIn() && Date.now() - B.lastSync > 15000) B.pull().catch(function () {});
  });
})();
