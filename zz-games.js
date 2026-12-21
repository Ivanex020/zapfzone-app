/* =====================================================================
   ZAPFZONE · Aktivitäten V2: Übersicht, Z-QUIZ (Fragenbank), Z-REACTION
   (5 Level, Fehlsignale, Farben, Kombos), Tagesaufgaben, Missionen.
   Limits: Z-Reaction 3 Versuche, Tagesquiz 1 Wertung pro Berlin-Tag.
   Mit Konto zählt der Server (start_game_attempt, Migration 000005);
   ohne Konto oder vor der Migration zählt das Gerät (deutlich gekennzeichnet).
   Spiele vergeben keine Z-Points (Z-Points nur für Einkäufe, 10 pro 1 €).
   ===================================================================== */
(function () {
  "use strict";
  if (typeof S === "undefined") return;
  var B = window.ZZB || { signedIn: function () { return false; } };
  var BANK = window.ZZ_QUIZ || [], QCATS = window.ZZ_QUIZ_CATS || {};
  var LI = { de: 0, en: 1, ua: 2, ru: 3 };
  function li() { return LI[S.lang] != null ? LI[S.lang] : 0; }
  function tr(x) { return Array.isArray(x) ? (x[li()] || x[0]) : String(x); }
  function h(s) { return esc(s == null ? "" : String(s)); }
  function signed() { return !!(B.signedIn && B.signedIn()); }
  function missingFn(e) { return !!e && (e.code === "PGRST202" || e.code === "42883" || e.code === "PGRST205" || e.code === "42P01" || /could not find|does not exist/i.test(e.message || "")); }
  function limitErr(e) { return !!e && /daily limit/i.test(e.message || ""); }

  /* ---------------- Zählung der Versuche ---------------- */
  var LIM = { reaction: 3, quiz: 1 };
  var SRV = { day: null, ok: null, used: { reaction: 0, quiz: 0 }, best: { reaction: 0, quiz: 0 }, loading: null };
  /* Gerät: Uhr-Rücksprung erkennen (der Tag richtet sich nach dem spätesten gesehenen Zeitpunkt) */
  function safeDay() { var now = Date.now(); S.g2seen = Math.max(S.g2seen || 0, now); return bDay(Math.max(now, S.g2seen - 0)); }
  function localUsed(game) { var g = S.g2 && S.g2[game]; return g && g.day === safeDay() ? g.n : 0; }
  function localUse(game) { S.g2 = S.g2 || {}; var d = safeDay(), g = S.g2[game]; S.g2[game] = { day: d, n: (g && g.day === d ? g.n : 0) + 1 }; if (game === "reaction") S.rx = { day: d, used: S.g2[game].n }; save(); }
  function serverMode() { return signed() && SRV.ok === true; }
  function used(game) { return serverMode() && SRV.day === bDay() ? SRV.used[game] : localUsed(game); }
  function left(game) { return Math.max(0, LIM[game] - used(game)); }
  function loadSrv(force) {
    if (!signed() || !B.client) { SRV.ok = null; return Promise.resolve(); }
    if (!force && SRV.day === bDay() && SRV.ok !== null) return Promise.resolve();
    if (SRV.loading) return SRV.loading;
    SRV.loading = B.client.from("game_attempts").select("game,day,score,finished_at").limit(500).then(function (r) {
      if (r.error) { SRV.ok = missingFn(r.error) ? false : SRV.ok; return; }
      var d = bDay(); SRV.ok = true; SRV.day = d; SRV.used = { reaction: 0, quiz: 0 }; SRV.best = { reaction: 0, quiz: 0 };
      (r.data || []).forEach(function (a) { if (a.day === d && SRV.used[a.game] != null) SRV.used[a.game]++; if (a.score != null && SRV.best[a.game] != null) SRV.best[a.game] = Math.max(SRV.best[a.game], a.score); });
    }).catch(function () { /* offline: keep */ }).then(function () { SRV.loading = null; });
    return SRV.loading;
  }
  /* returns {id|null, local:boolean} or throws {limit:true} */
  function startAttempt(game) {
    if (signed() && B.client && SRV.ok !== false) {
      return B.client.rpc("start_game_attempt", { p_game: game }).then(function (r) {
        if (r.error) { if (missingFn(r.error)) { SRV.ok = false; return startAttempt(game); } if (limitErr(r.error)) throw { limit: true }; throw r.error; }
        SRV.ok = true; SRV.day = r.data.day || bDay(); SRV.used[game] = r.data.used; return { id: r.data.id, local: false };
      });
    }
    if (left(game) <= 0) return Promise.reject({ limit: true });
    localUse(game); return Promise.resolve({ id: null, local: true });
  }
  function finishAttempt(att, score, meta) {
    if (!att || !att.id || !B.client) return Promise.resolve(null);
    return B.client.rpc("finish_game_attempt", { p_id: att.id, p_score: score, p_meta: meta || {} }).then(function (r) { if (!r.error && r.data) SRV.best[att.game] = r.data.best; return r.data; }).catch(function () { return null; });
  }
  function modeNote() { return L(serverMode() ? "g2_count_srv" : signed() ? "g2_count_dev_pending" : "g2_count_dev"); }
  window.ZZGames = { left: left, used: used, loadSrv: loadSrv, LIM: LIM };

  /* ---------------- Aktivitäten-Übersicht ---------------- */
  function pips(n, m) { var s = ""; for (var i = 0; i < m; i++) s += '<i class="' + (i < n ? "on" : "") + '"></i>'; return '<span class="v2-pips" aria-hidden="true">' + s + "</span>"; }
  function taskRow(label, have, need, done, goView) {
    return '<div class="v2-task' + (done ? " done" : "") + '"><span class="tk" aria-hidden="true">' + (done ? "✓" : "") + '</span><div class="tt"><b>' + h(label) + "</b><span>" + h(L("g2_progress", { a: Math.min(have, need), b: need })) + '</span><div class="tb" role="progressbar" aria-valuemin="0" aria-valuemax="' + need + '" aria-valuenow="' + Math.min(have, need) + '"><i style="width:' + Math.min(100, have / need * 100).toFixed(0) + '%"></i></div></div>' + (done ? '<span class="sr-only">' + h(L("done_btn")) + "</span>" : '<button class="btn sm" data-go="' + goView + '">' + h(L("go_btn")) + "</button>") + "</div>";
  }
  window.renderActivities = function () {
    var v = $("#v-activities"); if (!v) return;
    /* load server state at most once per Berlin day and view entry: a failed or missing table
       must not trigger a new load + re-render on every render (that loop made the page lag) */
    var today = bDay();
    if (signed() && SRV.day !== today && SRV.tried !== today && !SRV.loading) { SRV.tried = today; loadSrv().then(function () { if (cur === "activities") window.renderActivities(); }); }
    if (signed() && window.ZZV1 && ZZV1.loadWheel && !ZZV1.wheelStatus() && SRV.wTried !== today) { SRV.wTried = today; ZZV1.loadWheel().then(function () { if (cur === "activities") window.renderActivities(); }); }
    var ws = window.ZZV1 && ZZV1.wheelStatus ? ZZV1.wheelStatus() : null;
    var wsTxt = !ws ? L("g2_loading") : ws.done ? L("g2_wh_done", { p: ws.total }) : ws.failed ? L("g2_wh_over", { p: ws.total }) : ws.n === 0 ? L("g2_wh_ready") : L("g2_wh_next", { r: ws.next });
    var rxL = left("reaction"), qd = used("quiz") > 0, qBest = S.qz2 && S.qz2.day === bDay() ? S.qz2.s : null;
    var d = dcS(), tasks = dcTasks(), ms = missionsS();
    var evs = EVENTS.filter(function (e) { return e._zz && e.off >= 0; });
    var html = '<h1 class="t-display" style="font-size:clamp(30px,8.6vw,40px)">' + h(L("act_title")) + '</h1><p class="lead">' + h(L("g2_sub")) + "</p>" +
      '<div class="v2-games">' +
      '<button class="v2-game wide" data-go="spin" style="--i:0"><span class="gi" aria-hidden="true">' + ICON("wheel", 22) + '</span><span class="gtx"><b>' + h(L("wh_name")) + '</b><span class="gs">' + h(L("g2_wh_rule")) + '</span><span class="gs" style="color:var(--ink2)">' + h(wsTxt) + '</span></span><span class="dx-arr" aria-hidden="true">' + ICON("chev", 18) + "</span></button>" +
      '<button class="v2-game" data-go="quiz" style="--i:1"><span class="gi" aria-hidden="true">?</span><b>Z-QUIZ</b><span class="gs">' + h(L("g2_qz_card", { n: BANK.length })) + '</span><span class="gs" style="color:var(--ink2)">' + h(qd ? (qBest != null ? L("g2_qz_done_s", { s: qBest }) : L("g2_qz_done")) : L("g2_qz_open")) + '</span><span class="gt">' + h(L("g2_play")) + "</span></button>" +
      '<button class="v2-game" data-go="reaction" style="--i:2"><span class="gi" aria-hidden="true"><img alt="" src="' + DROP_IMG + '" style="width:20px"></span><b>Z-REACTION</b><span class="gs">' + h(L("g2_rx_card")) + "</span>" + pips(rxL, LIM.reaction) + '<span class="gs">' + h(L("g2_left", { n: rxL, m: LIM.reaction })) + " · " + h(L("g2_best", { s: bestRx() })) + '</span><span class="gt">' + h(rxL ? L("g2_play") : L("g2_tomorrow")) + "</span></button>" +
      "</div>" +
      '<div class="sec"><h2>' + h(L("dc_name")) + '</h2><span>' + h(L("reset_info")) + '</span></div><div class="card v2-card">' + tasks.map(function (t) { var have = d.c[t.k] || 0; return taskRow(L("dt_" + t.k), have, t.n, have >= t.n, t.go); }).join("") + '<p class="v2-empty-line" style="margin:8px 0 2px;font-size:12px">' + h(L("g2_no_reward")) + "</p></div>" +
      '<div class="sec"><h2>' + h(L("ms_name")) + '</h2><span>' + h(L("g2_week")) + '</span></div><div class="card v2-card">' + MISSIONS.map(function (m) { var have = ms.c[m.k] || 0; return taskRow(L("mt_" + m.id), have, m.n, have >= m.n, m.go); }).join("") + "</div>" +
      (evs.length ? '<div class="sec"><h2>' + h(L("ev_name")) + '</h2><button class="mbtn" data-go="events">' + h(L("ev_all")) + '</button></div><div class="evs">' + evs.map(evCard).join("") + "</div>" : "") +
      '<p class="v2-foot-note">' + h(L("g2_note")) + " " + h(modeNote()) + "</p>";
    if (v._zzHtml === html && v.firstChild) return; /* nothing changed: keep the DOM (no flicker) */
    v._zzHtml = html;
    v.innerHTML = html;
    bindGo(v);
    v.querySelectorAll("[data-ev]").forEach(function (b) { b.onclick = function () { evSheet(b.dataset.ev); }; });
  };
  function bestRx() { return Math.max(S.rx2Best || 0, serverMode() ? SRV.best.reaction : 0); }

  /* ================= Z-QUIZ ================= */
  var QZ_N = 10, QZ_SEC = 20;
  var Q = { mode: null, list: [], i: 0, score: 0, ans: null, order: [], timer: null, t0: 0, att: null, cat: "all", lvl: 0, perCat: {} };
  function seededRnd(seed) { return function () { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }; }
  function shuffle(arr, rnd) { var a = arr.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(rnd() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function dailySet() {
    var rnd = seededRnd(dayHash() + 77);
    var byLvl = [1, 2, 3].map(function (l) { return shuffle(BANK.filter(function (q) { return q.lvl === l; }), rnd); });
    var pick = byLvl[0].slice(0, 3).concat(byLvl[1].slice(0, 4), byLvl[2].slice(0, 3));
    return pick;  /* leicht → schwer */
  }
  function qzStopTimer() { if (Q.timer) { clearTimeout(Q.timer); Q.timer = null; } }
  window.qzStop = qzStopTimer;
  function qzMenu() {
    var v = $("#v-quiz"); qzStopTimer();
    var qd = used("quiz") > 0, ql = left("quiz"), last = S.qz2 && S.qz2.day === bDay() ? S.qz2 : null;
    var cats = Object.keys(QCATS);
    v.innerHTML = backBtn() + '<div class="eyebrow">Z-QUIZ</div><h1 class="t-h1">' + h(L("g2_qz_h")) + '</h1><p class="lead">' + h(L("g2_qz_intro", { n: BANK.length, c: cats.length })) + "</p>" +
      '<div class="card v2-card" style="padding:16px"><div class="eyebrow">' + h(L("g2_qz_daily")) + '</div><b style="display:block;font-size:17px;margin:6px 0 4px">' + h(L("g2_qz_daily_t", { n: QZ_N, s: QZ_SEC })) + '</b><p class="muted" style="margin:0 0 12px;font-size:13px">' + h(qd ? (last ? L("g2_qz_daily_done", { s: last.s, n: last.n }) : L("g2_qz_done")) : L("g2_qz_daily_p")) + "</p>" +
      '<button class="btn primary" id="qzDaily"' + (ql > 0 ? "" : " disabled") + ">" + h(ql > 0 ? L("g2_qz_start_daily") : L("g2_tomorrow")) + "</button></div>" +
      '<div class="sec"><h2>' + h(L("g2_qz_train")) + '</h2></div><div class="card v2-card" style="padding:16px"><p class="muted" style="margin:0 0 10px;font-size:13px">' + h(L("g2_qz_train_p")) + '</p><div class="flbl">' + h(L("g2_qz_cat")) + '</div><div class="v2-pick" role="group" aria-label="' + h(L("g2_qz_cat")) + '">' +
      ['<button class="chip' + (Q.cat === "all" ? " on" : "") + '" data-qcat="all" aria-pressed="' + (Q.cat === "all") + '">' + h(L("g2_all_cats")) + "</button>"].concat(cats.map(function (k) { return '<button class="chip' + (Q.cat === k ? " on" : "") + '" data-qcat="' + k + '" aria-pressed="' + (Q.cat === k) + '">' + h(tr(QCATS[k])) + "</button>"; })).join("") + '</div><div class="flbl" style="margin-top:12px">' + h(L("g2_qz_lvl")) + '</div><div class="v2-pick" role="group" aria-label="' + h(L("g2_qz_lvl")) + '">' +
      [0, 1, 2, 3].map(function (l) { return '<button class="chip' + (Q.lvl === l ? " on" : "") + '" data-qlvl="' + l + '" aria-pressed="' + (Q.lvl === l) + '">' + h(L("g2_lvl_" + l)) + "</button>"; }).join("") +
      '</div><p class="muted" id="qzPool" style="font-size:12px;margin:10px 0 12px"></p><button class="btn" id="qzTrain">' + h(L("g2_qz_start_train")) + "</button></div>" +
      '<p class="v2-foot-note">' + h(L("g2_qz_note")) + " " + h(modeNote()) + "</p>";
    bindGo(v);
    function pool() { return BANK.filter(function (q) { return (Q.cat === "all" || q.cat === Q.cat) && (!Q.lvl || q.lvl === Q.lvl); }); }
    function upd() { var n = pool().length; $("#qzPool").textContent = L("g2_qz_pool", { n: n }); $("#qzTrain").disabled = n === 0; }
    v.querySelectorAll("[data-qcat]").forEach(function (b) { b.onclick = function () { Q.cat = b.dataset.qcat; v.querySelectorAll("[data-qcat]").forEach(function (x) { x.classList.toggle("on", x === b); x.setAttribute("aria-pressed", x === b); }); upd(); }; });
    v.querySelectorAll("[data-qlvl]").forEach(function (b) { b.onclick = function () { Q.lvl = +b.dataset.qlvl; v.querySelectorAll("[data-qlvl]").forEach(function (x) { x.classList.toggle("on", x === b); x.setAttribute("aria-pressed", x === b); }); upd(); }; });
    upd();
    $("#qzTrain").onclick = function () { var p = shuffle(pool(), Math.random); qzBegin("train", p.slice(0, QZ_N), null); };
    $("#qzDaily").onclick = function () {
      var b = $("#qzDaily"); b.disabled = true;
      startAttempt("quiz").then(function (att) { if (att) att.game = "quiz"; qzBegin("daily", dailySet(), att); })
        .catch(function (e) { b.disabled = false; toast(e && e.limit ? L("g2_limit") : (window.ZZV1 ? ZZV1.errText(e) : L("v2_ptr_err"))); if (e && e.limit) { loadSrv(true).then(qzMenu); } });
    };
  }
  function qzBegin(mode, list, att) {
    Q.mode = mode; Q.list = list; Q.i = 0; Q.score = 0; Q.att = att; Q.perCat = {};
    Q.rnd = mode === "daily" ? seededRnd(dayHash() + 5) : Math.random;
    qzShow();
  }
  function qzShow() {
    var v = $("#v-quiz"), q = Q.list[Q.i]; qzStopTimer();
    Q.ans = null; Q.order = shuffle([0, 1, 2, 3].slice(0, q.a.length), Q.rnd);
    v.innerHTML = '<button class="btn sm back" id="qzQuit">← ' + h(L("g2_quit")) + "</button>" +
      '<div class="v2-qz-top"><span>' + h(L(Q.mode === "daily" ? "g2_qz_daily" : "g2_qz_train")) + " · " + (Q.i + 1) + " / " + Q.list.length + '</span><span aria-live="polite">' + h(L("g2_score", { s: Q.score })) + "</span></div>" +
      '<div class="v2-qz-prog" role="progressbar" aria-valuemin="0" aria-valuemax="' + Q.list.length + '" aria-valuenow="' + Q.i + '"><i style="width:' + (Q.i / Q.list.length * 100) + '%"></i></div>' +
      '<div class="v2-qz-timer" aria-hidden="true"><i id="qzT"></i></div>' +
      '<div class="v2-qz-tags" style="margin-top:14px"><span>' + h(tr(QCATS[q.cat] || q.cat)) + "</span><span>" + h(L("g2_lvl_" + q.lvl)) + "</span></div>" +
      '<h2 class="v2-qz-q" id="qzQ" tabindex="-1">' + h(tr(q.q)) + "</h2>" +
      '<div class="v2-qz-a" role="group" aria-labelledby="qzQ">' + Q.order.map(function (oi, k) { return '<button data-a="' + oi + '"><span class="k" aria-hidden="true">' + "ABCD"[k] + "</span><span>" + h(tr(q.a[oi])) + "</span></button>"; }).join("") + "</div>" +
      '<div id="qzX" aria-live="polite"></div>';
    v.scrollTop = 0;
    var tb = $("#qzT");
    if (tb && !reduced()) { tb.style.transition = "none"; tb.style.transform = "scaleX(1)"; requestAnimationFrame(function () { requestAnimationFrame(function () { tb.style.transition = "transform " + QZ_SEC + "s linear"; tb.style.transform = "scaleX(0)"; }); }); }
    Q.timer = setTimeout(function () { qzAnswer(-1); }, QZ_SEC * 1000);
    v.querySelectorAll("[data-a]").forEach(function (b) { b.onclick = function () { qzAnswer(+b.dataset.a); }; });
    $("#qzQuit").onclick = function () { qzStopTimer(); if (Q.mode === "daily" && Q.i < Q.list.length) { if (!confirm(L("g2_quit_q"))) { Q.timer = setTimeout(function () { qzAnswer(-1); }, QZ_SEC * 1000); return; } qzResult(true); } else qzMenu(); };
    var qh = $("#qzQ"); if (qh) qh.focus({ preventScroll: true });
  }
  function qzAnswer(idx) {
    if (Q.ans != null || cur !== "quiz") return;
    qzStopTimer(); Q.ans = idx;
    var q = Q.list[Q.i], ok = idx === q.c;
    if (ok) Q.score++;
    var pc = Q.perCat[q.cat] = Q.perCat[q.cat] || { a: 0, n: 0 }; pc.n++; if (ok) pc.a++;
    haptic(ok ? 14 : [30, 40, 30]);
    var v = $("#v-quiz");
    v.querySelectorAll("[data-a]").forEach(function (b) { var a = +b.dataset.a; b.disabled = true; if (a === q.c) b.classList.add("ok"); else if (a === idx) b.classList.add("bad"); });
    var tb = $("#qzT"); if (tb) { var cs = getComputedStyle(tb).transform; tb.style.transition = "none"; tb.style.transform = cs; }
    var last = Q.i + 1 >= Q.list.length;
    $("#qzX").innerHTML = '<div class="v2-qz-x ' + (ok ? "ok" : "bad") + '"><b>' + h(ok ? L("g2_right") : idx < 0 ? L("g2_timeout") : L("g2_wrong", { a: tr(q.a[q.c]) })) + "</b>" + h(tr(q.x)) + '</div><button class="btn primary" id="qzNext" style="margin-top:12px">' + h(last ? L("g2_result") : L("g2_next")) + "</button>";
    var top = v.querySelector(".v2-qz-top span[aria-live]"); if (top) top.textContent = L("g2_score", { s: Q.score });
    var nb = $("#qzNext"); nb.focus({ preventScroll: true }); nb.scrollIntoView({ block: "nearest", behavior: reduced() ? "auto" : "smooth" });
    nb.onclick = function () { if (last) qzResult(false); else { Q.i++; qzShow(); } };
  }
  function qzResult(aborted) {
    var v = $("#v-quiz"), n = Q.list.length, answered = Object.keys(Q.perCat).reduce(function (a, k) { return a + Q.perCat[k].n; }, 0);
    var acc = answered ? Math.round(Q.score / answered * 100) : 0;
    S.qzHist = [{ t: Date.now(), s: Q.score, scored: Q.mode === "daily" }].concat(S.qzHist || []).slice(0, 30);
    if (Q.mode === "daily") { S.qz2 = { day: bDay(), s: Q.score, n: n }; S.qz = { day: bDay(), s: Math.min(5, Q.score) }; finishAttempt(Q.att, Q.score, { n: n, aborted: !!aborted }); }
    else S.qzTrainBest = Math.max(S.qzTrainBest || 0, Q.score);
    save(); try { track("quiz"); } catch (e) { /* ignore */ }
    if (!aborted && acc >= 80 && typeof confetti === "function" && !reduced()) confetti(36);
    var cats = Object.keys(Q.perCat);
    v.innerHTML = backBtn() + '<div class="v2-res"><div class="eyebrow">' + h(L(Q.mode === "daily" ? "g2_qz_daily" : "g2_qz_train")) + '</div><div class="big">' + Q.score + "/" + n + '</div><p class="lead" style="margin:8px 0 0">' + h(L(acc >= 80 ? "g2_res_top" : acc >= 50 ? "g2_res_good" : "g2_res_try")) + "</p></div>" +
      '<div class="v2-stats"><div><b>' + acc + ' %</b><span>' + h(L("g2_acc")) + "</span></div><div><b>" + answered + "</b><span>" + h(L("g2_answered")) + "</span></div><div><b>" + (Q.mode === "daily" ? "1/1" : (S.qzTrainBest || 0)) + "</b><span>" + h(L(Q.mode === "daily" ? "g2_daily_done" : "g2_best_train")) + "</span></div></div>" +
      (cats.length ? '<div class="card v2-card">' + cats.map(function (k) { var c = Q.perCat[k]; return '<div class="v2-row"><div class="v2-row-tx"><b>' + h(tr(QCATS[k] || k)) + '</b></div><span class="v2-amt ' + (c.a === c.n ? "pos" : "") + '">' + c.a + "/" + c.n + "</span></div>"; }).join("") + "</div>" : "") +
      '<div class="grid2" style="margin-top:14px"><button class="btn primary" id="qzAgain">' + h(L("g2_train_again")) + '</button><button class="btn" data-go="activities">' + h(L("tl_activities")) + "</button></div>" +
      '<p class="v2-foot-note">' + h(L("g2_no_points")) + "</p>";
    bindGo(v);
    $("#qzAgain").onclick = function () { qzMenu(); };
  }
  window.renderQuiz = function () { if (signed() && SRV.day !== bDay()) loadSrv().then(function () { if (cur === "quiz" && !Q.list.length) qzMenu(); }); Q.list = []; qzMenu(); };

  /* ================= Z-REACTION ================= */
  var LV = [
    { n: 8, win: 1400, gap: [700, 1200], stop: 0, color: false, combo: 0, rule: "g2_rx_r1" },
    { n: 9, win: 1250, gap: [650, 1100], stop: .3, color: false, combo: 0, rule: "g2_rx_r2" },
    { n: 9, win: 1150, gap: [600, 1000], stop: 0, color: true, combo: 0, rule: "g2_rx_r3" },
    { n: 10, win: 1300, gap: [550, 950], stop: .25, color: false, combo: .35, rule: "g2_rx_r4" },
    { n: 12, win: 900, gap: [450, 850], stop: .3, color: false, combo: .2, rule: "g2_rx_r5" }
  ];
  var R = null;
  function rxClear() { if (!R) return; R.timers.forEach(clearTimeout); R.timers = []; }
  function rxT(fn, ms) { var id = setTimeout(function () { R.timers = R.timers.filter(function (x) { return x !== id; }); fn(); }, ms); R.timers.push(id); return id; }
  window.rxAbort = function () { if (R && R.on) { rxClear(); R.on = false; rxSave(true); } };
  function rnd(a, b) { return a + Math.random() * (b - a); }
  function hud() {
    var v = $("#v-reaction"); if (!v || !R) return;
    var set = function (id, t) { var e = v.querySelector(id); if (e) e.textContent = t; };
    set("#rxLv", (R.lv + 1) + "/" + LV.length); set("#rxSc", String(R.score)); set("#rxLife", "♥".repeat(R.lives) + "♡".repeat(3 - R.lives)); set("#rxSt", "×" + (1 + Math.min(R.streak, 10) / 10).toFixed(1));
  }
  function rxView() {
    var v = $("#v-reaction"), lf = left("reaction");
    v.innerHTML = backBtn() + '<div class="eyebrow">Z-REACTION</div><h1 class="t-h1">' + h(L("g2_rx_h")) + '</h1><p class="lead">' + h(L("g2_rx_intro")) + "</p>" +
      '<div class="v2-rx-hud"><div><b id="rxLv">1/5</b><span>' + h(L("g2_level")) + '</span></div><div><b id="rxSc">0</b><span>' + h(L("g2_points")) + '</span></div><div><b id="rxLife">♥♥♥</b><span>' + h(L("g2_lives")) + '</span></div><div><b id="rxSt">×1.0</b><span>' + h(L("g2_streak")) + "</span></div></div>" +
      '<div class="v2-rx-rule" id="rxRule" aria-live="assertive">' + h(L("g2_rx_ready")) + "</div>" +
      '<div class="v2-rx-arena" id="rxArena" aria-label="' + h(L("g2_rx_arena")) + '"><div class="v2-rx-cover" id="rxCover"><b>' + h(L("g2_left", { n: lf, m: LIM.reaction })) + "</b>" + pips(lf, LIM.reaction) +
      '<p class="muted" style="max-width:30em;font-size:13px;margin:0">' + h(L("g2_rx_rules")) + '</p><button class="btn primary" id="rxGo" style="width:auto;min-width:200px"' + (lf ? "" : " disabled") + ">" + h(lf ? L("g2_rx_start") : L("g2_tomorrow")) + '</button><span class="muted" style="font-size:12px">' + h(L("g2_best", { s: bestRx() })) + "</span></div></div>" +
      '<p class="v2-foot-note">' + h(L("g2_rx_fair")) + " " + h(modeNote()) + "</p>";
    bindGo(v);
    var g = $("#rxGo"); if (g) g.onclick = rxStart;
  }
  function rxStart() {
    var g = $("#rxGo"); if (g) g.disabled = true;
    startAttempt("reaction").then(function (att) {
      if (att) att.game = "reaction";
      R = { on: true, att: att, lv: 0, k: 0, score: 0, lives: 3, streak: 0, bestStreak: 0, hits: 0, misses: 0, wrong: 0, avoided: 0, rts: [], timers: [], sig: null, t0: Date.now(), lastXY: null, paused: false };
      hud(); rxLevelIntro();
    }).catch(function (e) { if (g) g.disabled = false; toast(e && e.limit ? L("g2_limit") : (window.ZZV1 ? ZZV1.errText(e) : L("v2_ptr_err"))); if (e && e.limit) loadSrv(true).then(rxView); });
  }
  function cover(html) { var a = $("#rxArena"); if (!a) return; var c = $("#rxCover"); if (!c) { c = document.createElement("div"); c.className = "v2-rx-cover"; c.id = "rxCover"; a.appendChild(c); } c.innerHTML = html; c.hidden = !html; if (!html) c.remove(); }
  function rxLevelIntro() {
    var cfg = LV[R.lv]; R.k = 0;
    $("#rxRule").textContent = L(cfg.rule);
    var n = 3;
    var tick = function () { if (!R || !R.on) return; cover('<span class="muted">' + h(L("g2_level")) + " " + (R.lv + 1) + '</span><b style="font-size:20px">' + h(L(cfg.rule)) + '</b><span class="cd">' + n + "</span>"); n--; if (n >= 0) rxT(tick, reduced() ? 400 : 750); else { cover(""); rxT(rxNext, 300); } };
    tick();
  }
  function rxNext() {
    if (!R || !R.on) return;
    var cfg = LV[R.lv];
    if (R.k >= cfg.n) { R.lv++; if (R.lv >= LV.length) return rxEnd(false); hud(); return rxLevelIntro(); }
    R.k++;
    var a = $("#rxArena"); if (!a) return;
    var W = a.clientWidth, H = a.clientHeight, pad = 52, x, y, tries = 0;
    do { x = rnd(pad, W - pad); y = rnd(pad, H - pad); tries++; } while (R.lastXY && Math.hypot(x - R.lastXY[0], y - R.lastXY[1]) < 110 && tries < 12);
    R.lastXY = [x, y];
    var type = "go", need = 1, r = Math.random();
    if (cfg.color) { type = r < .45 ? "green" : r < .72 ? "blue" : "yellow"; }
    else if (r < cfg.stop) type = "stop";
    else if (r < cfg.stop + cfg.combo) { need = 2; }
    var target = type === "go" || type === "green";
    var el = document.createElement("button");
    el.className = "v2-rx-sig " + type + (need > 1 ? " combo" : ""); el.style.left = x + "px"; el.style.top = y + "px"; el.dataset.n = need;
    el.setAttribute("aria-label", L(target ? "g2_rx_tap" : "g2_rx_notap"));
    el.innerHTML = type === "go" ? '<img alt="" src="' + DROP_IMG + '">' : type === "stop" ? "✕" : "";
    a.appendChild(el);
    var born = performance.now(), win = cfg.win * (need > 1 ? 1.25 : 1), taps = 0, done = false;
    R.sig = el;
    function finish(cls) { done = true; el.classList.add(cls); setTimeout(function () { el.remove(); }, 260); R.sig = null; hud(); if (R.lives <= 0) return rxEnd(false); rxT(rxNext, rnd(cfg.gap[0], cfg.gap[1])); }
    el.addEventListener("pointerdown", function (e) {
      e.preventDefault(); e.stopPropagation(); if (done || !R || !R.on) return;
      if (!target) { R.wrong++; R.lives--; R.streak = 0; fx(x, y, L("g2_rx_wrong"), "bad"); haptic([40, 30, 40]); a.classList.remove("v2-flash-bad"); void a.offsetWidth; a.classList.add("v2-flash-bad"); clearTimeout(tm); return finish("gone"); }
      taps++;
      if (taps < need) { el.dataset.n = need - taps; haptic(8); return; }
      var rt = Math.round(performance.now() - born);
      R.hits++; R.streak++; R.bestStreak = Math.max(R.bestStreak, R.streak); R.rts.push(rt);
      var pts = Math.round((50 + Math.max(0, win - rt) / win * 50) * (1 + Math.min(R.streak, 10) / 10) * (need > 1 ? 1.5 : 1));
      R.score += pts; fx(x, y, "+" + pts, "ok"); haptic(12); clearTimeout(tm);
      if (window.zzBurst && !reduced()) try { zzBurst(a, x, y, need > 1); } catch (er) { /* ignore */ }
      finish("hit");
    });
    var tm = rxT(function () {
      if (done) return;
      if (target) { R.misses++; R.lives--; R.streak = 0; fx(x, y, L("g2_rx_miss"), "bad"); haptic(30); }
      else { R.avoided++; R.score += 20; fx(x, y, "+20", "ok"); }
      finish("gone");
    }, win);
  }
  function fx(x, y, t, cls) { var a = $("#rxArena"); if (!a) return; var f = document.createElement("span"); f.className = "v2-rx-fx " + cls; f.style.left = x + "px"; f.style.top = y + "px"; f.textContent = t; a.appendChild(f); setTimeout(function () { f.remove(); }, 720); }
  function rxStats() {
    var dec = R.hits + R.misses + R.wrong + R.avoided;
    return { score: R.score, level: Math.min(R.lv + 1, LV.length), acc: dec ? Math.round((R.hits + R.avoided) / dec * 100) : 0, avg: R.rts.length ? Math.round(R.rts.reduce(function (a, b) { return a + b; }, 0) / R.rts.length) : null, fastest: R.rts.length ? Math.min.apply(null, R.rts) : null, streak: R.bestStreak, secs: Math.round((Date.now() - R.t0) / 1000) };
  }
  function rxSave(aborted) {
    var st = rxStats(), prev = S.rx2Best || 0;
    if (!aborted) { S.rx2Best = Math.max(prev, st.score); S.rxBest = Math.max(S.rxBest || 0, st.score); if (st.fastest && (!S.rxBestRt || st.fastest < S.rxBestRt)) S.rxBestRt = st.fastest; }
    S.rxHist = [{ t: Date.now(), score: st.score, ab: !!aborted }].concat(S.rxHist || []).slice(0, 30); save();
    try { track("react"); } catch (e) { /* ignore */ }
    finishAttempt(R.att, Math.min(5000, st.score), { level: st.level, acc: st.acc, avg: st.avg, aborted: !!aborted });
    return { st: st, rec: !aborted && st.score > prev };
  }
  function rxEnd() {
    if (!R || !R.on) return; R.on = false; rxClear();
    var res = rxSave(false), st = res.st, lf = left("reaction");
    if (res.rec && typeof confetti === "function" && !reduced()) confetti(40);
    $("#rxRule").textContent = L(R.lives > 0 ? "g2_rx_clear" : "g2_rx_over");
    cover('<span class="muted">' + h(res.rec ? L("g2_record") : L("g2_result")) + '</span><span class="cd" style="font-size:56px">' + st.score + "</span>" +
      '<div class="v2-stats" style="width:100%;max-width:340px;margin:6px 0"><div><b>' + st.level + "/" + LV.length + "</b><span>" + h(L("g2_level")) + "</span></div><div><b>" + st.acc + " %</b><span>" + h(L("g2_acc")) + "</span></div><div><b>" + (st.avg ? st.avg + " ms" : "–") + "</b><span>" + h(L("g2_avg")) + "</span></div><div><b>" + st.streak + "</b><span>" + h(L("g2_best_streak")) + "</span></div><div><b>" + (st.fastest ? st.fastest + " ms" : "–") + "</b><span>" + h(L("g2_fastest")) + "</span></div><div><b>" + st.secs + " s</b><span>" + h(L("g2_time")) + "</span></div></div>" +
      '<span class="muted" style="font-size:12px">' + h(L("g2_left", { n: lf, m: LIM.reaction })) + "</span>" +
      '<button class="btn primary" id="rxAgain" style="width:auto;min-width:200px"' + (lf ? "" : " disabled") + ">" + h(lf ? L("g2_again") : L("g2_tomorrow")) + "</button>");
    var b = $("#rxAgain"); if (b) b.onclick = function () { rxView(); rxStart(); };
  }
  document.addEventListener("visibilitychange", function () { if (document.hidden && R && R.on) { window.rxAbort(); try { toast(L("g2_rx_aborted")); } catch (e) { /* ignore */ } if (cur === "reaction") rxView(); } });
  window.renderReaction = function () { if (R && R.on) return; if (signed() && SRV.day !== bDay()) loadSrv().then(function () { if (cur === "reaction" && !(R && R.on)) rxView(); }); rxView(); };

  /* Missionen/Tagesaufgaben ohne Z-Points: Abholen-Knöpfe gibt es nicht mehr */
  window.bindMissions = function () { };
  window.dcBind = function () { };
  if (typeof B.onChange === "function") B.onChange(function (ev) { if (ev === "signedout" || (ev && ev.type === "pulled")) { SRV.day = null; SRV.ok = null; } });
})();
