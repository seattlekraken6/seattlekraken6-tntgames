/* Golazo FC — Global Cup mode: 48 nations, 12 groups, round of 32 to the final */
(function (GF) {
  const { D, UI } = GF;
  const W = {};
  const esc = UI.esc;
  const GL = 'ABCDEFGHIJKL'.split('');
  const ROUNDS = ['r32', 'r16', 'qf', 'sf', 'final'];
  const RNAME = { group: 'Group stage', r32: 'Round of 32', r16: 'Round of 16', qf: 'Quarter-finals', sf: 'Semi-finals', final: 'Final', done: 'Finished' };
  W.s = GF.TNT.load('worldcup', null);
  const save = () => GF.TNT.save('worldcup', W.s);

  function poisson(l) { let L = Math.exp(-l), k = 0, p = 1; do { k++; p *= Math.random(); } while (p > L); return k - 1; }
  function sim(a, b, ko) {
    const ra = D.teamRatings(D.getTeam(a)).ovr, rb = D.teamRatings(D.getTeam(b)).ovr;
    const r = { ga: poisson(1.3 * Math.exp((ra - rb) * 0.07)), gb: poisson(1.3 * Math.exp((rb - ra) * 0.07)), played: true };
    if (ko && r.ga === r.gb) { const aw = Math.random() < 0.5 + (ra - rb) * 0.02; r.pa = aw ? 5 : 4; r.pb = aw ? 4 : 5; }
    return r;
  }
  const winner = (t) => (t.ga > t.gb || (t.ga === t.gb && t.pa > t.pb) ? t.a : t.b);
  const crest = (id, n = 20) => D.crestSVG(D.getTeam(id), n);
  const nm = (id) => esc(D.getTeam(id).name);

  // ---------- setup ----------
  W.menu = function () {
    if (W.s && W.s.stage !== 'done' && !W.s.eliminated) return W.hubScreen();
    W.newScreen();
  };
  W.newScreen = function () {
    const st = { team: (W.s && W.s.my) || 'usa', teamLeague: 'int', draw: 'official' };
    const s = UI.show(`
      <div class="topbar"><button class="btn small" id="bBack">‹ Back</button><div><h2 class="title">Global Cup 2026</h2><p class="subtitle">48 nations • 12 groups • Round of 32 to the final</p></div></div>
      <div class="tac-wrap">
        <div class="panel" style="display:flex;flex-direction:column;gap:14px">
          <div><div class="field"><label>Groups</label></div><div class="chips"><button class="chip" data-d="official">Standard 2026 draw</button><button class="chip" data-d="random">Random draw</button></div></div>
          <p class="subtitle">The top two in each group and the eight best third-placed teams reach the Round of 32. Knockout games go to extra time and penalties.</p>
          <div class="row">${UI.settingFields(UI.settings, { noKO: true })}</div>
          <button class="btn primary" id="bGo" style="font-size:22px">Start the Global Cup ›</button>
        </div>
        <div class="side"><div class="side-head"><h4>Your nation</h4></div><div id="pick"></div></div>
      </div>`);
    const upd = () => s.querySelectorAll('[data-d]').forEach((c) => c.classList.toggle('on', c.dataset.d === st.draw));
    s.querySelectorAll('[data-d]').forEach((c) => (c.onclick = () => { st.draw = c.dataset.d; upd(); }));
    upd();
    UI.teamPicker(s.querySelector('#pick'), st, 'team', () => {}, { noKit: true, filter: (t) => t.league === 'int' });
    UI.bindSettingFields(s, UI.settings);
    s.querySelector('#bBack').onclick = UI.hub;
    s.querySelector('#bGo').onclick = () => { W.create(st.team, st.draw); W.hubScreen(); };
  };
  W.create = function (my, draw) {
    let groups;
    if (draw === 'random') {
      // seeded pots by rating so the draw stays balanced
      const all = D.nations().map((t) => t.id).sort((a, b) => D.teamRatings(D.getTeam(b)).ovr - D.teamRatings(D.getTeam(a)).ovr);
      const pots = [0, 1, 2, 3].map((i) => all.slice(i * 12, i * 12 + 12).sort(() => Math.random() - 0.5));
      groups = {};
      GL.forEach((g, i) => (groups[g] = pots.map((p) => p[i])));
    } else groups = JSON.parse(JSON.stringify(D.wcGroups));
    const fixtures = [];
    const rr = [[0, 1, 2, 3], [0, 2, 3, 1], [3, 0, 1, 2]];
    GL.forEach((g) => rr.forEach((r, md) => {
      fixtures.push({ g, md, a: groups[g][r[0]], b: groups[g][r[1]] });
      fixtures.push({ g, md, a: groups[g][r[2]], b: groups[g][r[3]] });
    }));
    W.s = { my, groups, fixtures, stage: 'group', ko: {}, champion: null, eliminated: false };
    save();
  };

  // ---------- tables ----------
  function table(g) {
    const s = W.s;
    const rows = s.groups[g].map((id) => ({ id, g, p: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, pts: 0 }));
    const get = (id) => rows.find((r) => r.id === id);
    s.fixtures.filter((f) => f.g === g && f.played).forEach((f) => {
      const A = get(f.a), B = get(f.b);
      A.p++; B.p++; A.gf += f.ga; A.ga += f.gb; B.gf += f.gb; B.ga += f.ga;
      if (f.ga > f.gb) { A.w++; B.l++; A.pts += 3; } else if (f.gb > f.ga) { B.w++; A.l++; B.pts += 3; } else { A.d++; B.d++; A.pts++; B.pts++; }
    });
    return rows.sort((x, y) => y.pts - x.pts || (y.gf - y.ga) - (x.gf - x.ga) || y.gf - x.gf);
  }
  const rankRows = (a, b) => b.pts - a.pts || (b.gf - b.ga) - (a.gf - a.ga) || b.gf - a.gf;
  function bestThirds() { return GL.map((g) => table(g)[2]).sort(rankRows).slice(0, 8); }

  function buildR32() {
    const s = W.s;
    const T = {}; GL.forEach((g) => (T[g] = table(g)));
    const Wn = (g) => T[g][0].id, Rn = (g) => T[g][1].id;
    const thirds = bestThirds();
    const ties = [];
    // group winners A-H face the best third-placed teams (never from their own group)
    const pool = thirds.slice();
    'ABCDEFGH'.split('').forEach((g) => {
      let i = pool.findIndex((r) => r.g !== g); if (i < 0) i = 0;
      ties.push({ a: Wn(g), b: pool[i].id }); pool.splice(i, 1);
    });
    'IJKL'.split('').forEach((g, i) => ties.push({ a: Wn(g), b: Rn('ABCD'[i]) }));
    [['E', 'F'], ['G', 'H'], ['I', 'J'], ['K', 'L']].forEach(([x, y]) => ties.push({ a: Rn(x), b: Rn(y) }));
    // spread the bracket so group winners meet later
    const order = [0, 12, 1, 8, 2, 13, 3, 9, 4, 14, 5, 10, 6, 15, 7, 11];
    s.ko.r32 = order.map((i) => ties[i]);
    s.stage = 'r32';
    const alive = s.ko.r32.some((t) => t.a === s.my || t.b === s.my);
    if (!alive) s.eliminated = true;
  }

  function myNext() {
    const s = W.s;
    if (s.eliminated || s.stage === 'done') return null;
    if (s.stage === 'group') {
      const md = Math.min(...s.fixtures.filter((f) => !f.played).map((f) => f.md));
      return s.fixtures.find((f) => !f.played && f.md === md && (f.a === s.my || f.b === s.my)) || null;
    }
    return (s.ko[s.stage] || []).find((t) => !t.played && (t.a === s.my || t.b === s.my)) || null;
  }

  // simulate the rest of the current round (or matchday) and move on
  function advance() {
    const s = W.s;
    if (s.stage === 'group') {
      const left = s.fixtures.filter((f) => !f.played);
      if (left.length) {
        const md = Math.min(...left.map((f) => f.md));
        left.filter((f) => f.md === md && f.a !== s.my && f.b !== s.my).forEach((f) => Object.assign(f, sim(f.a, f.b, false)));
      }
      if (s.fixtures.every((f) => f.played)) buildR32();
    } else if (ROUNDS.includes(s.stage)) {
      const ties = s.ko[s.stage];
      ties.filter((t) => !t.played && t.a !== s.my && t.b !== s.my).forEach((t) => Object.assign(t, sim(t.a, t.b, true)));
      if (ties.every((t) => t.played)) {
        const w = ties.map(winner);
        if (!s.eliminated && !w.includes(s.my)) s.eliminated = true;
        if (s.stage === 'final') { s.champion = w[0]; s.stage = 'done'; }
        else {
          const next = ROUNDS[ROUNDS.indexOf(s.stage) + 1];
          s.ko[next] = [];
          for (let i = 0; i < w.length; i += 2) s.ko[next].push({ a: w[i], b: w[i + 1] });
          s.stage = next;
        }
      }
    }
    save();
  }
  W.simToEnd = function () {
    let guard = 0;
    while (W.s.stage !== 'done' && guard++ < 60) {
      const n = myNext();
      if (n) Object.assign(n, sim(n.a, n.b, W.s.stage !== 'group'));
      advance();
    }
  };

  // ---------- screens ----------
  function groupTable(g, compact) {
    const rows = table(g);
    const s = W.s;
    const thirds = s.stage !== 'group' || s.fixtures.every((f) => f.played) ? bestThirds().map((r) => r.id) : [];
    return `<div class="panel wc-group ${compact ? 'compact' : ''}"><h5>Group ${g}</h5><table class="table"><tr><th></th><th>Team</th><th>P</th><th>GD</th><th>Pts</th></tr>
      ${rows.map((r, i) => `<tr class="${r.id === s.my ? 'mine' : ''} ${i < 2 || thirds.includes(r.id) ? 'q' : ''}"><td>${i + 1}</td><td><span class="tn">${crest(r.id, 18)} ${nm(r.id)}</span></td><td>${r.p}</td><td>${r.gf - r.ga}</td><td><b>${r.pts}</b></td></tr>`).join('')}</table></div>`;
  }
  function tieHTML(t) {
    if (!t) return '<div class="tie tbd"><div class="tr"><span class="n">TBD</span></div><div class="tr"><span class="n">TBD</span></div></div>';
    const w = t.played ? winner(t) : null;
    const row = (id, g) => `<div class="tr ${w === id ? 'win' : ''}">${crest(id, 18)}<span class="n">${nm(id)}</span><b>${t.played ? g : ''}</b></div>`;
    return `<div class="tie ${t.a === W.s.my || t.b === W.s.my ? 'mine' : ''}">${row(t.a, t.ga)}${row(t.b, t.gb)}${t.pa !== undefined ? `<div class="subtitle" style="font-size:11px">${t.pa}-${t.pb} on penalties</div>` : ''}</div>`;
  }

  W.hubScreen = function () {
    GF.Game.menuMode();
    const s = W.s;
    if (!s) return W.newScreen();
    const next = myNext();
    let banner = '';
    if (s.stage === 'done') banner = `<div class="motm wc-banner"><div><span>World Champions</span><br><b>${crest(s.champion, 28)} ${nm(s.champion)}</b>${s.champion === s.my ? ' — that\'s you! 🏆' : ''}</div></div>`;
    else if (s.eliminated) banner = `<div class="motm" style="border-color:var(--red)"><div><span>Knocked out</span><br><b>${nm(s.my)} are going home</b></div></div>`;
    else if (next) {
      const opp = next.a === s.my ? next.b : next.a;
      const label = s.stage === 'group' ? `Group ${next.g} • Matchday ${next.md + 1}` : RNAME[s.stage];
      banner = `<div class="motm wc-banner"><div><span>Next match • ${label}</span><br><b>${crest(s.my, 24)} ${nm(s.my)} vs ${nm(opp)} ${crest(opp, 24)}</b></div></div>`;
    }
    let body = '';
    if (s.stage === 'group') {
      const myG = GL.find((g) => s.groups[g].includes(s.my));
      const myFx = s.fixtures.filter((f) => f.a === s.my || f.b === s.my);
      body = `<div class="wc-top">${groupTable(myG)}<div class="panel"><h5 class="wc-h">Your fixtures</h5>${myFx.map((f) => `<div class="fx ${f.played ? 'done' : ''}"><span>MD${f.md + 1}</span>${crest(f.a, 18)} ${nm(f.a)} <b>${f.played ? f.ga + ' – ' + f.gb : 'vs'}</b> ${nm(f.b)} ${crest(f.b, 18)}</div>`).join('')}</div></div>
        <h5 class="wc-h">All groups</h5><div class="groups-grid">${GL.map((g) => groupTable(g, true)).join('')}</div>`;
    } else {
      const cols = ROUNDS.map((r) => {
        const n = { r32: 16, r16: 8, qf: 4, sf: 2, final: 1 }[r];
        const ties = s.ko[r] || [];
        return `<div class="round"><h5>${RNAME[r]}</h5>${Array.from({ length: n }, (_, i) => tieHTML(ties[i])).join('')}</div>`;
      }).join('');
      body = `<div class="wc-bracket">${cols}</div><details class="panel" style="margin-top:12px"><summary class="wc-h" style="cursor:pointer">Final group tables</summary><div class="groups-grid" style="margin-top:10px">${GL.map((g) => groupTable(g, true)).join('')}</div></details>`;
    }
    const sc = UI.show(`
      <div class="topbar"><button class="btn small" id="bBack">‹ Menu</button><div><h2 class="title">Global Cup 2026</h2><p class="subtitle">${RNAME[s.stage]} • You: ${nm(s.my)}</p></div><div class="spacer"></div>
        <button class="btn small" id="bTM">Team management</button><button class="btn small ghost" id="bNew">New Global Cup</button></div>
      <div class="center-col" style="width:min(1200px,100%)">${banner}
        <div class="row" style="justify-content:center">${next ? '<button class="btn primary" id="bPlay" style="font-size:24px;padding:12px 30px">Play match ›</button><button class="btn" id="bSim">Simulate match</button>' : ''}${s.eliminated && s.stage !== 'done' ? '<button class="btn primary" id="bRest">Simulate the rest</button>' : ''}${s.stage === 'done' || s.eliminated ? '<button class="btn" id="bAgain">New Global Cup</button>' : ''}</div>
        ${body}</div>`);
    sc.querySelector('#bBack').onclick = UI.hub;
    sc.querySelector('#bTM').onclick = () => UI.tactics(s.my, W.hubScreen);
    sc.querySelector('#bNew').onclick = () => { W.s = null; GF.TNT.remove('worldcup'); W.newScreen(); };
    const again = sc.querySelector('#bAgain'); if (again) again.onclick = () => { W.s = null; GF.TNT.remove('worldcup'); W.newScreen(); };
    const rest = sc.querySelector('#bRest'); if (rest) rest.onclick = () => { W.simToEnd(); W.hubScreen(); };
    const simB = sc.querySelector('#bSim'); if (simB) simB.onclick = () => { Object.assign(next, sim(next.a, next.b, s.stage !== 'group')); advance(); W.hubScreen(); };
    const play = sc.querySelector('#bPlay'); if (play) play.onclick = () => GF.ADS.adBreak('between_matches', () => W.play(next));
  };

  W.play = function (fx) {
    const s = W.s;
    const ko = s.stage !== 'group';
    const home = D.getTeam(fx.a), away = D.getTeam(fx.b);
    const ak = UI.resolveKits(home, away, 'home', 'home');
    GF.Game.startMatch({
      home: { team: home, kit: 'home', lineup: fx.a === s.my ? UI.getLineup(fx.a) : UI.defaultLineup(home), human: fx.a === s.my },
      away: { team: away, kit: ak, lineup: fx.b === s.my ? UI.getLineup(fx.b) : UI.defaultLineup(away), human: fx.b === s.my },
      knockout: ko, context: 'worldcup',
      onResult: (res) => {
        fx.ga = res.score[0]; fx.gb = res.score[1]; fx.played = true;
        if (res.pens) { fx.pa = res.pens[0]; fx.pb = res.pens[1]; }
        advance();
      },
    });
  };
  GF.WC = W;
})(window.GF);
