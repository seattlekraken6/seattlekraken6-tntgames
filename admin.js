/* Owner dashboard: www.tntgames.fun/admin
   Asks for the dashboard password (ADMIN_PASSWORD in Vercel). The password is kept only for
   this browser tab and is cleared with "Lock" or when the tab closes. */

(function () {
  var esc = window.TNT.escapeHTML;
  var body = document.getElementById("admin-body");
  var updated = document.getElementById("admin-updated");
  var days = 30;
  var lastData = null;

  var gameNames = {};
  (window.TNT_GAMES || []).forEach(function (g) {
    gameNames[g.slug] = g.title;
    (g.formerSlugs || []).forEach(function (old) { gameNames[old] = g.title; }); // renamed games
  });
  function gameName(slug) { return gameNames[slug] || slug || "Unknown"; }

  // ---------------------------------------------------------------------------
  // Formatting

  function num(n) { return Number(n || 0).toLocaleString("en-US"); }
  function duration(sec) {
    sec = Math.round(Number(sec) || 0);
    if (sec < 60) return sec + "s";
    var m = Math.round(sec / 60);
    if (m < 60) return m + "m";
    var h = Math.floor(m / 60), r = m % 60;
    return h + "h" + (r ? " " + r + "m" : "");
  }
  function hours(sec) {
    var h = (Number(sec) || 0) / 3600;
    return h >= 10 ? Math.round(h).toLocaleString("en-US") : h.toFixed(1);
  }
  function day(iso) {
    var d = new Date(String(iso).slice(0, 10) + "T12:00:00");
    return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
  }
  function when(iso) {
    var d = new Date(iso);
    var diff = (Date.now() - d.getTime()) / 1000;
    if (diff < 60) return "just now";
    if (diff < 3600) return Math.floor(diff / 60) + " min ago";
    if (diff < 86400) return Math.floor(diff / 3600) + " h ago";
    return d.toLocaleDateString("en-US", { month: "short", day: "numeric" }) + ", " + d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
  }
  var DEVICE = { phone: "Phone", tablet: "Tablet", computer: "Computer", unknown: "Unknown" };
  var countryNames = (function () {
    try { return new Intl.DisplayNames(["en"], { type: "region" }); } catch (e) { return null; }
  })();
  function country(code) {
    if (!code || code === "unknown") return "Unknown";
    try { return (countryNames && countryNames.of(code)) || code; } catch (e) { return code; }
  }

  // ---------------------------------------------------------------------------
  // Column chart (one measure per chart, one axis)

  function niceMax(v) {
    if (v <= 0) return 4;
    var p = Math.pow(10, Math.floor(Math.log10(v)));
    var steps = [1, 2, 2.5, 5, 10];
    for (var i = 0; i < steps.length; i++) if (steps[i] * p >= v) return steps[i] * p;
    return 10 * p;
  }

  function columnChart(el, points, opts) {
    var W = Math.max(280, el.clientWidth || 600), H = 200;
    var m = { l: 44, r: 8, t: 12, b: 26 };
    var iw = W - m.l - m.r, ih = H - m.t - m.b;
    var top = Math.max.apply(null, points.map(function (p) { return p.value; }).concat([0]));
    var max = opts.niceMax ? opts.niceMax(top) : niceMax(top);
    // Whole-number charts need a whole-number middle tick (0, 3, 6 rather than 0, 2.5, 5).
    if (opts.integer) { max = Math.max(4, Math.ceil(max)); if (max % 2) max += 1; }
    var n = points.length || 1, band = iw / n;
    var bw = Math.min(24, Math.max(1, band >= 6 ? band * 0.62 : band - 1));
    var ticks = [0, max / 2, max];
    var y = function (v) { return m.t + ih - (v / max) * ih; };

    var bars = points.map(function (p, i) {
      var h = (p.value / max) * ih;
      if (h <= 0) return "";
      var x = m.l + band * i + (band - bw) / 2, top = m.t + ih - h, r = Math.min(4, bw / 2, h);
      return '<path class="viz-bar" data-i="' + i + '" d="M' + x + "," + (m.t + ih) + "V" + (top + r) + "Q" + x + "," + top + " " + (x + r) + "," + top +
        "H" + (x + bw - r) + "Q" + (x + bw) + "," + top + " " + (x + bw) + "," + (top + r) + "V" + (m.t + ih) + 'Z"/>';
    }).join("");
    var grid = ticks.map(function (t) {
      return '<line class="viz-grid" x1="' + m.l + '" x2="' + (W - m.r) + '" y1="' + y(t) + '" y2="' + y(t) + '"/>' +
        '<text class="viz-tick" x="' + (m.l - 8) + '" y="' + (y(t) + 4) + '" text-anchor="end">' + esc(opts.tick(t)) + "</text>";
    }).join("");
    var labelIdx = n > 2 ? [0, Math.floor((n - 1) / 2), n - 1] : points.map(function (_, i) { return i; });
    var xlabels = labelIdx.map(function (i) {
      var x = m.l + band * i + band / 2;
      var anchor = i === 0 ? "start" : i === n - 1 ? "end" : "middle";
      if (i === 0) x = m.l; if (i === n - 1 && n > 1) x = W - m.r;
      return '<text class="viz-tick" x="' + x + '" y="' + (H - 6) + '" text-anchor="' + anchor + '">' + esc(day(points[i].label)) + "</text>";
    }).join("");

    el.innerHTML =
      '<svg viewBox="0 0 ' + W + " " + H + '" width="' + W + '" height="' + H + '" role="img" tabindex="0" aria-label="' + esc(opts.title) + ', by day. Use the arrow keys to read each day.">' +
      grid + '<g class="viz-bars">' + bars + "</g>" +
      '<line class="viz-cursor" y1="' + m.t + '" y2="' + (m.t + ih) + '" hidden/>' + xlabels +
      '<rect class="viz-hit" x="' + m.l + '" y="' + m.t + '" width="' + iw + '" height="' + ih + '"/></svg>' +
      '<div class="viz-tip" hidden></div>';

    var svg = el.querySelector("svg"), tip = el.querySelector(".viz-tip"), cursor = el.querySelector(".viz-cursor");
    var current = -1;
    function show(i) {
      if (i < 0 || i >= n) return hide();
      current = i;
      var p = points[i], cx = m.l + band * i + band / 2;
      cursor.setAttribute("x1", cx); cursor.setAttribute("x2", cx); cursor.removeAttribute("hidden");
      Array.prototype.forEach.call(svg.querySelectorAll(".viz-bar"), function (b) { b.classList.toggle("on", +b.getAttribute("data-i") === i); });
      tip.innerHTML = "<b>" + esc(opts.format(p.value)) + "</b><span>" + esc(day(p.label)) + "</span>";
      tip.hidden = false;
      var scale = el.clientWidth / W;
      var left = cx * scale, tw = tip.offsetWidth;
      tip.style.left = Math.max(0, Math.min(el.clientWidth - tw, left - tw / 2)) + "px";
      tip.style.top = Math.max(0, (y(p.value) * scale) - tip.offsetHeight - 10) + "px";
    }
    function hide() {
      current = -1; tip.hidden = true; cursor.setAttribute("hidden", "");
      Array.prototype.forEach.call(svg.querySelectorAll(".viz-bar.on"), function (b) { b.classList.remove("on"); });
    }
    svg.addEventListener("pointermove", function (e) {
      var r = svg.getBoundingClientRect(), x = (e.clientX - r.left) / (r.width / W);
      if (x < m.l || x > W - m.r) return hide();
      show(Math.floor((x - m.l) / band));
    });
    svg.addEventListener("pointerleave", hide);
    svg.addEventListener("blur", hide);
    svg.addEventListener("keydown", function (e) {
      if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
        e.preventDefault();
        show(current < 0 ? n - 1 : Math.max(0, Math.min(n - 1, current + (e.key === "ArrowRight" ? 1 : -1))));
      } else if (e.key === "Escape") hide();
    });
  }

  // ---------------------------------------------------------------------------
  // Page sections

  function kpi(label, value, note) {
    return '<div class="kpi"><span class="kpi-label">' + esc(label) + '</span><span class="kpi-value">' + esc(value) + "</span>" +
      (note ? '<span class="kpi-note">' + esc(note) + "</span>" : "") + "</div>";
  }

  function shareRows(items, nameFn, valueKey, fmt) {
    if (!items.length) return '<p class="muted">Nothing yet.</p>';
    var max = Math.max.apply(null, items.map(function (x) { return Number(x[valueKey]) || 0; }).concat([1]));
    return '<ul class="share-list">' + items.map(function (x) {
      var v = Number(x[valueKey]) || 0;
      return '<li><span class="share-name">' + esc(nameFn(x)) + '</span><span class="share-val">' + esc(fmt(v)) + "</span>" +
        '<span class="share-bar" aria-hidden="true"><i style="width:' + Math.max(2, (v / max) * 100).toFixed(1) + '%"></i></span></li>';
    }).join("") + "</ul>";
  }

  function table(headers, rows, empty) {
    if (!rows.length) return '<p class="muted">' + esc(empty) + "</p>";
    return '<div class="table-wrap"><table class="data"><thead><tr>' +
      headers.map(function (h) { return '<th' + (h.num ? ' class="num"' : "") + ">" + esc(h.label) + "</th>"; }).join("") +
      "</tr></thead><tbody>" +
      rows.map(function (r) {
        return "<tr>" + r.map(function (c, i) { return "<td" + (headers[i].num ? ' class="num"' : "") + ">" + c + "</td>"; }).join("") + "</tr>";
      }).join("") +
      "</tbody></table></div>";
  }

  // Is the site recording? Shown above the numbers so a silent problem is obvious.
  function healthHTML(h) {
    var cfg = window.TNT_CONFIG || {};
    if (!cfg.stats) {
      return '<p class="health bad"><b>The site isn\'t recording visits or play time.</b> The database settings weren\'t there when this version of the site was built. In Vercel open Deployments, click the ⋯ next to the newest one and choose Redeploy.</p>';
    }
    if (!h) return "";
    var lp = h.last_play, lv = h.last_view;
    var parts = [];
    parts.push(lv ? "Last page view " + when(lv.created_at) + "." : "No page views recorded yet.");
    parts.push(lp ? "Last play " + when(lp.last_seen_at) + " (" + esc(gameNames[lp.game] || lp.game) + ")." : "No plays recorded yet.");
    parts.push(num(h.plays_24h) + " plays started in the last 24 hours" + (h.short_plays_24h ? ", " + num(h.short_plays_24h) + " of them under 10 seconds (left out of the totals)" : "") + ".");
    var stale = !lv || Date.now() - new Date(lv.created_at).getTime() > 3 * 24 * 3600 * 1000;
    return '<p class="health' + (stale ? " warn" : "") + '">' + parts.join(" ") + "</p>";
  }

  function render(d) {
    lastData = d;
    var t = d.totals || {};
    var daily = d.daily || [];
    updated.textContent = "Last " + d.days + " days. Updated " + when(d.generated_at) + ".";

    var html = healthHTML(d.health) +
      '<section class="kpis">' +
      kpi("Visitors", num(t.visitors), num(t.page_views) + " page views") +
      kpi("Players", num(t.players), num(t.plays) + " plays") +
      kpi("Time played", hours(t.seconds) + " h", "across all games") +
      kpi("Average play", duration(t.avg_seconds), "per play") +
      kpi("Returning players", num(t.returning), "played on more than one day") +
      kpi("Feedback", num(t.feedback), "messages in this range") +
      "</section>" +

      '<section class="admin-grid two">' +
      '<div class="panel"><h2>Players per day</h2><div class="viz" id="chart-players"></div></div>' +
      '<div class="panel"><h2>Time played per day</h2><div class="viz" id="chart-time"></div></div>' +
      "</section>" +
      '<details class="viz-table"><summary>Show daily numbers as a table</summary>' +
      table([{ label: "Day" }, { label: "Visitors", num: 1 }, { label: "Players", num: 1 }, { label: "Time played", num: 1 }],
        daily.slice().reverse().map(function (x) { return [esc(day(x.day)), num(x.visitors), num(x.players), duration(x.seconds)]; }), "No days yet.") +
      "</details>" +

      '<section class="panel"><h2>Games</h2>' +
      table([{ label: "Game" }, { label: "Plays", num: 1 }, { label: "Players", num: 1 }, { label: "Time played", num: 1 }, { label: "Average play", num: 1 }],
        (d.games || []).map(function (g) { return [esc(gameName(g.game)), num(g.plays), num(g.players), duration(g.seconds), duration(g.avg_seconds)]; }),
        "No one has played yet in this range.") +
      "</section>" +

      '<section class="admin-grid two">' +
      '<div class="panel"><h2>Top players</h2>' +
      table([{ label: "Player" }, { label: "Time played", num: 1 }, { label: "Plays", num: 1 }, { label: "Last played", num: 1 }],
        (d.top_players || []).map(function (p) {
          return [esc(p.name), duration(p.seconds), num(p.plays), esc(when(p.last_seen))];
        }), "No players yet.") +
      "</div>" +
      '<div class="panel"><h2>Recent plays</h2>' +
      table([{ label: "Player" }, { label: "Game" }, { label: "Time", num: 1 }, { label: "Started", num: 1 }],
        (d.recent_sessions || []).map(function (s) {
          return [esc(s.player) + '<span class="sub">' + esc(DEVICE[s.device] || "Unknown") + ", " + esc(country(s.country)) + "</span>", esc(gameName(s.game)), duration(s.seconds), esc(when(s.started_at))];
        }), "No plays yet.") +
      "</div></section>" +

      '<section class="admin-grid three">' +
      '<div class="panel"><h2>Devices</h2>' + shareRows(d.devices || [], function (x) { return DEVICE[x.name] || x.name; }, "visitors", num) + "</div>" +
      '<div class="panel"><h2>Countries</h2>' + shareRows(d.countries || [], function (x) { return country(x.name); }, "visitors", num) + "</div>" +
      '<div class="panel"><h2>Where visitors came from</h2>' + shareRows(d.referrers || [], function (x) { return x.name; }, "visitors", num) + "</div>" +
      "</section>" +

      '<section class="panel"><h2>Feedback</h2>' +
      ((d.recent_feedback || []).length
        ? '<ul class="feedback-list">' + d.recent_feedback.map(function (f) {
            var kind = { bug: "Bug", idea: "Idea", other: "Other" }[f.kind] || "Other";
            return "<li><p>" + esc(f.message) + '</p><span class="sub">' + esc(kind) + (f.game ? ", " + esc(gameName(f.game)) : "") +
              (f.email ? ', <a href="mailto:' + esc(f.email) + '">' + esc(f.email) + "</a>" : "") + ", " + esc(when(f.created_at)) +
              (f.emailed ? "" : ' <span class="tag warn">Email not sent</span>') + "</span></li>";
          }).join("") + "</ul>"
        : '<p class="muted">No feedback yet.</p>') +
      "</section>";

    body.innerHTML = html;
    drawCharts();
  }

  function drawCharts() {
    if (!lastData) return;
    var daily = lastData.daily || [];
    var p = document.getElementById("chart-players"), tm = document.getElementById("chart-time");
    if (p) columnChart(p, daily.map(function (x) { return { label: x.day, value: Number(x.players) || 0 }; }), {
      title: "Players per day", integer: true,
      tick: function (v) { return num(Math.round(v)); },
      format: function (v) { return num(v) + (v === 1 ? " player" : " players"); }
    });
    if (tm) columnChart(tm, daily.map(function (x) { return { label: x.day, value: Math.round((Number(x.seconds) || 0) / 60) }; }), {
      title: "Minutes played per day",
      // Up to an hour: 0 / 30m / 60m style. Above that: whole hours, e.g. 0 / 1h / 2h.
      niceMax: function (v) {
        if (v <= 60) return Math.max(10, niceMax(v));
        var h = Math.ceil(v / 60); if (h % 2) h += 1;
        return h * 60;
      },
      tick: function (v) { return v >= 60 && v % 60 === 0 ? v / 60 + "h" : Math.round(v) + "m"; },
      format: function (v) { return duration(v * 60) + " played"; }
    });
  }

  var resizeTimer;
  window.addEventListener("resize", function () { clearTimeout(resizeTimer); resizeTimer = setTimeout(drawCharts, 150); });

  // ---------------------------------------------------------------------------
  // Loading

  function message(title, text, action) {
    body.innerHTML = '<section class="panel admin-msg"><h2>' + esc(title) + "</h2><p>" + esc(text) + "</p>" + (action || "") + "</section>";
  }

  var PW_KEY = "tnt.adminPassword";
  function getPassword() { try { return sessionStorage.getItem(PW_KEY) || ""; } catch (e) { return ""; } }
  function setPassword(v) { try { if (v) sessionStorage.setItem(PW_KEY, v); else sessionStorage.removeItem(PW_KEY); } catch (e) { /* ignore */ } }
  var lockBtn = document.getElementById("admin-lock");

  function askPassword(error) {
    lastData = null;
    if (lockBtn) lockBtn.hidden = true;
    updated.textContent = "Who's playing TNTgames, and for how long.";
    body.innerHTML =
      '<section class="panel admin-msg"><h2>Enter the dashboard password</h2>' +
      "<p>It's the ADMIN_PASSWORD you set in Vercel.</p>" +
      '<form class="admin-login" novalidate>' +
      '<label class="visually-hidden" for="admin-pw">Dashboard password</label>' +
      '<input id="admin-pw" type="password" autocomplete="current-password" required>' +
      '<button class="btn" type="submit">Open dashboard</button>' +
      "</form>" +
      (error ? '<p class="tnt-fb-error" role="alert">' + esc(error) + "</p>" : "") +
      "</section>";
    var input = document.getElementById("admin-pw");
    input.focus();
    body.querySelector(".admin-login").addEventListener("submit", function (e) {
      e.preventDefault();
      if (!input.value) { input.focus(); return; }
      setPassword(input.value);
      load();
    });
  }

  function load() {
    var password = getPassword();
    if (!password) { askPassword(); return; }
    if (!lastData) body.innerHTML = '<p class="muted">Loading</p>';
    fetch("/api/admin-stats?days=" + days, { headers: { "X-Admin-Password": password } })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (data) { return { ok: r.ok, status: r.status, data: data }; }); })
      .then(function (res) {
        if (res.ok) { if (lockBtn) lockBtn.hidden = false; render(res.data); return; }
        if (res.status === 401) { setPassword(""); askPassword(res.data.error || "That password isn't right."); return; }
        message("Couldn't load the numbers", res.data.error || "Something went wrong. Try Refresh in a minute.");
      })
      .catch(function () { message("Couldn't reach the server", "Check your connection and press Refresh."); });
  }

  document.addEventListener("click", function (e) {
    if (e.target.closest("#admin-lock")) { setPassword(""); askPassword(); return; }
    var chip = e.target.closest("#admin-range [data-days]");
    if (chip) {
      days = Number(chip.getAttribute("data-days"));
      Array.prototype.forEach.call(document.querySelectorAll("#admin-range [data-days]"), function (b) { b.setAttribute("aria-pressed", String(b === chip)); });
      load();
    }
    if (e.target.closest("#admin-refresh")) load();
  });

  load();
})();
