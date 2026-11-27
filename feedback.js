/*
  TNTgames feedback form
  ----------------------
  TNTFeedback.open({ game })          opens the form in a window over the page
  TNTFeedback.mount(element, { game }) puts the form straight into a page (used by /feedback)
  Messages go to /api/feedback, which emails them to the site owner.
*/

(function () {
  var esc = (window.TNT && window.TNT.escapeHTML) || function (s) { return String(s); };
  var KINDS = [["bug", "Something's broken"], ["idea", "An idea"], ["other", "Something else"]];

  function gameTitle(slug) {
    var g = (window.TNT_GAMES || []).filter(function (x) { return x.slug === slug; })[0];
    return g ? g.title : "";
  }

  function formHTML(opts) {
    var acct = window.TNTAccount;
    var user = acct && acct.user && acct.user();
    var title = gameTitle(opts.game);
    return (
      '<form class="tnt-fb" novalidate>' +
      '<fieldset class="tnt-fb-kinds"><legend>What kind of feedback?</legend>' +
      KINDS.map(function (k) {
        return '<label class="tnt-fb-kind"><input type="radio" name="kind" value="' + k[0] + '"' + (k[0] === (opts.defaultKind || "bug") ? " checked" : "") + "><span>" + k[1] + "</span></label>";
      }).join("") +
      "</fieldset>" +
      '<label class="tnt-fb-label" for="tnt-fb-msg-' + opts.uid + '">' + (title ? "Tell us about " + esc(title) : "Your message") + "</label>" +
      '<textarea id="tnt-fb-msg-' + opts.uid + '" name="message" rows="5" maxlength="4000" required placeholder="What happened, or what would make the game better?"></textarea>' +
      '<label class="tnt-fb-label" for="tnt-fb-email-' + opts.uid + '">Email <span class="tnt-fb-opt">(optional, if you want a reply)</span></label>' +
      '<input id="tnt-fb-email-' + opts.uid + '" name="email" type="email" autocomplete="email" maxlength="200" value="' + esc((user && user.email) || "") + '" placeholder="you@example.com">' +
      '<div class="tnt-fb-trap" aria-hidden="true"><label>Website <input name="website" tabindex="-1" autocomplete="off"></label></div>' +
      '<p class="tnt-fb-error" role="alert" hidden></p>' +
      '<div class="tnt-fb-actions"><button class="btn" type="submit">Send feedback</button></div>' +
      "</form>" +
      '<div class="tnt-fb-done" hidden role="status">' +
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>' +
      "<h3>Feedback sent</h3><p>Thanks for helping make TNTgames better.</p>" +
      '<button class="btn btn-ghost" type="button" data-again>Send more</button>' +
      "</div>"
    );
  }

  var uid = 0;

  function wire(root, opts) {
    var form = root.querySelector(".tnt-fb");
    var done = root.querySelector(".tnt-fb-done");
    var errorEl = root.querySelector(".tnt-fb-error");
    var submit = form.querySelector('button[type="submit"]');

    function showError(msg) { errorEl.textContent = msg; errorEl.hidden = !msg; }
    form.addEventListener("input", function () { if (!errorEl.hidden) showError(""); });

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var data = new FormData(form);
      var message = String(data.get("message") || "").trim();
      var email = String(data.get("email") || "").trim();
      if (message.length < 3) { showError("Write a few words about what happened or what you'd like."); form.message.focus(); return; }
      if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { showError("That email address doesn't look right. Check it or leave it empty."); form.email.focus(); return; }
      showError("");
      submit.disabled = true;
      submit.textContent = "Sending";
      var acct = window.TNTAccount || {};
      fetch("/api/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: data.get("kind"),
          message: message,
          email: email,
          website: data.get("website"),
          game: opts.game || "",
          page: opts.page || location.pathname,
          anonId: acct.anonId || "",
          token: acct.token ? acct.token() : null
        })
      })
        .then(function (r) {
          return r.json().catch(function () { return {}; }).then(function (body) {
            if (!r.ok) throw new Error(body.error || "Your feedback couldn't be sent right now. Please try again in a minute.");
          });
        })
        .then(function () {
          form.hidden = true;
          done.hidden = false;
          form.reset();
          var again = done.querySelector("[data-again]");
          if (again) again.focus();
          if (opts.onSent) opts.onSent();
        })
        .catch(function (err) {
          showError(/Failed to fetch|NetworkError|Load failed/i.test(err.message) ? "Couldn't reach TNTgames. Check your connection and try again." : err.message);
        })
        .then(function () {
          submit.disabled = false;
          submit.textContent = "Send feedback";
        });
    });

    done.querySelector("[data-again]").addEventListener("click", function () {
      done.hidden = true;
      form.hidden = false;
      form.message.focus();
    });
  }

  function mount(el, opts) {
    opts = opts || {};
    opts.uid = ++uid;
    el.innerHTML = formHTML(opts);
    wire(el, opts);
  }

  var current = null;

  function close() {
    if (!current) return;
    var c = current;
    current = null;
    if (c.onKey) document.removeEventListener("keydown", c.onKey, true);
    c.el.remove();
    document.documentElement.classList.remove("tnt-modal-open");
    if (c.returnFocus && c.returnFocus.focus) c.returnFocus.focus();
    if (c.onClose) c.onClose();
  }

  function open(opts) {
    opts = opts || {};
    if (current) close();
    opts.uid = ++uid;
    var title = gameTitle(opts.game);
    var wrap = document.createElement("div");
    wrap.className = "tnt-modal";
    wrap.innerHTML =
      '<div class="tnt-modal-card tnt-fb-card" role="dialog" aria-modal="true" aria-labelledby="tnt-fb-title-' + opts.uid + '">' +
      '<button class="tnt-modal-x" type="button" aria-label="Close" data-close>' +
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true" focusable="false"><path d="M6 6l12 12M18 6L6 18"/></svg></button>' +
      '<h2 id="tnt-fb-title-' + opts.uid + '">Send feedback</h2>' +
      '<p class="tnt-fb-sub">' + (title ? "About " + esc(title) + ". " : "") + "Found a bug or have an idea? It goes straight to the person who makes these games.</p>" +
      formHTML(opts) +
      "</div>";
    wrap.addEventListener("click", function (e) {
      if (e.target === wrap || e.target.closest("[data-close]")) close();
    });
    var onKey = function (e) { if (e.key === "Escape") { e.stopPropagation(); close(); } };
    document.addEventListener("keydown", onKey, true);
    document.body.appendChild(wrap);
    document.documentElement.classList.add("tnt-modal-open");
    current = { el: wrap, onClose: opts.onClose, returnFocus: document.activeElement, onKey: onKey };
    wire(wrap, opts);
    var first = wrap.querySelector("textarea");
    if (first) first.focus();
  }

  // Any element with data-feedback opens the form (its value, if any, is the game).
  document.addEventListener("click", function (e) {
    var t = e.target.closest("[data-feedback]");
    if (!t) return;
    e.preventDefault();
    open({ game: t.getAttribute("data-feedback") || "" });
  });

  window.TNTFeedback = { open: open, close: close, mount: mount, isOpen: function () { return !!current; } };
})();
