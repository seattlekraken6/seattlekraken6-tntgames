/* Golazo FC — menus: hub, kick-off, team management, settings, pause, summaries */
(function (GF) {
  const { D, E, A, IN, M } = GF;
  const UI = {};
  const root = () => document.getElementById('ui');
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  UI.esc = esc;

  UI.settings = Object.assign({ difficulty: 2, halfLen: 4, camera: 'broadcast', volume: 0.8, knockout: false, replays: true, autoSwitch: true }, GF.TNT.load('settings', {}));
  UI.saveSettings = () => GF.TNT.save('settings', UI.settings);
  UI.sel = Object.assign({ home: 'rma', away: 'bar', homeKit: 'home', awayKit: 'home', human: 'home', homeLeague: 'esp', awayLeague: 'esp' }, GF.TNT.load('kickoff', {}));
  ['home', 'away'].forEach((k) => { if (!D.getTeam(UI.sel[k])) { UI.sel[k] = k === 'home' ? 'rma' : 'bar'; UI.sel[k + 'League'] = 'esp'; } });
  UI.lineups = {};

  UI.show = function (html, cls = '') {
    const r = root();
    r.innerHTML = `<div class="screen ${cls}">${html}</div>`;
    r.querySelectorAll('button, .tile, .card, .chip').forEach((b) => b.addEventListener('click', () => A.click()));
    return r.firstElementChild;
  };
  UI.clear = () => { root().innerHTML = ''; };
  UI.visible = () => !!root().firstElementChild;

  // ---------- lineups ----------
  UI.defaultLineup = function (team, formation) {
    formation = formation || team.formation;
    const { xi, bench } = D.autoLineup(team, formation);
    const field = xi.filter((p) => p.pos !== 'GK');
    const best = (f) => field.slice().sort((a, b) => f(b) - f(a))[0];
    return {
      formation, xi, bench, tactics: { style: 1, width: 0.5, depth: 0.5 },
      takers: { captain: best((p) => p.ovr).name, pen: best((p) => p.attrs.sho).name, fk: best((p) => p.attrs.sho + p.attrs.pas).name, corner: best((p) => p.attrs.pas + (p.pos === 'CB' ? -30 : 0)).name },
    };
  };
  UI.getLineup = function (teamId) {
    if (!UI.lineups[teamId]) UI.lineups[teamId] = UI.defaultLineup(D.getTeam(teamId));
    return UI.lineups[teamId];
  };
  function reassign(lu, formation) {
    // keep the same 11 players, place them in the best slots of the new formation
    const slots = D.formations[formation];
    const pool = new Set(lu.xi);
    const xi = new Array(slots.length).fill(null);
    const order = slots.map((s, i) => i).sort((a, b) => (slots[a].r === 'GK' ? -1 : slots[b].r === 'GK' ? 1 : 0));
    order.forEach((si) => {
      let best = null, bv = -1;
      pool.forEach((p) => { const v = p.ovr * D.fit(p.pos, slots[si].r); if (v > bv) { bv = v; best = p; } });
      xi[si] = best; pool.delete(best);
    });
    lu.xi = xi; lu.formation = formation;
  }

  // ---------- color helpers ----------
  function colorDist(a, b) {
    const p = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
    const x = p(a), y = p(b);
    return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]);
  }
  UI.resolveKits = function (home, away, hk, ak) {
    let a = ak;
    if (colorDist(home[hk].shirt, away[a].shirt) < 120) a = a === 'home' ? 'away' : 'home';
    if (colorDist(home[hk].shirt, away[a].shirt) < 120) a = 'away';
    return a;
  };
  const stars = (ovr) => { const s = M.clamp((ovr - 70) / 4, 1, 5); return '★'.repeat(Math.floor(s)) + (s % 1 >= 0.5 ? '½' : ''); };

  // ---------- HUB ----------
  UI.hub = function () {
    GF.Game.menuMode();
    const ball = `<svg class="deco" viewBox="0 0 100 100"><circle cx="50" cy="50" r="46" fill="none" stroke="#fff" stroke-width="4"/><path d="M50 22 L74 40 L65 68 L35 68 L26 40 Z" fill="#fff"/></svg>`;
    const s = UI.show(`
      <div class="topbar"><div class="brand">GOLAZO<em>FC</em></div><div class="spacer"></div>
        <button class="btn small ghost" id="hFb">Feedback</button><button class="btn small ghost" id="hCtrl">Controls</button><button class="btn small ghost" id="hSet">Settings</button></div>
      <div class="hub">
        <button class="tile big" id="tKick"><div class="art art-kick"></div>${ball}<span class="badge">Quick match</span><h3>Kick-Off</h3><p>Pick any two teams and play.</p></button>
        <button class="tile wide" id="tDream"><div class="art art-ut"></div><span class="badge">Packs • chemistry</span><h3>Dream Squad</h3><p>Open packs, build your squad and play Squad Clashes.</p></button>
        <button class="tile wide" id="tCareer"><div class="art art-career"></div><span class="badge">Manager</span><h3>Career Mode</h3><p>Take charge of a club for a full league season.</p></button>
        <button class="tile wide" id="tWC"><div class="art art-wc"></div><span class="badge">48 nations</span><h3>Global Cup 2026</h3><p>12 groups, a Round of 32 and the road to the final.</p></button>
        <button class="tile" id="tTour"><div class="art art-tour"></div><h3>Tournament</h3><p>Club or nations cup.</p></button>
        <button class="tile" id="tSkill"><div class="art art-skill"></div><h3>Skill Games</h3><p>Free kicks & practice arena.</p></button>
      </div>
      <div class="row" style="margin-top:12px;color:var(--muted);font-size:13px;justify-content:space-between">
        <span>96 clubs from five leagues • 48 nations • sound-alike names</span><span>Esc pauses • C changes camera</span></div>`);
    s.querySelector('#tKick').onclick = () => { GF.TNT.event('mode_selected', { mode: 'kickoff' }); UI.kickoff(); };
    s.querySelector('#tTour').onclick = () => { GF.TNT.event('mode_selected', { mode: 'tournament' }); GF.Tour.menu(); };
    s.querySelector('#tWC').onclick = () => { GF.TNT.event('mode_selected', { mode: 'worldcup' }); GF.WC.menu(); };
    s.querySelector('#tDream').onclick = () => { GF.TNT.event('mode_selected', { mode: 'dream_squad' }); GF.DS.menu(); };
    s.querySelector('#tCareer').onclick = () => { GF.TNT.event('mode_selected', { mode: 'career' }); GF.Career.menu(); };
    s.querySelector('#tSkill').onclick = () => { GF.TNT.event('mode_selected', { mode: 'skill_games' }); UI.skill(); };
    s.querySelector('#hSet').onclick = () => UI.settingsScreen(UI.hub);
    s.querySelector('#hFb').onclick = () => { if (window.TNTBridge) window.TNTBridge.feedback(); };
    s.querySelector('#hCtrl').onclick = () => UI.controlsScreen(UI.hub);
    setTimeout(() => s.querySelector('#tKick').focus({ preventScroll: true }), 0);
  };

  // ---------- team picker widget ----------
  UI.teamPicker = function (container, state, key, onChange, opts = {}) {
    const leagueKey = key + 'League', kitKey = key + 'Kit';
    function render() {
      const team = D.getTeam(state[key]);
      const lg = state[leagueKey] || team.league;
      const teams = D.teams.filter((t) => t.league === lg && (!opts.filter || opts.filter(t)));
      const r = D.teamRatings(team);
      container.innerHTML = `
        <div class="league-tabs">${D.leagues.filter((l) => !opts.filter || D.teams.some((t) => t.league === l.id && opts.filter(t))).map((l) => `<button data-lg="${l.id}" class="${l.id === lg ? 'on' : ''}">${l.name.replace(' League', '')}</button>`).join('')}</div>
        <div class="team-grid">${teams.map((t) => `<button data-t="${t.id}" class="${t.id === team.id ? 'on' : ''}" title="${esc(t.name)}">${D.crestSVG(t, 48)}</button>`).join('')}</div>
        <div class="team-card"><div class="crest">${D.crestSVG(team, 84)}</div>
          <div style="flex:1;min-width:0"><div class="team-name">${esc(team.name)}</div><div class="team-league">${esc(D.leagues.find((l) => l.id === team.league).name)} • <span class="stars">${stars(r.ovr)}</span></div></div>
          <div class="arrows"><button class="btn" data-step="-1" aria-label="Previous team">‹</button><button class="btn" data-step="1" aria-label="Next team">›</button></div></div>
        <div class="ratings"><div class="rating"><b>${r.ovr}</b><span>OVR</span></div><div class="rating"><b>${r.att}</b><span>ATT</span></div><div class="rating"><b>${r.mid}</b><span>MID</span></div><div class="rating"><b>${r.def}</b><span>DEF</span></div></div>
        ${opts.noKit ? '' : `<div class="kits">${['home', 'away'].map((k) => `<div class="kit-opt ${state[kitKey] === k ? 'on' : ''}" data-kit="${k}">${D.kitSVG(team[k], 34)}${k}</div>`).join('')}</div>`}`;
      container.querySelectorAll('[data-lg]').forEach((b) => (b.onclick = () => { state[leagueKey] = b.dataset.lg; const first = D.teams.find((t) => t.league === b.dataset.lg && (!opts.filter || opts.filter(t))); if (first) state[key] = first.id; onChange(); render(); }));
      container.querySelectorAll('[data-t]').forEach((b) => (b.onclick = () => { state[key] = b.dataset.t; onChange(); render(); }));
      container.querySelectorAll('[data-step]').forEach((b) => (b.onclick = () => {
        const list = D.teams.filter((t) => !opts.filter || opts.filter(t));
        const i = list.findIndex((t) => t.id === state[key]);
        const n = list[(i + +b.dataset.step + list.length) % list.length];
        state[key] = n.id; state[leagueKey] = n.league; onChange(); render();
      }));
      container.querySelectorAll('[data-kit]').forEach((b) => (b.onclick = () => { state[kitKey] = b.dataset.kit; onChange(); render(); }));
    }
    render();
    return { render };
  };

  // ---------- KICK-OFF ----------
  UI.kickoff = function () {
    const sel = UI.sel, st = UI.settings;
    const s = UI.show(`
      <div class="topbar"><button class="btn small" id="bBack">‹ Back</button><div><h2 class="title">Kick-Off</h2><p class="subtitle">Choose teams, kits and who you control</p></div></div>
      <div class="ko-wrap">
        <div class="side"><div class="side-head"><h4>Home</h4><span class="ctrl-pill" id="pillH"></span></div><div id="pickH"></div><button class="btn small" id="tmH">Team management</button></div>
        <div class="vs"><div class="vs-big">VS</div>
          <div class="who"><button class="btn small" data-h="home">Play as Home</button><button class="btn small" data-h="away">Play as Away</button><button class="btn small" data-h="none">Watch CPU vs CPU</button></div></div>
        <div class="side"><div class="side-head"><h4>Away</h4><span class="ctrl-pill" id="pillA"></span></div><div id="pickA"></div><button class="btn small" id="tmA">Team management</button></div>
      </div>
      <div class="settings-row">
        ${UI.settingFields(st)}
        <div class="spacer"></div>
        <button class="btn primary" id="bPlay" style="font-size:24px;padding:12px 34px">Play ›</button>
      </div>`);
    const save = () => GF.TNT.save('kickoff', sel);
    const upd = () => {
      s.querySelector('#pillH').textContent = sel.human === 'home' ? 'YOU' : 'CPU';
      s.querySelector('#pillA').textContent = sel.human === 'away' ? 'YOU' : 'CPU';
      s.querySelector('#pillH').classList.toggle('you', sel.human === 'home');
      s.querySelector('#pillA').classList.toggle('you', sel.human === 'away');
      s.querySelectorAll('[data-h]').forEach((b) => b.classList.toggle('primary', b.dataset.h === sel.human));
      save();
    };
    UI.teamPicker(s.querySelector('#pickH'), sel, 'home', upd);
    UI.teamPicker(s.querySelector('#pickA'), sel, 'away', upd);
    s.querySelectorAll('[data-h]').forEach((b) => (b.onclick = () => { sel.human = b.dataset.h; upd(); }));
    UI.bindSettingFields(s, st);
    upd();
    s.querySelector('#bBack').onclick = UI.hub;
    s.querySelector('#tmH').onclick = () => UI.tactics(sel.home, UI.kickoff);
    s.querySelector('#tmA').onclick = () => UI.tactics(sel.away, UI.kickoff);
    s.querySelector('#bPlay').onclick = () => {
      const home = D.getTeam(sel.home), away = D.getTeam(sel.away);
      const ak = UI.resolveKits(home, away, sel.homeKit, sel.awayKit);
      GF.Game.startMatch({
        home: { team: home, kit: sel.homeKit, lineup: UI.getLineup(home.id), human: sel.human === 'home' },
        away: { team: away, kit: ak, lineup: home.id === away.id ? UI.defaultLineup(away) : UI.getLineup(away.id), human: sel.human === 'away' },
        knockout: st.knockout, context: 'kickoff',
      });
    };
  };
  UI.settingFields = function (st, opts = {}) {
    return `
      <div class="field"><label>Difficulty</label><select id="sDiff">${E.DIFF.map((d, i) => `<option value="${i}" ${i == st.difficulty ? 'selected' : ''}>${d.name}</option>`).join('')}</select></div>
      <div class="field"><label>Half length</label><select id="sLen">${[2, 3, 4, 5, 6, 8, 10].map((n) => `<option value="${n}" ${n == st.halfLen ? 'selected' : ''}>${n} min (${n * 2} min match)</option>`).join('')}</select></div>
      <div class="field"><label>Camera</label><select id="sCam"><option value="broadcast">Broadcast</option><option value="tele">Tele-broadcast</option><option value="pro">Pro (behind player)</option></select></div>
      ${opts.noKO ? '' : `<label class="toggle"><input type="checkbox" id="sKO" ${st.knockout ? 'checked' : ''}> Extra time & penalties if drawn</label>`}`;
  };
  UI.bindSettingFields = function (s, st) {
    const g = (id) => s.querySelector(id);
    if (g('#sCam')) g('#sCam').value = st.camera;
    const save = () => {
      if (g('#sDiff')) st.difficulty = +g('#sDiff').value;
      if (g('#sLen')) st.halfLen = +g('#sLen').value;
      if (g('#sCam')) st.camera = g('#sCam').value;
      if (g('#sKO')) st.knockout = g('#sKO').checked;
      UI.saveSettings();
    };
    ['#sDiff', '#sLen', '#sCam', '#sKO'].forEach((id) => g(id) && g(id).addEventListener('change', save));
  };

  // ---------- TEAM MANAGEMENT ----------
  UI.tactics = function (teamId, back, lineupOverride) {
    const team = D.getTeam(teamId);
    const lu = lineupOverride || UI.getLineup(teamId);
    let sel = null; // {type:'xi'|'bench', i}
    const s = UI.show(`
      <div class="topbar"><button class="btn small" id="bBack">‹ Done</button><div><h2 class="title">Team Management</h2><p class="subtitle">${esc(team.name)} — tap a player, then another to swap</p></div><div class="spacer"></div><button class="btn small" id="bReset">Reset</button></div>
      <div class="tac-wrap">
        <div style="display:flex;flex-direction:column;gap:10px;min-height:0">
          <div class="row">
            <div class="field"><label>Formation</label><select id="fForm">${D.formationNames.map((f) => `<option ${f === lu.formation ? 'selected' : ''}>${f}</option>`).join('')}</select></div>
            <div class="field"><label>Defensive style</label><select id="fStyle"><option value="0">Drop back</option><option value="1">Balanced</option><option value="2">Press high</option></select></div>
            <div class="field" style="min-width:110px"><label>Width</label><input type="range" id="fWidth" min="0" max="1" step="0.1"></div>
            <div class="field" style="min-width:110px"><label>Depth</label><input type="range" id="fDepth" min="0" max="1" step="0.1"></div>
          </div>
          <div class="pitch-mini" id="pitch"><div class="pm-box top"></div><div class="pm-box bot"></div></div>
        </div>
        <div style="display:flex;flex-direction:column;gap:10px;min-height:0">
          <div class="row" id="takers"></div>
          <div class="list" id="benchList" style="flex:1"></div>
        </div>
      </div>`);
    s.querySelector('#fStyle').value = lu.tactics.style;
    s.querySelector('#fWidth').value = lu.tactics.width;
    s.querySelector('#fDepth').value = lu.tactics.depth;
    s.querySelector('#fStyle').onchange = (e) => (lu.tactics.style = +e.target.value);
    s.querySelector('#fWidth').oninput = (e) => (lu.tactics.width = +e.target.value);
    s.querySelector('#fDepth').oninput = (e) => (lu.tactics.depth = +e.target.value);
    s.querySelector('#fForm').onchange = (e) => { const d = D.autoLineup(team, e.target.value); lu.formation = e.target.value; lu.xi = d.xi; lu.bench = d.bench; sel = null; render(); };
    s.querySelector('#bBack').onclick = back;
    s.querySelector('#bReset').onclick = () => { const d = UI.defaultLineup(team, lu.formation); Object.assign(lu, d); sel = null; render(); };
    const kit = team.home;
    function swap(a, b) {
      const get = (x) => (x.type === 'xi' ? lu.xi[x.i] : lu.bench[x.i]);
      const set = (x, v) => { if (x.type === 'xi') lu.xi[x.i] = v; else lu.bench[x.i] = v; };
      const va = get(a), vb = get(b); set(a, vb); set(b, va);
    }
    function click(x) {
      if (!sel) { sel = x; render(); return; }
      if (sel.type === x.type && sel.i === x.i) { sel = null; render(); return; }
      swap(sel, x); sel = null; render();
    }
    function render() {
      const slots = D.formations[lu.formation];
      const pitch = s.querySelector('#pitch');
      pitch.querySelectorAll('.dot').forEach((d) => d.remove());
      slots.forEach((sl, i) => {
        const p = lu.xi[i];
        const d = document.createElement('div');
        d.className = 'dot' + (sel && sel.type === 'xi' && sel.i === i ? ' sel' : '');
        const isGK = sl.r === 'GK';
        const k = isGK ? team.gk : kit;
        const fit = D.fit(p.pos, sl.r);
        d.style.left = ((sl.v + 1) / 2) * 84 + 8 + '%';
        d.style.top = (1 - (sl.u + 1) / 2) * 84 + 4 + '%';
        d.innerHTML = `<span class="pos">${sl.r}</span><div class="ring" style="background:${k.shirt};color:${colorDist(k.shirt, '#ffffff') < 200 ? '#111' : '#fff'}">${p.ovr}</div><small style="${fit < 0.85 ? 'color:#ff8a3d' : ''}">${esc(p.short)}</small>`;
        d.onclick = () => click({ type: 'xi', i });
        pitch.appendChild(d);
      });
      const bl = s.querySelector('#benchList');
      bl.innerHTML = `<h5>Substitutes</h5>` + lu.bench.map((p, i) => `<div class="prow ${sel && sel.type === 'bench' && sel.i === i ? 'sel' : ''}" data-b="${i}"><span class="ps">${p.pos}</span><span style="color:var(--muted)">#${p.num}</span><span class="nm">${esc(p.name)}</span><span class="ovr">${p.ovr}</span></div>`).join('');
      bl.querySelectorAll('[data-b]').forEach((r) => (r.onclick = () => click({ type: 'bench', i: +r.dataset.b })));
      const field = lu.xi.filter((p) => p.pos !== 'GK');
      const opt = (key, label) => `<div class="field"><label>${label}</label><select data-tk="${key}">${field.map((p) => `<option ${p.name === lu.takers[key] ? 'selected' : ''} value="${esc(p.name)}">${esc(p.short)}</option>`).join('')}</select></div>`;
      const tk = s.querySelector('#takers');
      ['captain', 'pen', 'fk', 'corner'].forEach((k) => { if (!field.some((p) => p.name === lu.takers[k])) lu.takers[k] = field[0].name; });
      tk.innerHTML = opt('captain', 'Captain') + opt('pen', 'Penalties') + opt('fk', 'Free kicks') + opt('corner', 'Corners');
      tk.querySelectorAll('[data-tk]').forEach((sl) => (sl.onchange = () => (lu.takers[sl.dataset.tk] = sl.value)));
    }
    render();
  };

  // ---------- SKILL GAMES ----------
  UI.skill = function () {
    const sel = UI.sel;
    const state = { team: sel.home, teamLeague: D.getTeam(sel.home).league };
    const s = UI.show(`
      <div class="topbar"><button class="btn small" id="bBack">‹ Back</button><div><h2 class="title">Skill Games</h2><p class="subtitle">Sharpen your shooting, free kicks and dribbling</p></div></div>
      <div class="tac-wrap">
        <div class="side"><div class="side-head"><h4>Your team</h4></div><div id="pick"></div></div>
        <div class="cards" style="align-content:start">
          <button class="card" id="cFK"><h4>Free Kick Challenge</h4><p>8 free kicks around the box. Beat the wall and the keeper — corners and top bins score bonus points.</p><p style="margin-top:8px;color:var(--volt)" id="fkBest"></p></button>
          <button class="card" id="cPA"><h4>Practice Arena</h4><p>Your full team against a goalkeeper. Practice finesse shots, chips, skill moves and crosses with no pressure.</p></button>
        </div>
      </div>`);
    UI.teamPicker(s.querySelector('#pick'), state, 'team', () => {}, { noKit: true });
    const best = GF.TNT.load('fk-best', 0);
    s.querySelector('#fkBest').textContent = best ? `Best score: ${best}` : '';
    s.querySelector('#bBack').onclick = UI.hub;
    const start = (mode) => {
      const team = D.getTeam(state.team);
      const opp = D.teams.find((t) => t.id !== team.id && t.league === team.league) || D.teams[0];
      const ak = UI.resolveKits(team, opp, 'home', 'home');
      GF.Game.startMatch({
        home: { team, kit: 'home', lineup: UI.getLineup(team.id), human: true },
        away: { team: opp, kit: ak, lineup: UI.defaultLineup(opp), human: false },
        mode, context: 'skill',
      });
    };
    s.querySelector('#cFK').onclick = () => start('freekick');
    s.querySelector('#cPA').onclick = () => start('training');
  };

  // ---------- SETTINGS / CONTROLS ----------
  UI.settingsScreen = function (back) {
    const st = UI.settings;
    const s = UI.show(`
      <div class="topbar"><button class="btn small" id="bBack">‹ Back</button><h2 class="title">Settings</h2></div>
      <div class="center-col panel">
        <div class="row">${UI.settingFields(st, { noKO: true })}</div>
        <div class="row">
          <div class="field" style="min-width:220px"><label>Volume</label><input type="range" id="sVol" min="0" max="1" step="0.05" value="${st.volume}"></div>
          <label class="toggle"><input type="checkbox" id="sRep" ${st.replays ? 'checked' : ''}> Goal replays</label>
          <label class="toggle"><input type="checkbox" id="sAuto" ${st.autoSwitch ? 'checked' : ''}> Auto switch player</label>
        </div>
        <p class="subtitle">Settings are saved on this device.</p>
      </div>`);
    UI.bindSettingFields(s, st);
    s.querySelector('#sVol').oninput = (e) => { st.volume = +e.target.value; A.setVolume(st.volume); UI.saveSettings(); };
    s.querySelector('#sRep').onchange = (e) => { st.replays = e.target.checked; UI.saveSettings(); };
    s.querySelector('#sAuto').onchange = (e) => { st.autoSwitch = e.target.checked; UI.saveSettings(); };
    s.querySelector('#bBack').onclick = back;
  };
  UI.controlsHTML = function () {
    const r = (a, k, g, t) => `<tr><td>${a}</td><td>${k}</td><td>${g}</td><td>${t || ''}</td></tr>`;
    return `<table class="controls-table"><tr><th>Action</th><th>Keyboard</th><th>Gamepad</th><th>Touch</th></tr>
      ${r('Move', '<kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> / arrows', 'Left stick', 'Left joystick')}
      ${r('Sprint', '<kbd>Shift</kbd>', 'RT', 'SPRINT')}
      <tr><th colspan="4">Attacking</th></tr>
      ${r('Pass (hold for power)', '<kbd>J</kbd> / <kbd>Space</kbd>', 'A', 'PASS')}
      ${r('Through ball', '<kbd>I</kbd>', 'Y', 'THRU')}
      ${r('Lob pass / cross', '<kbd>L</kbd>', 'X', 'LOB')}
      ${r('Shoot (hold for power)', '<kbd>K</kbd>', 'B', 'SHOOT')}
      ${r('Finesse shot', '<kbd>E</kbd> + <kbd>K</kbd>', 'RB + B', '')}
      ${r('Chip shot', '<kbd>R</kbd> + <kbd>K</kbd>', 'LT + B', '')}
      ${r('Timed finish', 'Press <kbd>K</kbd> again just as the shot is struck', 'Press B again', '')}
      ${r('Skill move', '<kbd>F</kbd> + direction', 'Flick right stick', 'SKILL')}
      ${r('First-time pass / shot / header', 'Press before the ball arrives', 'Same', 'Same')}
      <tr><th colspan="4">Defending</th></tr>
      ${r('Contain / jockey (hold)', '<kbd>J</kbd>', 'A', 'PASS')}
      ${r('Standing tackle', '<kbd>K</kbd>', 'B', 'SHOOT')}
      ${r('Slide tackle', '<kbd>L</kbd>', 'X', 'LOB')}
      ${r('Teammate press (hold)', '<kbd>I</kbd>', 'Y', 'THRU')}
      ${r('Switch player', '<kbd>Q</kbd>', 'LB', 'SWITCH')}
      <tr><th colspan="4">Other</th></tr>
      ${r('Team mentality', '<kbd>1</kbd> (ultra defensive) to <kbd>5</kbd> (ultra attacking)', 'L3 / R3', '')}
      ${r('Change camera', '<kbd>C</kbd>', 'Back / View', '')}
      ${r('Pause', '<kbd>Esc</kbd> / <kbd>P</kbd>', 'Start', '❚❚ button')}
      ${r('Goal celebrations', '<kbd>J</kbd> <kbd>K</kbd> <kbd>L</kbd> <kbd>I</kbd> after scoring', 'A B X Y', 'Buttons')}
      </table>`;
  };
  UI.controlsScreen = function (back) {
    const s = UI.show(`<div class="topbar"><button class="btn small" id="bBack">‹ Back</button><h2 class="title">Controls</h2></div><div class="center-col panel">${UI.controlsHTML()}</div>`);
    s.querySelector('#bBack').onclick = back;
  };

  // ---------- in-match overlays ----------
  function statsHTML(m) {
    const [h, a] = m.teams;
    const tot = h.stats.poss + a.stats.poss || 1;
    const rows = [
      ['Possession', Math.round((h.stats.poss / tot) * 100) + '%', Math.round((a.stats.poss / tot) * 100) + '%', h.stats.poss, a.stats.poss],
      ['Shots', h.stats.shots, a.stats.shots], ['Shots on target', h.stats.onT, a.stats.onT],
      ['Expected goals (xG)', h.stats.xg.toFixed(1), a.stats.xg.toFixed(1), h.stats.xg, a.stats.xg],
      ['Passes', h.stats.passes, a.stats.passes],
      ['Pass accuracy', (h.stats.passes ? Math.round((h.stats.passOk / h.stats.passes) * 100) : 0) + '%', (a.stats.passes ? Math.round((a.stats.passOk / a.stats.passes) * 100) : 0) + '%', h.stats.passOk / (h.stats.passes || 1), a.stats.passOk / (a.stats.passes || 1)],
      ['Tackles', h.stats.tackles, a.stats.tackles], ['Fouls', h.stats.fouls, a.stats.fouls], ['Yellow cards', h.stats.yellow, a.stats.yellow], ['Red cards', h.stats.red, a.stats.red],
      ['Corners', h.stats.corners, a.stats.corners], ['Offsides', h.stats.offsides, a.stats.offsides], ['Saves', h.stats.saves, a.stats.saves],
    ];
    return `<table class="stats">${rows.map(([n, x, y, vx, vy]) => {
      const fx = +(vx !== undefined ? vx : x) || 0, fy = +(vy !== undefined ? vy : y) || 0, sum = fx + fy || 1;
      return `<tr><td>${x}</td><td>${n}<div class="statbar"><i style="width:${(fx / sum) * 100}%;background:${h.kit.out.shirt}"></i><i style="width:${(fy / sum) * 100}%;background:${a.kit.out.shirt}"></i></div></td><td>${y}</td></tr>`;
    }).join('')}</table>`;
  }
  UI.statsHTML = statsHTML;
  function scorersHTML(m) {
    const goals = m.events.filter((e) => e.type === 'goal' || e.type === 'red');
    const h = goals.filter((e) => e.team === 0).map((e) => `${e.type === 'red' ? '🟥 ' : '⚽ '}${esc(e.player)} ${e.min}'`);
    const a = goals.filter((e) => e.team === 1).map((e) => `${e.type === 'red' ? '🟥 ' : '⚽ '}${esc(e.player)} ${e.min}'`);
    let out = '';
    for (let i = 0; i < Math.max(h.length, a.length); i++) out += `<div>${h[i] || ''}</div><div>${a[i] || ''}</div>`;
    return `<div class="scorers">${out}</div>`;
  }
  function finalHTML(m) {
    const [h, a] = m.teams;
    const pens = m.pens && m.pens.done ? `<div class="fpens">${m.pens.kicks[0].filter(Boolean).length} – ${m.pens.kicks[1].filter(Boolean).length} on penalties</div>` : '';
    return `<div class="final"><div class="fteam">${D.crestSVG(h.team, 72)}<div class="fname">${esc(h.name)}</div></div><div><div class="fscore">${h.score} – ${a.score}</div>${pens}</div><div class="fteam">${D.crestSVG(a.team, 72)}<div class="fname">${esc(a.name)}</div></div></div>${scorersHTML(m)}`;
  }

  UI.pause = function (m, onResume, onQuit) {
    const s = UI.show(`
      <div class="center-col"><div class="pause-grid">
        <div class="panel menu-list">
          <h2 class="title" style="margin-bottom:6px">Paused</h2>
          <button class="btn primary" id="pR">Resume</button>
          <button class="btn" id="pStats">Match facts</button>
          ${m.training ? '' : '<button class="btn" id="pSubs">Substitutions</button>'}
          <button class="btn" id="pCam">Camera: <span id="camName"></span></button>
          <button class="btn" id="pCtrl">Controls</button>
          <button class="btn" id="pSet">Sound</button>
          <button class="btn" id="pFb">Send feedback</button>
          <button class="btn" id="pQ">Quit match</button>
        </div>
        <div class="panel" id="pBody"></div>
      </div></div>`, 'dim');
    const body = s.querySelector('#pBody');
    const camNames = { broadcast: 'Broadcast', tele: 'Tele-broadcast', pro: 'Pro' };
    const showStats = () => { body.innerHTML = finalHTML(m) + '<div style="height:10px"></div>' + statsHTML(m); };
    showStats();
    s.querySelector('#camName').textContent = camNames[m.cam.mode];
    s.querySelector('#pR').onclick = onResume;
    s.querySelector('#pStats').onclick = showStats;
    s.querySelector('#pCam').onclick = () => { const order = ['broadcast', 'tele', 'pro']; m.cam.mode = order[(order.indexOf(m.cam.mode) + 1) % 3]; UI.settings.camera = m.cam.mode; UI.saveSettings(); s.querySelector('#camName').textContent = camNames[m.cam.mode]; };
    s.querySelector('#pCtrl').onclick = () => { body.innerHTML = UI.controlsHTML(); };
    s.querySelector('#pSet').onclick = () => {
      body.innerHTML = `<div class="field"><label>Volume</label><input type="range" id="vol" min="0" max="1" step="0.05" value="${UI.settings.volume}"></div>`;
      body.querySelector('#vol').oninput = (e) => { UI.settings.volume = +e.target.value; A.setVolume(UI.settings.volume); UI.saveSettings(); };
    };
    if (s.querySelector('#pSubs')) s.querySelector('#pSubs').onclick = () => subsPanel(m, body);
    s.querySelector('#pFb').onclick = () => { if (window.TNTBridge) window.TNTBridge.feedback(); };
    s.querySelector('#pQ').onclick = () => {
      body.innerHTML = `<h3 class="title" style="font-size:26px">Quit this match?</h3><p class="subtitle">Progress in this match will be lost.</p><div class="row" style="margin-top:12px"><button class="btn primary" id="qY">Quit</button><button class="btn" id="qN">Keep playing</button></div>`;
      body.querySelector('#qY').onclick = onQuit; body.querySelector('#qN').onclick = showStats;
    };
    setTimeout(() => s.querySelector('#pR').focus({ preventScroll: true }), 0);
  };
  function subsPanel(m, body) {
    const t = m.teams.find((x) => x.human) || m.teams[0];
    let out = null, inn = null;
    const render = () => {
      const used = new Set((t.benchUsed || []).map((d) => d.name));
      const onField = E.active(t);
      const pend = new Set(m.pendingSubs.map((p) => p.out));
      body.innerHTML = `<div class="row" style="justify-content:space-between"><h3 class="title" style="font-size:26px">Substitutions</h3><span class="ctrl-pill">${t.subsLeft} left</span></div>
        <div class="subs-wrap"><div class="list"><h5>On the pitch</h5>${onField.map((p, i) => `<div class="prow ${out === p ? 'sel' : ''} ${pend.has(p) ? 'out' : ''}" data-o="${i}"><span class="ps">${p.slotRole}</span><span style="color:${p.stamina < 50 ? 'var(--red)' : p.stamina < 75 ? 'var(--yellow)' : 'var(--teal)'}">${Math.round(p.stamina)}%</span><span class="nm">${p.injured ? '✚ ' : ''}${p.yellow ? '🟨 ' : ''}${esc(p.data.short)}</span><span class="ovr">${p.data.ovr}</span></div>`).join('')}</div>
        <div class="list"><h5>Bench</h5>${t.bench.map((d, i) => `<div class="prow ${inn === d ? 'sel' : ''} ${used.has(d.name) ? 'out' : ''}" data-i="${i}"><span class="ps">${d.pos}</span><span></span><span class="nm">${esc(d.short)}</span><span class="ovr">${d.ovr}</span></div>`).join('')}</div></div>
        <div class="row" style="margin-top:10px"><button class="btn primary" id="mk" ${out && inn && t.subsLeft > 0 ? '' : 'disabled'}>Make substitution</button>${m.pendingSubs.length ? `<span class="subtitle">${m.pendingSubs.length} pending — made at the next stoppage</span>` : ''}</div>`;
      body.querySelectorAll('[data-o]').forEach((r) => (r.onclick = () => { out = onField[+r.dataset.o]; render(); }));
      body.querySelectorAll('[data-i]').forEach((r) => (r.onclick = () => { const d = t.bench[+r.dataset.i]; if (!used.has(d.name)) inn = d; render(); }));
      const mk = body.querySelector('#mk');
      mk.onclick = () => { if (E.queueSub(m, t.ti, out, inn)) { out = null; inn = null; render(); } };
    };
    render();
  }

  UI.halftime = function (m, label, onContinue) {
    const s = UI.show(`<div class="center-col panel"><h2 class="title" style="text-align:center">${label}</h2>${finalHTML(m)}${statsHTML(m)}
      <div class="row" style="justify-content:center;margin-top:8px"><button class="btn" id="hSubs">Substitutions</button><button class="btn primary" id="hGo">${m.nextIsPens ? 'Penalty shootout ›' : m.nextIsET ? 'Extra time ›' : 'Second half ›'}</button></div><div id="hBody"></div></div>`, 'dim');
    s.querySelector('#hGo').onclick = onContinue;
    s.querySelector('#hSubs').onclick = () => subsPanel(m, s.querySelector('#hBody'));
    setTimeout(() => s.querySelector('#hGo').focus({ preventScroll: true }), 0);
  };

  UI.summary = function (m, res, buttons) {
    if (res.fkc) {
      const best = Math.max(GF.TNT.load('fk-best', 0), res.fkc.score);
      GF.TNT.save('fk-best', best);
      const s = UI.show(`<div class="center-col panel" style="text-align:center"><h2 class="title">Free Kick Challenge</h2>
        <div class="final"><div class="fscore">${res.fkc.score}</div></div><p class="subtitle">Best: ${best} • ${res.fkc.results.map((r) => (r ? '⚽' : '✕')).join(' ')}</p>
        <div class="row" style="justify-content:center;margin-top:10px">${buttons.map((b, i) => `<button class="btn ${i === 0 ? 'primary' : ''}" data-b="${i}">${b.label}</button>`).join('')}</div></div>`, 'dim');
      s.querySelectorAll('[data-b]').forEach((b) => (b.onclick = buttons[+b.dataset.b].fn));
      return;
    }
    const [h, a] = m.teams;
    const rcol = (r) => (r >= 8 ? '#19e3b1' : r >= 7 ? '#c8ff2e' : r >= 6 ? '#ffd23a' : '#ff8a3d');
    const list = (ti) => res.ratings.filter((r) => r.team === ti).sort((x, y) => y.r - x.r).map((r) => `<div class="rrow"><span class="ps">${r.pos}</span><span>${esc(r.name)}${r.p.st.goals ? ' ⚽'.repeat(Math.min(3, r.p.st.goals)) : ''}</span><span class="rv" style="background:${rcol(r.r)};color:#0b1222">${r.r.toFixed(1)}</span></div>`).join('');
    const motm = res.motm;
    const s = UI.show(`<div class="center-col panel"><h2 class="title" style="text-align:center">Full Time</h2>${finalHTML(m)}
      ${motm ? `<div class="motm"><div><span>Man of the Match</span><br><b>${esc(motm.name)}</b> — ${esc(m.teams[motm.team].name)} • ${motm.r.toFixed(1)}</div></div>` : ''}
      <div class="row" id="tabs"><button class="chip on" data-tab="r">Player ratings</button><button class="chip" data-tab="s">Match stats</button></div>
      <div id="sumBody"></div>
      <div class="row" style="justify-content:center;margin-top:6px">${buttons.map((b, i) => `<button class="btn ${i === 0 ? 'primary' : ''}" data-b="${i}">${b.label}</button>`).join('')}</div></div>`, 'dim');
    const body = s.querySelector('#sumBody');
    const show = (tab) => {
      s.querySelectorAll('[data-tab]').forEach((c) => c.classList.toggle('on', c.dataset.tab === tab));
      body.innerHTML = tab === 'r' ? `<div class="ratings-grid"><div><h5 class="subtitle" style="margin:4px">${esc(h.name)}</h5>${list(0)}</div><div><h5 class="subtitle" style="margin:4px">${esc(a.name)}</h5>${list(1)}</div></div>` : statsHTML(m);
    };
    s.querySelectorAll('[data-tab]').forEach((c) => (c.onclick = () => show(c.dataset.tab)));
    show('r');
    s.querySelectorAll('[data-b]').forEach((b) => (b.onclick = buttons[+b.dataset.b].fn));
    setTimeout(() => s.querySelector('[data-b="0"]').focus({ preventScroll: true }), 0);
  };
  GF.UI = UI;
})(window.GF);
