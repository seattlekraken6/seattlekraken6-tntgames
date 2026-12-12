/* Golazo FC — Tournament mode: 8-team knockout cup or group stage + knockouts */
(function (GF) {
  const { D, UI, M } = GF;
  const T = {};
  const esc = UI.esc;
  T.s = GF.TNT.load('tournament', null);
  const save = () => GF.TNT.save('tournament', T.s);

  function poisson(l) { let L = Math.exp(-l), k = 0, p = 1; do { k++; p *= Math.random(); } while (p > L); return k - 1; }
  function simScore(a, b, ko) {
    const ra = D.teamRatings(D.getTeam(a)).ovr, rb = D.teamRatings(D.getTeam(b)).ovr;
    const ga = poisson(1.35 * Math.exp((ra - rb) * 0.07)), gb = poisson(1.35 * Math.exp((rb - ra) * 0.07));
    const r = { ga, gb };
    if (ko && ga === gb) { const pa = Math.random() < 0.5 + (ra - rb) * 0.02; r.pa = pa ? 5 : 4; r.pb = pa ? 4 : 5; }
    return r;
  }
  const poolFilter = (pool) => (t) => (pool === 'nations' ? t.league === 'int' : pool === 'clubs' ? t.league !== 'int' : true);

  T.menu = function () {
    if (T.s && T.s.stage !== 'done') return T.hubScreen();
    T.newScreen();
  };
  T.newScreen = function () {
    const st = { format: 'ko', pool: 'clubs', team: UI.sel.home, teamLeague: D.getTeam(UI.sel.home).league };
    if (D.getTeam(st.team).league === 'int') st.pool = 'nations';
    const s = UI.show(`
      <div class="topbar"><button class="btn small" id="bBack">‹ Back</button><div><h2 class="title">New Tournament</h2><p class="subtitle">8 teams. Win it all.</p></div></div>
      <div class="tac-wrap">
        <div class="panel" style="display:flex;flex-direction:column;gap:14px">
          <div><div class="field"><label>Format</label></div><div class="chips" id="fmt"><button class="chip" data-f="ko">Knockout cup</button><button class="chip" data-f="groups">Groups + knockouts</button></div></div>
          <div><div class="field"><label>Teams</label></div><div class="chips" id="pool"><button class="chip" data-p="clubs">Clubs</button><button class="chip" data-p="nations">Nations</button><button class="chip" data-p="all">Clubs & nations</button></div></div>
          <p class="subtitle" id="fmtDesc"></p>
          <div class="row">${UI.settingFields(UI.settings, { noKO: true })}</div>
          <button class="btn primary" id="bGo" style="font-size:22px">Start tournament ›</button>
        </div>
        <div class="side"><div class="side-head"><h4>Your team</h4></div><div id="pick"></div></div>
      </div>`);
    let picker;
    const upd = () => {
      s.querySelectorAll('[data-f]').forEach((c) => c.classList.toggle('on', c.dataset.f === st.format));
      s.querySelectorAll('[data-p]').forEach((c) => c.classList.toggle('on', c.dataset.p === st.pool));
      s.querySelector('#fmtDesc').textContent = st.format === 'ko' ? 'Quarter-finals, semi-finals and a final. Drawn games go to extra time and penalties.' : 'Two groups of four (3 matches each). The top two in each group reach the semi-finals.';
      if (!poolFilter(st.pool)(D.getTeam(st.team))) { const f = D.teams.find(poolFilter(st.pool)); st.team = f.id; st.teamLeague = f.league; }
      picker = UI.teamPicker(s.querySelector('#pick'), st, 'team', () => {}, { noKit: true, filter: poolFilter(st.pool) });
    };
    s.querySelectorAll('[data-f]').forEach((c) => (c.onclick = () => { st.format = c.dataset.f; upd(); }));
    s.querySelectorAll('[data-p]').forEach((c) => (c.onclick = () => { st.pool = c.dataset.p; upd(); }));
    UI.bindSettingFields(s, UI.settings);
    upd();
    s.querySelector('#bBack').onclick = UI.hub;
    s.querySelector('#bGo').onclick = () => { T.create(st.format, st.pool, st.team); T.hubScreen(); };
  };

  T.create = function (format, pool, my) {
    const others = D.teams.filter(poolFilter(pool)).filter((t) => t.id !== my).map((t) => t.id).sort(() => Math.random() - 0.5).slice(0, 7);
    const teams = [my].concat(others).sort(() => Math.random() - 0.5);
    const s = { format, pool, my, teams, stage: format === 'ko' ? 'qf' : 'group', fixtures: [], ties: { qf: [], sf: [], f: [] }, champion: null };
    if (format === 'ko') {
      for (let i = 0; i < 4; i++) s.ties.qf.push({ a: teams[i * 2], b: teams[i * 2 + 1] });
    } else {
      s.groups = { A: teams.slice(0, 4), B: teams.slice(4) };
      const rr = [[0, 1, 2, 3], [0, 2, 1, 3], [0, 3, 1, 2]];
      ['A', 'B'].forEach((g) => rr.forEach((r, md) => {
        s.fixtures.push({ g, md, a: s.groups[g][r[0]], b: s.groups[g][r[1]] });
        s.fixtures.push({ g, md, a: s.groups[g][r[2]], b: s.groups[g][r[3]] });
      }));
    }
    T.s = s; save();
  };

  function table(g) {
    const s = T.s;
    const rows = s.groups[g].map((id) => ({ id, p: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, pts: 0 }));
    const get = (id) => rows.find((r) => r.id === id);
    s.fixtures.filter((f) => f.g === g && f.played).forEach((f) => {
      const A = get(f.a), B = get(f.b);
      A.p++; B.p++; A.gf += f.ga; A.ga += f.gb; B.gf += f.gb; B.ga += f.ga;
      if (f.ga > f.gb) { A.w++; B.l++; A.pts += 3; } else if (f.gb > f.ga) { B.w++; A.l++; B.pts += 3; } else { A.d++; B.d++; A.pts++; B.pts++; }
    });
    return rows.sort((x, y) => y.pts - x.pts || (y.gf - y.ga) - (x.gf - x.ga) || y.gf - x.gf);
  }
  function winnerOf(t) { return t.ga > t.gb || (t.ga === t.gb && t.pa > t.pb) ? t.a : t.b; }

  function myNext() {
    const s = T.s;
    if (s.stage === 'group') {
      const md = Math.min(...s.fixtures.filter((f) => !f.played).map((f) => f.md));
      return s.fixtures.find((f) => !f.played && f.md === md && (f.a === s.my || f.b === s.my)) || null;
    }
    if (['qf', 'sf', 'f'].includes(s.stage)) return s.ties[s.stage].find((t) => !t.played && (t.a === s.my || t.b === s.my)) || null;
    return null;
  }
  // simulate all other matches of the current round, then advance stages
  function advance() {
    const s = T.s;
    if (s.stage === 'group') {
      const md = Math.min(...s.fixtures.filter((f) => !f.played).map((f) => f.md));
      if (isFinite(md)) s.fixtures.filter((f) => !f.played && f.md === md && f.a !== s.my && f.b !== s.my).forEach((f) => Object.assign(f, simScore(f.a, f.b, false), { played: true }));
      if (s.fixtures.every((f) => f.played)) {
        const A = table('A'), B = table('B');
        s.ties.sf = [{ a: A[0].id, b: B[1].id }, { a: B[0].id, b: A[1].id }];
        s.stage = 'sf';
        if (![A[0], A[1], B[0], B[1]].some((r) => r.id === s.my)) s.eliminated = true;
      }
    } else {
      const ties = s.ties[s.stage];
      ties.filter((t) => !t.played && t.a !== s.my && t.b !== s.my).forEach((t) => Object.assign(t, simScore(t.a, t.b, true), { played: true }));
      if (ties.every((t) => t.played)) {
        const w = ties.map(winnerOf);
        if (!w.includes(s.my)) s.eliminated = true;
        if (s.stage === 'qf') { s.ties.sf = [{ a: w[0], b: w[1] }, { a: w[2], b: w[3] }]; s.stage = 'sf'; }
        else if (s.stage === 'sf') { s.ties.f = [{ a: w[0], b: w[1] }]; s.stage = 'f'; }
        else { s.champion = w[0]; s.stage = 'done'; }
      }
    }
    // if we're out, sim the rest
    if (s.eliminated && s.stage !== 'done') { advance(); }
    save();
  }

  const crest = (id, n = 22) => D.crestSVG(D.getTeam(id), n);
  const nm = (id) => esc(D.getTeam(id).name);
  function tieHTML(t) {
    if (!t) return '<div class="tie" style="opacity:.4"><div class="tr"><span class="n">TBD</span></div><div class="tr"><span class="n">TBD</span></div></div>';
    const w = t.played ? winnerOf(t) : null;
    const pen = t.pa !== undefined ? ` (${t.pa}-${t.pb} p)` : '';
    const row = (id, g) => `<div class="tr ${w === id ? 'win' : ''}">${crest(id)}<span class="n">${nm(id)}</span><b>${t.played ? g : ''}</b></div>`;
    return `<div class="tie ${t.a === T.s.my || t.b === T.s.my ? 'mine' : ''}">${row(t.a, t.ga)}${row(t.b, t.gb)}${pen ? `<div class="subtitle" style="font-size:12px">${pen}</div>` : ''}</div>`;
  }
  function groupHTML(g) {
    const rows = table(g);
    return `<div class="panel" style="padding:10px"><h5 class="subtitle" style="margin:0 0 6px;font-family:var(--head);font-size:18px;color:var(--text)">GROUP ${g}</h5><table class="table"><tr><th></th><th>Team</th><th>P</th><th>W</th><th>D</th><th>L</th><th>GD</th><th>Pts</th></tr>
      ${rows.map((r, i) => `<tr class="${r.id === T.s.my ? 'mine' : ''} ${i < 2 ? 'q' : ''}"><td>${i + 1}</td><td><span style="display:inline-flex;align-items:center;gap:6px">${crest(r.id, 20)} ${nm(r.id)}</span></td><td>${r.p}</td><td>${r.w}</td><td>${r.d}</td><td>${r.l}</td><td>${r.gf - r.ga}</td><td><b>${r.pts}</b></td></tr>`).join('')}</table></div>`;
  }

  T.hubScreen = function () {
    GF.Game.menuMode();
    const s = T.s;
    const next = myNext();
    const stageName = { group: 'Group stage', qf: 'Quarter-finals', sf: 'Semi-finals', f: 'Final', done: 'Finished' }[s.stage];
    let body = '';
    if (s.format === 'groups') {
      body += `<div class="ratings-grid">${groupHTML('A')}${groupHTML('B')}</div>`;
      if (s.stage !== 'group') body += `<div class="bracket" style="grid-template-columns:1fr 1fr;margin-top:12px"><div class="round"><h5>Semi-finals</h5>${s.ties.sf.map(tieHTML).join('')}</div><div class="round"><h5>Final</h5>${tieHTML(s.ties.f[0])}</div></div>`;
    } else {
      body += `<div class="bracket"><div class="round"><h5>Quarter-finals</h5>${s.ties.qf.map(tieHTML).join('')}</div><div class="round"><h5>Semi-finals</h5>${[0, 1].map((i) => tieHTML(s.ties.sf[i])).join('')}</div><div class="round"><h5>Final</h5>${tieHTML(s.ties.f[0])}</div></div>`;
    }
    let banner = '';
    if (s.stage === 'done') banner = `<div class="motm"><div><span>Champions</span><br><b>${nm(s.champion)}</b>${s.champion === s.my ? ' — that\'s you! 🏆' : ''}</div></div>`;
    else if (s.eliminated) banner = `<div class="motm" style="border-color:var(--red)"><div><span>Knocked out</span><br><b>Better luck next time</b></div></div>`;
    else if (next) { const opp = next.a === s.my ? next.b : next.a; banner = `<div class="motm"><div><span>Next match • ${stageName}</span><br><b>${nm(s.my)} vs ${nm(opp)}</b></div></div>`; }
    const sc = UI.show(`
      <div class="topbar"><button class="btn small" id="bBack">‹ Menu</button><div><h2 class="title">Tournament</h2><p class="subtitle">${stageName} • You: ${nm(s.my)}</p></div><div class="spacer"></div>
        <button class="btn small" id="bTM">Team management</button><button class="btn small ghost" id="bNew">New tournament</button></div>
      <div class="center-col" style="width:min(1100px,100%)">${banner}${body}
        <div class="row" style="justify-content:center">${next && !s.eliminated ? '<button class="btn primary" id="bPlay" style="font-size:24px;padding:12px 30px">Play match ›</button>' : ''}${s.stage === 'done' || s.eliminated ? '<button class="btn primary" id="bAgain">New tournament</button>' : ''}</div></div>`);
    sc.querySelector('#bBack').onclick = UI.hub;
    sc.querySelector('#bNew').onclick = () => { T.s = null; GF.TNT.remove('tournament'); T.newScreen(); };
    sc.querySelector('#bTM').onclick = () => UI.tactics(s.my, T.hubScreen);
    if (sc.querySelector('#bAgain')) sc.querySelector('#bAgain').onclick = () => { T.s = null; GF.TNT.remove('tournament'); T.newScreen(); };
    if (sc.querySelector('#bPlay')) sc.querySelector('#bPlay').onclick = () => GF.ADS.adBreak('between_matches', () => T.play(next));
  };

  T.play = function (fx) {
    const s = T.s;
    const ko = s.stage !== 'group';
    const home = D.getTeam(fx.a), away = D.getTeam(fx.b);
    const ak = UI.resolveKits(home, away, 'home', 'home');
    GF.Game.startMatch({
      home: { team: home, kit: 'home', lineup: fx.a === s.my ? UI.getLineup(fx.a) : UI.defaultLineup(home), human: fx.a === s.my },
      away: { team: away, kit: ak, lineup: fx.b === s.my ? UI.getLineup(fx.b) : UI.defaultLineup(away), human: fx.b === s.my },
      knockout: ko, context: 'tournament',
      onResult: (res) => {
        fx.ga = res.score[0]; fx.gb = res.score[1]; fx.played = true;
        if (res.pens) { fx.pa = res.pens[0]; fx.pb = res.pens[1]; }
        advance();
      },
    });
  };
  GF.Tour = T;
})(window.GF);
