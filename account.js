/*
  TNTgames accounts and stats (loaded on every page)
  --------------------------------------------------
  - Sign in with Google (or any provider listed in config.js) or an emailed sign-in link
  - The Sign in / account button in the header
  - Anonymous page-view and play-time stats for the owner dashboard

  Everything here stays switched off until the Supabase settings are added in Vercel
  (see README.md), so the site works the same as before until then.
*/

(function () {
  var C = window.TNT_CONFIG || {};
  var enabled = !!(C.supabaseUrl && C.supabaseKey && window.supabase && window.supabase.createClient);
  var esc = (window.TNT && window.TNT.escapeHTML) || function (s) { return String(s); };

  function getItem(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function setItem(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* storage blocked */ } }

  function uuid() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    var b = new Uint8Array(16);
    (window.crypto || window.msCrypto).getRandomValues(b);
    b[6] = (b[6] & 15) | 64; b[8] = (b[8] & 63) | 128;
    var h = Array.prototype.map.call(b, function (x) { return (x + 256).toString(16).slice(1); }).join("");
    return h.slice(0, 8) + "-" + h.slice(8, 12) + "-" + h.slice(12, 16) + "-" + h.slice(16, 20) + "-" + h.slice(20);
  }

  // A random id for this browser, so stats can count visitors without knowing who they are.
  var anonId = getItem("tnt.anon");
  if (!/^[0-9a-f-]{36}$/.test(anonId || "")) { anonId = uuid(); setItem("tnt.anon", anonId); }

  var sb = enabled
    ? window.supabase.createClient(C.supabaseUrl, C.supabaseKey, {
        auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, flowType: "implicit" }
      })
    : null;

  // ---------------------------------------------------------------------------
  // Signed-in state

  var state = { session: null, user: null, ready: !enabled };
  var listeners = [];
  var lastUserId;

  function setSession(session) {
    state.session = session || null;
    state.user = session ? session.user : null;
    state.ready = true;
    renderAccountButton();
    var id = state.user ? state.user.id : null;
    if (id === lastUserId) return;
    lastUserId = id;
    if (state.user) {
      track({ type: "identify", token: state.session.access_token });
      if (modal.el) closeModal("signed-in");
    }
    listeners.forEach(function (fn) { try { fn(state.user); } catch (e) { console.error(e); } });
  }

  function refresh() {
    if (!sb) return Promise.resolve(null);
    return sb.auth.getSession().then(function (r) { setSession(r.data.session); return r.data.session; });
  }

  if (sb) {
    refresh();
    sb.auth.onAuthStateChange(function (event, session) { setSession(session); });
    // Signing in finishes in another tab or window (the Google window, or the emailed link).
    window.addEventListener("storage", function (e) { if (!e.key || e.key.indexOf("sb-") === 0) refresh(); });
    window.addEventListener("message", function (e) {
      if (e.origin === location.origin && e.data && e.data.type === "tnt:signed-in") refresh();
    });
    window.addEventListener("focus", function () { if (!state.user) refresh(); });
  }

  // ---------------------------------------------------------------------------
  // Stats

  function track(events, useBeacon) {
    if (!enabled) return;
    var body = JSON.stringify({ anonId: anonId, events: [].concat(events) });
    try {
      if (useBeacon && navigator.sendBeacon) {
        navigator.sendBeacon("/api/track", new Blob([body], { type: "text/plain" }));
        return;
      }
      fetch("/api/track", { method: "POST", headers: { "Content-Type": "application/json" }, body: body, keepalive: true }).catch(function () {});
    } catch (e) { /* stats are best-effort */ }
  }

  var externalReferrer = "";
  try {
    if (document.referrer && new URL(document.referrer).origin !== location.origin) externalReferrer = document.referrer;
  } catch (e) { /* ignore */ }

  if (enabled && !/^\/(admin|auth-callback)/.test(location.pathname)) {
    track({ type: "pageview", path: location.pathname, referrer: externalReferrer });
  }

  // ---------------------------------------------------------------------------
  // Sign-in window

  var PROVIDERS = {
    google: { label: "Continue with Google", icon: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill="#4285F4" d="M22.6 12.2c0-.8-.1-1.5-.2-2.2H12v4.3h6a5.1 5.1 0 0 1-2.2 3.3v2.8h3.6c2.1-1.9 3.2-4.8 3.2-8.2z"/><path fill="#34A853" d="M12 23c3 0 5.5-1 7.4-2.7l-3.6-2.8c-1 .7-2.3 1.1-3.8 1.1-2.9 0-5.4-2-6.3-4.6H2v2.9A11 11 0 0 0 12 23z"/><path fill="#FBBC05" d="M5.7 14c-.2-.7-.4-1.4-.4-2s.1-1.4.4-2V7.1H2A11 11 0 0 0 1 12c0 1.8.4 3.4 1.2 4.9L5.7 14z"/><path fill="#EA4335" d="M12 5.4c1.6 0 3.1.6 4.2 1.7l3.2-3.2A11 11 0 0 0 2 7.1L5.7 10C6.6 7.4 9.1 5.4 12 5.4z"/></svg>' },
    discord: { label: "Continue with Discord", icon: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill="#5865F2" d="M20.3 4.4A19.8 19.8 0 0 0 15.4 3l-.6 1.3a18.4 18.4 0 0 0-5.5 0L8.6 3a19.7 19.7 0 0 0-4.9 1.5C.6 9.1-.3 13.6.1 18.1a19.9 19.9 0 0 0 6 3l1.3-2.1c-.7-.3-1.4-.6-2-1l.5-.4a14.2 14.2 0 0 0 12.2 0l.5.4c-.6.4-1.3.7-2 1l1.3 2.1a19.8 19.8 0 0 0 6-3c.5-5.2-.9-9.7-3.6-13.7zM8 15.3c-1.2 0-2.2-1.1-2.2-2.4S6.8 10.5 8 10.5s2.2 1.1 2.2 2.4-1 2.4-2.2 2.4zm8 0c-1.2 0-2.2-1.1-2.2-2.4s1-2.4 2.2-2.4 2.2 1.1 2.2 2.4-1 2.4-2.2 2.4z"/></svg>' },
    apple: { label: "Continue with Apple", icon: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill="currentColor" d="M16.4 12.6c0-2.4 2-3.6 2.1-3.7a4.6 4.6 0 0 0-3.6-2c-1.5-.2-3 .9-3.8.9s-2-.9-3.3-.8a4.9 4.9 0 0 0-4.1 2.5c-1.8 3-.5 7.5 1.2 10 .8 1.2 1.8 2.6 3.1 2.5 1.2 0 1.7-.8 3.2-.8s1.9.8 3.2.8c1.3 0 2.2-1.2 3-2.4a10.4 10.4 0 0 0 1.4-2.8 4.3 4.3 0 0 1-2.4-4.2zM14 5.4A4.3 4.3 0 0 0 15 2.2a4.4 4.4 0 0 0-2.9 1.5 4.1 4.1 0 0 0-1 3.1A3.6 3.6 0 0 0 14 5.4z"/></svg>' },
    github: { label: "Continue with GitHub", icon: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill="currentColor" d="M12 1a11 11 0 0 0-3.5 21.4c.6.1.8-.2.8-.5v-2c-3 .7-3.7-1.3-3.7-1.3-.5-1.2-1.2-1.6-1.2-1.6-1-.7.1-.7.1-.7 1.1.1 1.7 1.1 1.7 1.1 1 1.7 2.6 1.2 3.2.9.1-.7.4-1.2.7-1.5-2.4-.3-5-1.2-5-5.4 0-1.2.4-2.2 1.1-2.9-.1-.3-.5-1.4.1-2.9 0 0 .9-.3 3 1.1a10.3 10.3 0 0 1 5.5 0c2.1-1.4 3-1.1 3-1.1.6 1.5.2 2.6.1 2.9.7.8 1.1 1.7 1.1 2.9 0 4.2-2.6 5.1-5 5.4.4.3.7 1 .7 2v3c0 .3.2.6.8.5A11 11 0 0 0 12 1z"/></svg>' }
  };

  var modal = { el: null, opts: null };

  function providerList() {
    var list = Array.isArray(C.providers) && C.providers.length ? C.providers : ["google"];
    return list.filter(function (p) { return PROVIDERS[p]; });
  }

  function closeModal(reason) {
    if (!modal.el) return;
    var opts = modal.opts || {};
    if (opts.keydown) document.removeEventListener("keydown", opts.keydown, true);
    modal.el.remove();
    modal.el = null;
    modal.opts = null;
    document.documentElement.classList.remove("tnt-modal-open");
    if (opts.returnFocus && opts.returnFocus.focus) opts.returnFocus.focus();
    if (opts.onClose) opts.onClose(reason || "closed");
  }

  /*
    openSignIn({ title, text, required, onClose })
      required: true hides "Not now" and the close button; the window stays until the player signs in.
      onClose(reason): reason is "signed-in" or "dismissed".
  */
  function openSignIn(opts) {
    opts = opts || {};
    if (!enabled) return false;
    if (state.user) { if (opts.onClose) opts.onClose("signed-in"); return true; }
    if (modal.el) closeModal("replaced");
    opts.returnFocus = document.activeElement;

    var title = opts.title || "Sign in to TNTgames";
    var text = opts.text || "Make a free account so your saves and seasons follow you to any device.";
    var wrap = document.createElement("div");
    wrap.className = "tnt-modal";
    wrap.innerHTML =
      '<div class="tnt-modal-card" role="dialog" aria-modal="true" aria-labelledby="tnt-auth-title" aria-describedby="tnt-auth-text">' +
      (opts.required ? "" : '<button class="tnt-modal-x" type="button" aria-label="Close" data-close>' +
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true" focusable="false"><path d="M6 6l12 12M18 6L6 18"/></svg></button>') +
      '<div class="tnt-auth-main">' +
      '<h2 id="tnt-auth-title">' + esc(title) + "</h2>" +
      '<p id="tnt-auth-text">' + esc(text) + "</p>" +
      '<div class="tnt-providers">' +
      providerList().map(function (p) {
        return '<button class="tnt-provider" type="button" data-provider="' + p + '">' + PROVIDERS[p].icon + "<span>" + PROVIDERS[p].label + "</span></button>";
      }).join("") +
      "</div>" +
      '<div class="tnt-or"><span>or use your email</span></div>' +
      '<form class="tnt-email-form" novalidate>' +
      '<label class="visually-hidden" for="tnt-email">Email address</label>' +
      '<input id="tnt-email" type="email" autocomplete="email" inputmode="email" placeholder="you@example.com" required>' +
      '<button class="btn" type="submit">Email me a sign-in link</button>' +
      "</form>" +
      '<p class="tnt-auth-error" role="alert" hidden></p>' +
      '<p class="tnt-fine">You need to be 13 or older to make an account. See our <a href="/privacy" target="_blank" rel="noopener">privacy page</a>.</p>' +
      (opts.required ? "" : '<button class="tnt-not-now" type="button" data-close>Not now</button>') +
      "</div>" +
      '<div class="tnt-auth-sent" hidden>' +
      '<h2>Check your email</h2>' +
      '<p>We sent a sign-in link to <b class="tnt-sent-to"></b>. Open it on this device and you\'ll be signed in here automatically.</p>' +
      '<button class="tnt-not-now" type="button" data-back>Use a different email</button>' +
      "</div>" +
      "</div>";

    var errorEl = wrap.querySelector(".tnt-auth-error");
    function showError(msg) { errorEl.textContent = msg; errorEl.hidden = !msg; }

    wrap.addEventListener("click", function (e) {
      if (e.target.closest("[data-close]") || (e.target === wrap && !opts.required)) { closeModal("dismissed"); return; }
      if (e.target.closest("[data-back]")) {
        wrap.querySelector(".tnt-auth-sent").hidden = true;
        wrap.querySelector(".tnt-auth-main").hidden = false;
        wrap.querySelector("#tnt-email").focus();
        return;
      }
      var p = e.target.closest("[data-provider]");
      if (p) { showError(""); signInWith(p.getAttribute("data-provider")).catch(function (err) { showError(friendlyError(err)); }); }
    });

    wrap.querySelector(".tnt-email-form").addEventListener("submit", function (e) {
      e.preventDefault();
      var input = wrap.querySelector("#tnt-email");
      var email = input.value.trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { showError("Enter your email address, like name@example.com."); input.focus(); return; }
      var btn = e.target.querySelector("button");
      btn.disabled = true; btn.textContent = "Sending link";
      showError("");
      sb.auth.signInWithOtp({
        email: email,
        options: { emailRedirectTo: location.origin + "/auth-callback?next=" + encodeURIComponent(location.pathname + location.search) }
      }).then(function (r) {
        btn.disabled = false; btn.textContent = "Email me a sign-in link";
        if (r.error) { showError(friendlyError(r.error)); return; }
        wrap.querySelector(".tnt-sent-to").textContent = email;
        wrap.querySelector(".tnt-auth-main").hidden = true;
        wrap.querySelector(".tnt-auth-sent").hidden = false;
        wrap.querySelector(".tnt-auth-sent [data-back]").focus();
      });
    });

    // Listens on the whole page so Escape works even when nothing inside the window has focus.
    opts.keydown = function (e) {
      if (e.key === "Escape" && !opts.required) { e.stopPropagation(); closeModal("dismissed"); return; }
      if (e.key === "Tab" && !wrap.contains(document.activeElement)) {
        e.preventDefault();
        var firstEl = wrap.querySelector(".tnt-provider, #tnt-email, [data-back]");
        if (firstEl) firstEl.focus();
        return;
      }
      if (e.key === "Tab") {
        var f = Array.prototype.filter.call(wrap.querySelectorAll("button, input, a[href]"), function (n) { return n.offsetParent !== null && !n.disabled; });
        if (!f.length) return;
        if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
        else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
      }
    };
    document.addEventListener("keydown", opts.keydown, true);

    document.body.appendChild(wrap);
    document.documentElement.classList.add("tnt-modal-open");
    modal.el = wrap;
    modal.opts = opts;
    var first = wrap.querySelector(".tnt-provider") || wrap.querySelector("#tnt-email");
    if (first) first.focus();
    return true;
  }

  function friendlyError(err) {
    var m = String((err && err.message) || err || "");
    if (/rate limit|too many/i.test(m)) return "Too many tries. Wait a minute and try again.";
    if (/provider is not enabled|unsupported provider/i.test(m)) return "That sign-in option isn't switched on yet. Use your email instead.";
    if (/network|fetch/i.test(m)) return "Couldn't reach the sign-in service. Check your connection and try again.";
    return m || "Something went wrong. Try again.";
  }

  // Opens Google (etc.) in a small window so the game on this page keeps running.
  function signInWith(provider) {
    var popup = window.open("", "tnt-signin", "width=480,height=680");
    var redirectTo = location.origin + "/auth-callback?popup=1";
    return sb.auth.signInWithOAuth({ provider: provider, options: { redirectTo: redirectTo, skipBrowserRedirect: true } })
      .then(function (r) {
        if (r.error) throw r.error;
        if (popup && !popup.closed) { popup.location.href = r.data.url; popup.focus(); return; }
        // Pop-ups blocked: sign in on this page instead, then come back.
        return sb.auth.signInWithOAuth({
          provider: provider,
          options: { redirectTo: location.origin + "/auth-callback?next=" + encodeURIComponent(location.pathname + location.search) }
        });
      })
      .catch(function (err) { if (popup && !popup.closed) popup.close(); throw err; });
  }

  function signOut() {
    if (!sb) return Promise.resolve();
    return sb.auth.signOut().then(function () { setSession(null); });
  }

  // ---------------------------------------------------------------------------
  // Header button

  function initials(user) {
    var meta = user.user_metadata || {};
    var name = meta.full_name || meta.name || user.email || "?";
    return name.trim().charAt(0).toUpperCase();
  }

  function renderAccountButton() {
    var slot = document.getElementById("account");
    if (!slot) return;
    if (!enabled) { slot.hidden = true; return; }
    slot.hidden = false;
    if (!state.ready) { slot.innerHTML = ""; return; }
    if (!state.user) {
      slot.innerHTML = '<button class="header-link account-btn" type="button" data-signin>Sign in</button>';
      return;
    }
    var u = state.user, meta = u.user_metadata || {};
    var pic = meta.avatar_url || meta.picture;
    slot.innerHTML =
      '<button class="avatar-btn" type="button" aria-haspopup="true" aria-expanded="false" aria-label="Your account">' +
      (pic ? '<img src="' + esc(pic) + '" alt="" referrerpolicy="no-referrer">' : "<span>" + esc(initials(u)) + "</span>") +
      "</button>" +
      '<div class="account-menu" hidden>' +
      '<p class="account-email">' + esc(u.email || "Signed in") + "</p>" +
      '<p class="account-note">Your game saves are backed up to this account.</p>' +
      '<button type="button" data-signout>Sign out</button>' +
      "</div>";
  }

  document.addEventListener("click", function (e) {
    var slot = document.getElementById("account");
    if (!slot) return;
    if (e.target.closest("#account [data-signin]")) { openSignIn({ returnFocus: e.target }); return; }
    if (e.target.closest("#account [data-signout]")) { signOut(); return; }
    var avatar = e.target.closest("#account .avatar-btn");
    var menu = slot.querySelector(".account-menu");
    if (!menu) return;
    if (avatar) {
      var open = menu.hidden;
      menu.hidden = !open;
      avatar.setAttribute("aria-expanded", String(open));
    } else if (!e.target.closest("#account .account-menu")) {
      menu.hidden = true;
      var b = slot.querySelector(".avatar-btn"); if (b) b.setAttribute("aria-expanded", "false");
    }
  });

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", renderAccountButton);
  else renderAccountButton();

  window.TNTAccount = {
    enabled: enabled,
    anonId: anonId,
    client: sb,
    user: function () { return state.user; },
    ready: function () { return state.ready; },
    token: function () { return state.session ? state.session.access_token : null; },
    onChange: function (fn) { listeners.push(fn); },
    openSignIn: openSignIn,
    closeSignIn: closeModal,
    isSignInOpen: function () { return !!modal.el; },
    signOut: signOut,
    refresh: refresh,
    track: track,
    referrer: externalReferrer,
    uuid: uuid
  };
})();
