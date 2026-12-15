/* Golazo FC — Career Mode: manage one club through full league seasons.
   Play or simulate every matchday, follow the table, buy and sell players, meet the board's target. */
(function (GF) {
  const { D, UI, M } = GF;
  const esc = UI.esc;
  const C = {};
  const KEY = 'career';
  let s = null;
  const save = () => GF.TNT.save(KEY, s);
  const money = (m) => (m >= 1 ? '€' + (Math.round(m * 10) / 10).toLocaleString('en-US') + 'M' : '€' + Math.round(m * 1000) + 'K');
  const value = (ovr) => Math.max(0.15, 0.55 * Math.pow(1.2, ovr - 60));
  function poisson(l) { let L = Math.exp(-l), k = 0, p = 1; do { k++; p *= Math.random(); } while (p > L); return k - 1; }

  // ---------- transfers are stored as moves and re-applied on load ----------
  const ORIG = new Map();
  function snapshot() { if (ORIG.size) return; D.teams.forEach((t) => ORIG.set(t.id, t.players.slice())); }
  function applyMoves() {
    snapshot();
    D.teams.forEach((t) => { t.players = ORIG.get(t.id).slice(); delete t._squad; delete t._rt; });
    (s ? s.moves : []).forEach((mv) => {
      const from = D.getTeam(mv.from), to = D.getTeam(mv.to);
      if (from) from.players = from.players.filter((x) => x !== mv.s);
      if (to && !to.players.includes(mv.s)) to.players.push(mv.s);
    });
    D.teams.forEach((t) => { delete t._squad; delete t._rt; });
    if (s) delete UI.lineups[s.club];
  }
  const rating = (id) => { const t = D.getTeam(id); if (!t._rt) t._rt = D.teamRatings(t).ovr; return t._rt; };

  // ---------- season ----------
  function schedule(ids) {
    // circle method double round robin
    const n = ids.length, arr = ids.slice();
    const rounds = [];
    for (let r = 0; r < n - 1; r++) {
      const md = [];
      for (let i = 0; i < n / 2; i++) {
        const a = arr[i], b = arr[n - 1 - i];
        md.push(r % 2 === 0 ? [a, b] : [b, a]);
      }
      rounds.push(md);
      arr.splice(1, 0, arr.pop());
    }
    const second = rounds.map((md) => md.map(([a, b]) => [b, a]));
    // shuffle round order a bit so the run-in is varied
    return rounds.concat(second).map((md) => md.map(([a, b]) => ({ a, b, ga: null, gb: null })));
  }
  function objective(club, league) {
    const ids = D.teams.filter((t) => t.league === league).map((t) => t.id);
    const rank = ids.map((id) => ({ id, r: rating(id) })).sort((a, b) => b.r - a.r).findIndex((x) => x.id === club) + 1;
    const n = ids.length;
    if (rank === 1) return { text: 'Win the league', pos: 1 };
    if (rank <= 4) return { text: 'Finish in the top 4', pos: 4 };
    if (rank <= 7) return { text: 'Finish in the top 7', pos: 7 };
    if (rank <= Math.ceil(n / 2)) return { text: 'Finish in the top half', pos: Math.ceil(n / 2) };
    return { text: 'Avoid relegation', pos: n - 3 };
  }
  function newSeason(club, year) {
    const t = D.getTeam(club);
    const ids = D.teams.filter((x) => x.league === t.league).map((x) => x.id);
    for (let i = ids.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [ids[i], ids[j]] = [ids[j], ids[i]]; }
    const r = rating(club);
    s.year = year; s.md = 0; s.fixtures = schedule(ids); s.obj = objective(club, t.league);
    s.budget = Math.round(value(r) * 1.4 * 10) / 10 + (s.carry || 0);
    s.carry = 0; s.scorers = {}; s.news = [`The board's target for ${year}-${String(year + 1).slice(2)}: ${s.obj.text.toLowerCase()}.`];
    save();
  }
  function table() {
    const T = new Map();
    D.teams.filter((t) => t.league === s.league).forEach((t) => T.set(t.id, { id: t.id, p: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, pts: 0, form: [] }));
    s.fixtures.forEach((md) => md.forEach((f) => {
      if (f.ga == null) return;
      const A = T.get(f.a), B = T.get(f.b);
      A.p++; B.p++; A.gf += f.ga; A.ga += f.gb; B.gf += f.gb; B.ga += f.ga;
      if (f.ga > f.gb) { A.w++; B.l++; A.pts += 3; A.form.push('W'); B.form.push('L'); }
      else if (f.ga < f.gb) { B.w++; A.l++; B.pts += 3; A.form.push('L'); B.form.push('W'); }
      else { A.d++; B.d++; A.pts++; B.pts++; A.form.push('D'); B.form.push('D'); }
    }));
    return [...T.values()].sort((a, b) => b.pts - a.pts || (b.gf - b.ga) - (a.gf - a.ga) || b.gf - a.gf || a.id.localeCompare(b.id));
  }
  function simFix(f) {
    const ra = rating(f.a) + 1.5, rb = rating(f.b);
    f.ga = poisson(1.4 * Math.exp((ra - rb) * 0.075));
    f.gb = poisson(1.15 * Math.exp((rb - ra) * 0.075));
  }
  const myFix = () => (s.fixtures[s.md] || []).find((f) => f.a === s.club || f.b === s.club);
  function finishMatchday() {
    (s.fixtures[s.md] || []).forEach((f) => { if (f.ga == null) simFix(f); });
    const f = myFix();
    if (f) {
      const me = f.a === s.club, gf = me ? f.ga : f.gb, ga = me ? f.gb : f.ga, opp = D.getTeam(me ? f.b : f.a);
      s.news.unshift(`Matchday ${s.md + 1}: ${gf > ga ? 'Win' : gf < ga ? 'Defeat' : 'Draw'} ${gf}-${ga} ${me ? 'v' : 'at'} ${opp.name}.`);
      develop(gf - ga);
    }
    s.md++;
    if (s.news.length > 8) s.news.length = 8;
    if (s.md >= s.fixtures.length) endSeason();
    save();
  }
  // squad development: young-in-form players grow a little, results move morale
  function develop(diff) {
    const t = D.getTeam(s.club);
    if (Math.random() < 0.35) {
      const i = Math.floor(Math.random() * t.players.length);
      const parts = t.players[i].split('|');
      const ovr = +parts[2];
      if (ovr < 86 && Math.random() < 0.6 + diff * 0.05) {
        parts[2] = String(ovr + 1);
        const ns = parts.join('|');
        s.moves.push({ s: t.players[i], from: s.club, to: '__gone' }, { s: ns, from: '__none', to: s.club });
        s.news.unshift(`${parts[0]} is improving — now rated ${ovr + 1}.`);
        applyMoves();
      }
    }
  }
  function endSeason() {
    const tb = table();
    const pos = tb.findIndex((r) => r.id === s.club) + 1;
    const ok = pos <= s.obj.pos;
    s.history.push({ year: s.year, pos, pts: tb[pos - 1].pts, champ: tb[0].id, ok });
    s.carry = Math.round(Math.max(0, s.budget * 0.5) * 10) / 10 + (ok ? 15 : 0);
    s.done = true;
    GF.TNT.event('career_season_end', { club: s.club, pos, ok });
  }

  // ---------- screens ----------
  C.menu = function () {
    s = GF.TNT.load(KEY, null);
    if (s && s.v === 1 && D.getTeam(s.club)) { applyMoves(); hub(); } else { s = null; applyMoves(); pickClub(); }
  };
  function pickClub() {
    const st = { home: 'mun', homeLeague: 'eng', homeKit: 'home' };
    const sc = UI.show(`
      <div class="topbar"><button class="btn small" id="bBack">‹ Back</button><div><h2 class="title">Career Mode</h2><p class="subtitle">Choose the club you will manage</p></div></div>
      <div class="center-col" style="width:min(780px,100%)"><div class="panel side" id="pick"></div>
      <div class="row" style="justify-content:center"><button class="btn primary" id="go" style="font-size:22px">Take the job ›</button></div></div>`);
    UI.teamPicker(sc.querySelector('#pick'), st, 'home', () => {}, { filter: (t) => t.league !== 'int', noKit: true });
    sc.querySelector('#bBack').onclick = UI.hub;
    sc.querySelector('#go').onclick = () => {
      const t = D.getTeam(st.home);
      s = { v: 1, club: t.id, league: t.league, moves: [], history: [], carry: 0 };
      newSeason(t.id, 2026);
      GF.TNT.event('career_start', { club: t.id });
      hub();
    };
  }
  function nm(id) { const t = D.getTeam(id); return t ? t.name : id; }
  function hub() {
    GF.Game.menuMode && GF.Game.menuMode();
    const t = D.getTeam(s.club);
    const tb = table();
    const pos = tb.findIndex((r) => r.id === s.club) + 1;
    const f = myFix();
    const season = `${s.year}-${String(s.year + 1).slice(2)}`;
    let center;
    if (s.done) {
      const h = s.history[s.history.length - 1];
      center = `<div class="cr-next done"><div class="cr-h">Season over</div><div class="cr-big">${ordinal(h.pos)} place • ${h.pts} pts</div><div class="subtitle">Champions: ${esc(nm(h.champ))} • Board target: ${esc(s.obj.text)} — ${h.ok ? '<b style="color:var(--teal)">met</b>' : '<b style="color:#ff5a6e">missed</b>'}</div>
        <div class="row" style="justify-content:center;margin-top:10px"><button class="btn primary" id="next">Start ${s.year + 1}-${String(s.year + 2).slice(2)} season ›</button></div></div>`;
    } else if (f) {
      const home = f.a === s.club, opp = D.getTeam(home ? f.b : f.a);
      center = `<div class="cr-next"><div class="cr-h">Matchday ${s.md + 1} of ${s.fixtures.length} • ${home ? 'Home' : 'Away'}</div>
        <div class="cr-vs"><span>${D.crestSVG(D.getTeam(f.a), 70)}<b>${esc(nm(f.a))}</b></span><em>VS</em><span>${D.crestSVG(D.getTeam(f.b), 70)}<b>${esc(nm(f.b))}</b></span></div>
        <div class="subtitle">${esc(opp.name)}: rating ${rating(opp.id)}, ${ordinal(tb.findIndex((r) => r.id === opp.id) + 1)} in the table</div>
        <div class="row" style="justify-content:center;margin-top:10px"><button class="btn primary" id="play" style="font-size:22px;padding:10px 26px">Play match ›</button><button class="btn" id="sim">Simulate</button></div></div>`;
    }
    const rows = tb.map((r, i) => `<tr class="${r.id === s.club ? 'me' : ''} ${i < 4 ? 'cl' : i >= tb.length - 3 ? 'rel' : ''}"><td>${i + 1}</td><td class="tn">${D.crestSVG(D.getTeam(r.id), 18)}${esc(nm(r.id))}</td><td>${r.p}</td><td>${r.w}</td><td>${r.d}</td><td>${r.l}</td><td>${r.gf - r.ga > 0 ? '+' : ''}${r.gf - r.ga}</td><td><b>${r.pts}</b></td><td class="fm">${r.form.slice(-5).map((x) => `<i class="${x}">${x}</i>`).join('')}</td></tr>`).join('');
    const sc = UI.show(`
      <div class="topbar"><button class="btn small" id="bBack">‹ Menu</button>
        <div class="ds-club"><span>${D.crestSVG(t, 56)}</span><div><h2 class="title">${esc(t.name)}</h2><p class="subtitle">Career • ${season} • ${esc(D.leagues.find((l) => l.id === s.league).name)} • ${ordinal(pos)}</p></div></div>
        <div class="spacer"></div><span class="coins money">${money(s.budget)}</span></div>
      <div class="cr-wrap">
        <div class="cr-left">
          ${center || ''}
          <div class="row cr-btns"><button class="btn" id="tm">Team management</button><button class="btn" id="tr">Transfers</button><button class="btn" id="fx">Fixtures</button>${!s.done ? '<button class="btn ghost" id="simall">Simulate to season end</button>' : ''}</div>
          <div class="panel cr-news"><h5>Club news</h5>${s.news.slice(0, 6).map((n) => `<div>${esc(n)}</div>`).join('')}
            <h5 style="margin-top:8px">Board target</h5><div>${esc(s.obj.text)} (currently ${ordinal(pos)})</div>
            ${s.history.length ? `<h5 style="margin-top:8px">History</h5>${s.history.map((h) => `<div>${h.year}-${String(h.year + 1).slice(2)}: ${ordinal(h.pos)}, ${h.pts} pts${h.pos === 1 ? ' 🏆' : ''}</div>`).join('')}` : ''}
            <div class="row" style="margin-top:10px"><button class="btn small ghost" id="quit">Leave the club</button></div></div>
        </div>
        <div class="panel cr-table"><table class="lg-table"><thead><tr><th>#</th><th class="tn">Club</th><th>P</th><th>W</th><th>D</th><th>L</th><th>GD</th><th>Pts</th><th>Form</th></tr></thead><tbody>${rows}</tbody></table></div>
      </div>`);
    sc.querySelector('#bBack').onclick = UI.hub;
    sc.querySelector('#tm').onclick = () => UI.tactics(s.club, hub);
    sc.querySelector('#tr').onclick = () => transfers();
    sc.querySelector('#fx').onclick = () => fixtures();
    const q = sc.querySelector('#quit');
    q.onclick = () => { if (q.dataset.sure) { s = null; GF.TNT.save(KEY, null); applyMoves(); pickClub(); return; } q.dataset.sure = 1; q.textContent = 'Click again to leave (ends this career)'; };
    const nx = sc.querySelector('#next'); if (nx) nx.onclick = () => { s.done = false; newSeason(s.club, s.year + 1); hub(); };
    const sm = sc.querySelector('#sim'); if (sm) sm.onclick = () => { finishMatchday(); hub(); };
    const sa = sc.querySelector('#simall'); if (sa) sa.onclick = () => { while (!s.done && s.md < s.fixtures.length) finishMatchday(); hub(); };
    const pl = sc.querySelector('#play'); if (pl) pl.onclick = () => GF.ADS.adBreak('between_matches', () => play(f));
  }
  function ordinal(n) { const v = n % 100; return n + (v >= 11 && v <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th'); }
  function play(f) {
    const home = D.getTeam(f.a), away = D.getTeam(f.b);
    const ak = UI.resolveKits(home, away, 'home', 'home');
    GF.Game.startMatch({
      home: { team: home, kit: 'home', lineup: f.a === s.club ? UI.getLineup(f.a) : UI.defaultLineup(home), human: f.a === s.club },
      away: { team: away, kit: ak, lineup: f.b === s.club ? UI.getLineup(f.b) : UI.defaultLineup(away), human: f.b === s.club },
      context: 'career',
      onResult: (res) => {
        f.ga = res.score[0]; f.gb = res.score[1];
        (res.events || []).forEach((e) => { if (e.type === 'goal' && !e.own && e.team === (f.a === s.club ? 0 : 1)) s.scorers[e.player] = (s.scorers[e.player] || 0) + 1; });
        finishMatchday();
      },
      continueTo: hub, quitTo: hub,
    });
  }
  function fixtures() {
    const sc = UI.show(`
      <div class="topbar"><button class="btn small" id="bBack">‹ Back</button><div><h2 class="title">Fixtures & results</h2><p class="subtitle">${esc(nm(s.club))}</p></div></div>
      <div class="panel cr-fix">${s.fixtures.map((md, i) => { const f = md.find((x) => x.a === s.club || x.b === s.club); if (!f) return ''; const me = f.a === s.club;
        const res = f.ga == null ? '<span class="subtitle">—</span>' : `<b class="${(me ? f.ga - f.gb : f.gb - f.ga) > 0 ? 'w' : f.ga === f.gb ? 'd' : 'l'}">${f.ga} - ${f.gb}</b>`;
        return `<div class="cr-fx ${i === s.md ? 'cur' : ''}"><span class="md">MD ${i + 1}</span><span class="tn">${D.crestSVG(D.getTeam(f.a), 18)}${esc(nm(f.a))}</span>${res}<span class="tn r">${esc(nm(f.b))}${D.crestSVG(D.getTeam(f.b), 18)}</span></div>`; }).join('')}
        ${Object.keys(s.scorers).length ? `<h5>Your scorers</h5>${Object.entries(s.scorers).sort((a, b) => b[1] - a[1]).map(([n, g]) => `<div>${esc(n)} — ${g}</div>`).join('')}` : ''}</div>`);
    sc.querySelector('#bBack').onclick = hub;
    setTimeout(() => { const cur = sc.querySelector('.cr-fx.cur'); if (cur) cur.scrollIntoView({ block: 'center' }); }, 0);
  }
  function transfers() {
    let tab = 'buy', pos = 'ALL', maxV = 999, q = '';
    const sc = UI.show(`
      <div class="topbar"><button class="btn small" id="bBack">‹ Back</button><div><h2 class="title">Transfers</h2><p class="subtitle" id="sub"></p></div><div class="spacer"></div><span class="coins money" id="bud"></span></div>
      <div class="row"><div class="chips"><button class="chip" data-tab="buy">Buy</button><button class="chip" data-tab="sell">Sell</button></div>
        <div class="chips" id="pf">${['ALL', 'GK', 'DF', 'MF', 'FW'].map((f) => `<button class="chip" data-p="${f}">${f}</button>`).join('')}</div>
        <div class="field"><input id="q" placeholder="Search name"></div><label class="subtitle"><input type="checkbox" id="aff"> Only players I can afford</label></div>
      <div class="panel ds-list" id="list" style="flex:1;margin-top:10px"></div>`);
    sc.querySelector('#bBack').onclick = hub;
    sc.querySelectorAll('[data-tab]').forEach((b) => (b.onclick = () => { tab = b.dataset.tab; render(); }));
    sc.querySelectorAll('[data-p]').forEach((b) => (b.onclick = () => { pos = b.dataset.p; render(); }));
    sc.querySelector('#q').oninput = (e) => { q = e.target.value.toLowerCase(); render(); };
    sc.querySelector('#aff').onchange = (e) => { maxV = e.target.checked ? s.budget : 999; render(); };
    const me = D.getTeam(s.club);
    function render() {
      sc.querySelector('#bud').textContent = money(s.budget);
      sc.querySelectorAll('[data-tab]').forEach((b) => b.classList.toggle('on', b.dataset.tab === tab));
      sc.querySelectorAll('[data-p]').forEach((b) => b.classList.toggle('on', b.dataset.p === pos));
      const list = sc.querySelector('#list');
      if (tab === 'buy') {
        sc.querySelector('#sub').textContent = `${me.players.length} in your squad • prices rise with rating`;
        const rows = [];
        D.clubs().forEach((t) => { if (t.id === s.club) return; t.players.forEach((str) => { const [n, p, o] = str.split('|'); if (pos !== 'ALL' && D.roleOf(p) !== pos) return; if (q && !n.toLowerCase().includes(q)) return; const v = value(+o) * 1.15; if (v > maxV) return; rows.push({ str, n, p, o: +o, t, v }); }); });
        rows.sort((a, b) => b.o - a.o);
        list.innerHTML = rows.slice(0, 150).map((r, i) => `<div class="ds-row tr-row"><span class="r-ovr ${r.o >= 75 ? 'gold' : r.o >= 65 ? 'silver' : 'bronze'}">${r.o}</span><span class="r-pos">${r.p}</span><span class="r-nm">${esc(r.n)}</span><span class="r-cl">${D.crestSVG(r.t, 18)}</span><span class="tr-v">${money(r.v)}</span><button class="btn small" data-i="${i}" ${r.v > s.budget || me.players.length >= 30 ? 'disabled' : ''}>Buy</button></div>`).join('') || '<p class="subtitle">No players match.</p>';
        list.querySelectorAll('[data-i]').forEach((b) => (b.onclick = () => {
          const r = rows[+b.dataset.i];
          if (r.v > s.budget) return;
          s.budget = Math.round((s.budget - r.v) * 10) / 10;
          s.moves.push({ s: r.str, from: r.t.id, to: s.club });
          s.news.unshift(`Signed ${r.n} from ${r.t.name} for ${money(r.v)}.`);
          applyMoves(); save(); render();
        }));
      } else {
        sc.querySelector('#sub').textContent = `${me.players.length} in your squad • keep at least 18`;
        const rows = me.players.map((str) => { const [n, p, o] = str.split('|'); return { str, n, p, o: +o, v: value(+o) * 0.9 }; }).filter((r) => (pos === 'ALL' || D.roleOf(r.p) === pos) && (!q || r.n.toLowerCase().includes(q))).sort((a, b) => b.o - a.o);
        list.innerHTML = rows.map((r, i) => `<div class="ds-row tr-row"><span class="r-ovr ${r.o >= 75 ? 'gold' : r.o >= 65 ? 'silver' : 'bronze'}">${r.o}</span><span class="r-pos">${r.p}</span><span class="r-nm">${esc(r.n)}</span><span class="tr-v">${money(r.v)}</span><button class="btn small" data-i="${i}" ${me.players.length <= 18 ? 'disabled' : ''}>Sell</button></div>`).join('');
        list.querySelectorAll('[data-i]').forEach((b) => (b.onclick = () => {
          const r = rows[+b.dataset.i];
          // a club in the same league or a richer one buys him
          const buyers = D.clubs().filter((t) => t.id !== s.club && Math.abs(rating(t.id) - r.o) < 6);
          const to = buyers.length ? buyers[Math.floor(Math.random() * buyers.length)] : D.clubs().find((t) => t.id !== s.club);
          s.budget = Math.round((s.budget + r.v) * 10) / 10;
          s.moves.push({ s: r.str, from: s.club, to: to.id });
          s.news.unshift(`Sold ${r.n} to ${to.name} for ${money(r.v)}.`);
          applyMoves(); save(); render();
        }));
      }
    }
    render();
  }
  GF.Career = C;
})(window.GF);
