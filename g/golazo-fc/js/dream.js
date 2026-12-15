/* Golazo FC — Dream Squad: collect player cards from packs, build a squad with chemistry,
   play Squad Clashes against CPU squads for coins. Saved in localStorage. */
(function (GF) {
  const { D, UI, M } = GF;
  const esc = UI.esc;
  const DS = {};
  const KEY = 'dream';
  let st = null;
  const save = () => GF.TNT.save(KEY, st);
  const A = () => GF.A || { click() {}, roar() {}, whistle() {} };
  const SKIN = ['#f1c27d', '#e0ac69', '#c68642', '#8d5524', '#ffdbac', '#a0673a'];
  const HAIR = ['#1b1b1b', '#3b2414', '#6b4423', '#c9a15b', '#2a1a10', '#111111', '#8a5a2b'];
  const fmt = (n) => Math.round(n).toLocaleString('en-US');

  // ---------- player pool ----------
  let POOL = null, NATION_OF = null;
  function pool() {
    if (POOL) return POOL;
    NATION_OF = new Map();
    D.nations().forEach((t) => t.players.forEach((s) => NATION_OF.set(s.split('|')[0], t.id)));
    const seen = new Set();
    POOL = [];
    D.clubs().forEach((t) => t.players.forEach((s) => { const n = s.split('|')[0]; if (seen.has(n)) return; seen.add(n); POOL.push({ s, t: t.id }); }));
    D.nations().forEach((t) => t.players.forEach((s) => { const n = s.split('|')[0]; if (seen.has(n)) return; seen.add(n); POOL.push({ s, t: t.id }); }));
    POOL.forEach((c) => (c.o = +c.s.split('|')[2]));
    return POOL;
  }
  const cache = new Map();
  function info(c) {
    const k = c.s + '@' + c.t;
    if (cache.has(k)) return cache.get(k);
    const p = D.parsePlayer(c.s, c.t);
    const team = D.getTeam(c.t);
    const nation = team && team.league === 'int' ? c.t : (NATION_OF || (pool(), NATION_OF)).get(p.name) || null;
    const tier = p.ovr >= 75 ? 'gold' : p.ovr >= 65 ? 'silver' : 'bronze';
    const rare = p.ovr >= 83 || D.hash(p.name) % 10 < 3;
    const r = { p, team, nation, league: team ? team.league : 'eng', tier, rare };
    cache.set(k, r);
    return r;
  }
  const value = (ovr) => Math.round(15 * Math.pow(1.235, ovr - 55) / 10) * 10 + 10;

  // ---------- cards (HTML) ----------
  function bust(p, team) {
    const kit = team ? team.home : { shirt: '#445', trim: '#fff' };
    const sk = SKIN[p.skin] || SKIN[0], hc = HAIR[p.hair] || HAIR[0];
    const hair = [
      `<path d="M31 37 Q32 18 50 18 Q68 18 69 37 Q62 27 50 28 Q38 27 31 37Z" fill="${hc}"/>`,
      `<path d="M32 36 Q33 21 50 21 Q67 21 68 36 Q60 29 50 29 Q40 29 32 36Z" fill="${hc}" opacity=".7"/>`,
      `<ellipse cx="50" cy="28" rx="23" ry="17" fill="${hc}"/>`,
      `<path d="M30 52 Q28 18 50 17 Q72 18 70 52 Q66 33 50 29 Q34 33 30 52Z" fill="${hc}"/>`,
      '',
      `<path d="M31 37 Q32 18 50 18 Q68 18 69 37 Q62 27 50 28 Q38 27 31 37Z" fill="${hc}"/><circle cx="50" cy="14" r="6" fill="${hc}"/>`,
      `<path d="M31 37 Q30 14 54 14 Q70 18 69 37 Q62 25 50 26 Q38 27 31 37Z" fill="${hc}"/>`,
    ][p.hs || 0];
    return `<svg class="bust" viewBox="0 0 100 100"><path d="M8 100 Q10 70 50 66 Q90 70 92 100Z" fill="${kit.shirt}"/><path d="M40 66 L50 78 L60 66" fill="none" stroke="${kit.trim}" stroke-width="4"/>
      <rect x="43" y="54" width="14" height="14" rx="4" fill="${sk}"/><ellipse cx="50" cy="40" rx="18" ry="21" fill="${sk}"/>${p.beard ? `<path d="M33 44 Q35 63 50 63 Q65 63 67 44 Q60 55 50 55 Q40 55 33 44Z" fill="${hc}"/>` : ''}${hair}</svg>`;
  }
  function cardHTML(c, opts = {}) {
    const I = info(c), p = I.p, a = p.attrs;
    const stats = p.pos === 'GK' ? [['DIV', a.gk + 1], ['HAN', a.gk - 2], ['KIC', Math.round((a.pas + a.gk) / 2) - 6], ['REF', a.gk + 2], ['SPD', a.pac], ['POS', a.gk - 1]]
      : [['PAC', a.pac], ['SHO', a.sho], ['PAS', a.pas], ['DRI', a.dri], ['DEF', a.def], ['PHY', a.phy]];
    const nat = I.nation ? D.getTeam(I.nation) : null;
    const nm = p.name.split(' ').pop();
    return `<div class="fut ${I.tier}${I.rare ? ' rare' : ''}${opts.small ? ' sm' : ''}${opts.cls ? ' ' + opts.cls : ''}" ${opts.attr || ''}>
      <div class="fut-top"><b>${p.ovr}</b><span>${p.pos}</span>${nat ? `<i class="fut-nat">${D.crestSVG(nat, 20)}</i>` : ''}${I.team && I.team.league !== 'int' ? `<i class="fut-club">${D.crestSVG(I.team, 20)}</i>` : ''}</div>
      ${bust(p, I.team)}
      <div class="fut-name">${esc(nm)}</div>
      ${opts.small ? '' : `<div class="fut-stats">${stats.map(([k, v]) => `<span><b>${Math.max(20, Math.min(99, v))}</b>${k}</span>`).join('')}</div>`}
      ${opts.chem != null ? `<div class="fut-chem">${'◆'.repeat(opts.chem)}${'◇'.repeat(3 - opts.chem)}</div>` : ''}
    </div>`;
  }
  DS.cardHTML = cardHTML;

  // ---------- packs ----------
  const PACKS = [
    { id: 'bronze', name: 'Bronze Pack', price: 750, n: 7, cls: 'bronze', desc: '7 players rated 55–64', buckets: [[55, 64, 1]] },
    { id: 'silver', name: 'Silver Pack', price: 2500, n: 7, cls: 'silver', desc: '7 players rated 65–74', buckets: [[65, 74, 1]] },
    { id: 'gold', name: 'Gold Pack', price: 7500, n: 8, cls: 'gold', desc: '8 players, 6 of them gold (75+)', buckets: [[75, 79, 0.62], [80, 82, 0.13], [83, 85, 0.035], [86, 99, 0.008], [65, 74, 0.207]] },
    { id: 'raregold', name: 'Rare Gold Pack', price: 15000, n: 8, cls: 'gold rare', desc: '8 gold players, at least one 82+', buckets: [[75, 79, 0.6], [80, 82, 0.28], [83, 85, 0.09], [86, 99, 0.03]], guarantee: [82, 1] },
    { id: 'premium', name: 'Elite Pack', price: 40000, n: 12, cls: 'gold rare ultimate', desc: '12 gold players, two of them 85+', buckets: [[75, 79, 0.45], [80, 82, 0.33], [83, 85, 0.16], [86, 99, 0.06]], guarantee: [85, 2] },
  ];
  function pickIn(lo, hi, rnd) {
    const P = pool().filter((c) => c.o >= lo && c.o <= hi);
    return P.length ? P[Math.floor(rnd() * P.length)] : pool()[Math.floor(rnd() * pool().length)];
  }
  function openPack(pk) {
    const rnd = Math.random;
    const out = [];
    for (let i = 0; i < pk.n; i++) {
      let r = rnd(), b = pk.buckets[0];
      for (const bk of pk.buckets) { if (r < bk[2]) { b = bk; break; } r -= bk[2]; }
      out.push(pickIn(b[0], b[1], rnd));
    }
    if (pk.guarantee) {
      const [min, k] = pk.guarantee;
      let have = out.filter((c) => c.o >= min).length;
      for (let i = out.length - 1; i >= 0 && have < k; i--) if (out[i].o < min) { out[i] = pickIn(min, 99, rnd); have++; }
    }
    if (pk.id === 'gold') { // make sure 6 of 8 are gold
      let g = out.filter((c) => c.o >= 75).length;
      for (let i = 0; i < out.length && g < 6; i++) if (out[i].o < 75) { out[i] = pickIn(75, 79, rnd); g++; }
    }
    return out.map((c) => ({ s: c.s, t: c.t }));
  }
  function addToClub(cards) {
    const res = [];
    cards.forEach((c) => {
      const dup = st.club.some((x) => x.s === c.s);
      if (dup) { const v = Math.round(value(+c.s.split('|')[2]) * 0.6); st.coins += v; res.push({ c, dup: true, v }); }
      else { const card = { u: st.nextU++, s: c.s, t: c.t }; st.club.push(card); res.push({ c: card, dup: false }); }
    });
    save();
    return res;
  }

  // ---------- chemistry ----------
  function chemistry(xiCards, formation) {
    const slots = D.formations[formation];
    const inf = xiCards.map((c) => (c ? info(c) : null));
    const count = (key) => { const m = new Map(); inf.forEach((I, i) => { if (!I || D.fit(I.p.pos, slots[i].r) < 0.85) return; const k = key(I); if (k) m.set(k, (m.get(k) || 0) + 1); }); return m; };
    const clubs = count((I) => (I.team && I.team.league !== 'int' ? I.team.id : null));
    const leagues = count((I) => (I.league !== 'int' ? I.league : null));
    const nats = count((I) => I.nation);
    const lvl = (n, steps) => (n >= steps[2] ? 3 : n >= steps[1] ? 2 : n >= steps[0] ? 1 : 0);
    const per = inf.map((I, i) => {
      if (!I) return 0;
      if (D.fit(I.p.pos, slots[i].r) < 0.85) return 0;
      let c = 0;
      if (I.team && I.team.league !== 'int') c += lvl(clubs.get(I.team.id) || 0, [2, 4, 7]);
      if (I.league !== 'int') c += lvl(leagues.get(I.league) || 0, [3, 5, 8]);
      if (I.nation) c += lvl(nats.get(I.nation) || 0, [2, 5, 8]);
      return Math.min(3, c);
    });
    return { per, total: per.reduce((s, v) => s + v, 0) };
  }
  function squadRating(xiCards) {
    const o = xiCards.filter(Boolean).map((c) => info(c).p.ovr);
    if (!o.length) return 0;
    const avg = o.reduce((s, v) => s + v, 0) / o.length;
    // like the familiar formula: players above the average pull the rating up
    const corr = o.reduce((s, v) => s + Math.max(0, v - avg), 0) / 11;
    return Math.min(99, Math.floor(avg + corr));
  }
  const byU = (u) => st.club.find((c) => c.u === u);
  const xiCards = () => st.squad.xi.map((u) => (u == null ? null : byU(u) || null));
  const benchCards = () => st.squad.bench.map((u) => (u == null ? null : byU(u) || null));

  function autoBuild(formation) {
    const slots = D.formations[formation];
    const avail = st.club.slice().sort((a, b) => info(b).p.ovr - info(a).p.ovr);
    const xi = new Array(11).fill(null);
    const order = slots.map((s, i) => i).sort((a, b) => (slots[a].r === 'GK' ? -1 : slots[b].r === 'GK' ? 1 : 0));
    const used = new Set();
    order.forEach((si) => {
      let best = null, bv = -1;
      avail.forEach((c) => { if (used.has(c.u)) return; const I = info(c); const v = I.p.ovr * D.fit(I.p.pos, slots[si].r); if (v > bv) { bv = v; best = c; } });
      if (best) { xi[si] = best.u; used.add(best.u); }
    });
    const bench = avail.filter((c) => !used.has(c.u)).slice(0, 7).map((c) => c.u);
    st.squad = { formation, xi, bench };
    save();
  }

  // ---------- starting a new club ----------
  const PALETTES = [
    { name: 'Volt', shirt: '#c8ff2e', shorts: '#0b1222', trim: '#0b1222' }, { name: 'Royal', shirt: '#1d4ed8', shorts: '#ffffff', trim: '#ffffff' },
    { name: 'Crimson', shirt: '#b91c1c', shorts: '#111111', trim: '#ffffff' }, { name: 'Teal', shirt: '#0d9488', shorts: '#0b1222', trim: '#facc15' },
    { name: 'Midnight', shirt: '#111827', shorts: '#111827', trim: '#f59e0b' }, { name: 'Sky', shirt: '#7dd3fc', shorts: '#ffffff', trim: '#0c4a6e' },
    { name: 'Tangerine', shirt: '#f97316', shorts: '#111111', trim: '#111111' }, { name: 'Violet', shirt: '#6d28d9', shorts: '#ffffff', trim: '#fde047' },
  ];
  const PATTERNS = ['plain', 'stripes', 'hoops', 'sash', 'band', 'halves'];
  function newClubScreen() {
    const s0 = { name: 'Golazo United', pal: 0, pat: 0 };
    const sc = UI.show(`
      <div class="topbar"><button class="btn small" id="bBack">‹ Back</button><div><h2 class="title">Dream Squad</h2><p class="subtitle">Build a club from player cards, then play Squad Clashes for coins</p></div></div>
      <div class="center-col panel" style="max-width:760px">
        <div class="ds-new">
          <div class="ds-kitprev" id="kp"></div>
          <div style="flex:1;display:flex;flex-direction:column;gap:12px">
            <div class="field"><label>Club name</label><input id="cn" maxlength="22" value="${esc(s0.name)}"></div>
            <div class="field"><label>Colours</label><div class="chips" id="pals">${PALETTES.map((p, i) => `<button class="chip sw" data-p="${i}" title="${p.name}" style="background:${p.shirt};border-color:${p.trim}"></button>`).join('')}</div></div>
            <div class="field"><label>Shirt design</label><div class="chips" id="pats">${PATTERNS.map((p, i) => `<button class="chip" data-t="${i}">${p}</button>`).join('')}</div></div>
            <p class="subtitle">You start with 5,000 coins and a starter pack of 23 players.</p>
            <button class="btn primary" id="go" style="font-size:22px">Open starter pack ›</button>
          </div>
        </div>
      </div>`);
    const kit = () => { const p = PALETTES[s0.pal]; return { shirt: p.shirt, shorts: p.shorts, socks: p.shirt, trim: p.trim, pattern: PATTERNS[s0.pat] }; };
    const draw = () => {
      sc.querySelector('#kp').innerHTML = D.kitSVG(kit(), 120);
      sc.querySelectorAll('[data-p]').forEach((b) => b.classList.toggle('on', +b.dataset.p === s0.pal));
      sc.querySelectorAll('[data-t]').forEach((b) => b.classList.toggle('on', +b.dataset.t === s0.pat));
    };
    sc.querySelectorAll('[data-p]').forEach((b) => (b.onclick = () => { s0.pal = +b.dataset.p; draw(); }));
    sc.querySelectorAll('[data-t]').forEach((b) => (b.onclick = () => { s0.pat = +b.dataset.t; draw(); }));
    sc.querySelector('#bBack').onclick = UI.hub;
    sc.querySelector('#go').onclick = () => {
      const name = (sc.querySelector('#cn').value || 'Golazo United').trim().slice(0, 22) || 'Golazo United';
      const k = kit();
      const words = name.toUpperCase().replace(/[^A-Z ]/g, '').split(/\s+/).filter(Boolean);
      const short = (words.length > 1 ? words.map((w) => w[0]).join('') : (words[0] || 'GOL')).slice(0, 3).padEnd(3, 'X');
      st = { v: 1, name, short, kit: k, coins: 5000, club: [], nextU: 1, squad: { formation: '4-3-3', xi: new Array(11).fill(null), bench: [] }, rec: { w: 0, d: 0, l: 0, gf: 0, ga: 0 }, week: 1, packs: 0, battles: null };
      // starter: a balanced squad, mostly bronze/silver with a couple of golds
      const rnd = Math.random, need = { GK: 2, DF: 7, MF: 7, FW: 5 };
      const cards = [];
      const roleOfS = (s) => D.roleOf(s.split('|')[1]);
      Object.entries(need).forEach(([role, n]) => {
        for (let i = 0; i < n; i++) {
          const lo = i === 0 && role !== 'GK' ? 72 : 60, hi = i === 0 && role !== 'GK' ? 77 : 72;
          const P = pool().filter((c) => c.o >= lo && c.o <= hi && roleOfS(c.s) === role && !cards.some((x) => x.s === c.s));
          cards.push(P[Math.floor(rnd() * P.length)]);
        }
      });
      // two more for a full 23
      for (let i = 0; i < 2; i++) cards.push(pickIn(64, 74, rnd));
      const res = addToClub(cards.map((c) => ({ s: c.s, t: c.t })));
      autoBuild('4-3-3');
      GF.TNT.event('dream_start', {});
      packReveal({ name: 'Starter Pack', cls: 'silver' }, res, hub);
    };
    draw();
  }

  // ---------- pack opening ----------
  function packReveal(pk, res, after) {
    const best = res.slice().sort((a, b) => +b.c.s.split('|')[2] - +a.c.s.split('|')[2])[0];
    const bi = info(best.c), bo = bi.p.ovr;
    const walk = bo >= 84;
    const flare = bo >= 86 ? 'walkout' : bo >= 83 ? 'blue' : bi.tier;
    const sc = UI.show(`<div class="pack-stage" id="ps"><div class="pack-beam ${flare}"></div>
      <div class="pack-pack ${pk.cls}" id="pp"><div class="pp-logo">GOLAZO<em>FC</em></div><div class="pp-name">${esc(pk.name)}</div><div class="pp-tap">Tap to open</div></div>
      <div class="pack-step" id="pst"></div><div class="pack-card" id="pc"></div>
      <button class="btn small ghost pack-skip" id="skip">Skip ›</button></div>`, 'pack-screen');
    const ps = sc.querySelector('#ps'), pst = sc.querySelector('#pst'), pc = sc.querySelector('#pc');
    let done = false, timers = [];
    const later = (ms, fn) => timers.push(setTimeout(fn, ms));
    const finish = () => { if (done) return; done = true; timers.forEach(clearTimeout); results(); };
    const open = () => {
      if (ps.classList.contains('opening')) return;
      ps.classList.add('opening');
      A().click();
      later(700, () => {
        ps.classList.add('lit');
        if (walk) {
          A().roar && A().roar(0.8, 3);
          const I = bi;
          const steps = [`<div class="pst-pos">${I.p.pos}</div>`,
            I.nation ? `<div class="pst-crest">${D.crestSVG(D.getTeam(I.nation), 120)}</div>` : `<div class="pst-pos sm">${esc(D.leagues.find((l) => l.id === I.league).name)}</div>`,
            I.team && I.team.league !== 'int' ? `<div class="pst-crest">${D.crestSVG(I.team, 120)}</div>` : `<div class="pst-pos">${I.p.ovr}</div>`];
          steps.forEach((h, i) => later(400 + i * 1000, () => { pst.innerHTML = h; pst.className = 'pack-step show'; }));
          later(400 + steps.length * 1000, () => { pst.className = 'pack-step'; pc.innerHTML = cardHTML(best.c); pc.className = 'pack-card show'; });
          later(400 + steps.length * 1000 + 2200, finish);
        } else {
          later(500, () => { pc.innerHTML = cardHTML(best.c); pc.className = 'pack-card show'; });
          later(2300, finish);
        }
      });
    };
    sc.querySelector('#pp').onclick = open;
    sc.querySelector('#skip').onclick = finish;
    later(1600, open);
    function results() {
      const sorted = res.slice().sort((a, b) => +b.c.s.split('|')[2] - +a.c.s.split('|')[2]);
      const coins = res.filter((r) => r.dup).reduce((s, r) => s + r.v, 0);
      const s2 = UI.show(`<div class="topbar"><div><h2 class="title">${esc(pk.name)}</h2><p class="subtitle">${res.length} items${coins ? ` • duplicates turned into ${fmt(coins)} coins` : ''}</p></div><div class="spacer"></div><button class="btn primary" id="ok">Send to club ›</button></div>
        <div class="card-grid">${sorted.map((r) => `<div class="cg-item">${cardHTML(r.c)}${r.dup ? `<span class="dup">DUPLICATE +${fmt(r.v)}</span>` : '<span class="new">NEW</span>'}</div>`).join('')}</div>`);
      s2.querySelector('#ok').onclick = after;
    }
  }

  // ---------- hub ----------
  function hub() {
    GF.Game.menuMode && GF.Game.menuMode();
    const xi = xiCards();
    const chem = chemistry(xi, st.squad.formation);
    const rating = squadRating(xi);
    const sc = UI.show(`
      <div class="topbar"><button class="btn small" id="bBack">‹ Menu</button>
        <div class="ds-club"><span class="ds-crest">${crest(56)}</span><div><h2 class="title">${esc(st.name)}</h2><p class="subtitle">Dream Squad • W${st.rec.w} D${st.rec.d} L${st.rec.l}</p></div></div>
        <div class="spacer"></div><span class="coins">${fmt(st.coins)}</span></div>
      <div class="hub ds-hub">
        <button class="tile big" id="tSquad"><div class="art art-ut"></div><span class="badge">Rating ${rating} • Chemistry ${chem.total}/33</span><h3>Squad</h3><p>Pick your eleven, formation and bench.</p>
          <div class="ds-preview">${xi.filter(Boolean).sort((a, b) => info(b).p.ovr - info(a).p.ovr).slice(0, 3).map((c) => cardHTML(c, { small: true })).join('')}</div></button>
        <button class="tile wide" id="tSB"><div class="art art-sb"></div><span class="badge">Earn coins</span><h3>Squad Clashes</h3><p>Play CPU squads from Beginner to Legendary.</p></button>
        <button class="tile" id="tStore"><div class="art art-store"></div><h3>Store</h3><p>Open packs.</p></button>
        <button class="tile" id="tClub"><div class="art art-club"></div><h3>Club</h3><p>${st.club.length} players • quick sell</p></button>
      </div>
      <div class="row" style="margin-top:10px;justify-content:space-between;color:var(--muted);font-size:13px"><span>Chemistry: players linked by club, league and nation, in their best positions, play better.</span><button class="btn small ghost" id="reset">Start over</button></div>`);
    sc.querySelector('#bBack').onclick = UI.hub;
    sc.querySelector('#tSquad').onclick = squadScreen;
    sc.querySelector('#tStore').onclick = store;
    sc.querySelector('#tClub').onclick = clubScreen;
    sc.querySelector('#tSB').onclick = battles;
    sc.querySelector('#reset').onclick = () => {
      if (sc.querySelector('#reset').dataset.sure) { st = null; GF.TNT.save(KEY, null); newClubScreen(); return; }
      sc.querySelector('#reset').dataset.sure = 1; sc.querySelector('#reset').textContent = 'Click again to delete your club';
    };
  }
  function crest(size) {
    return D.crestSVG({ crest: ['shield', st.kit.shirt, st.kit.trim, st.kit.shorts], short: st.short }, size);
  }

  // ---------- squad screen ----------
  function squadScreen() {
    let sel = null; // {type:'xi'|'bench', i}
    const sc = UI.show(`
      <div class="topbar"><button class="btn small" id="bBack">‹ Done</button><div><h2 class="title">Squad</h2><p class="subtitle" id="sub"></p></div><div class="spacer"></div>
        <div class="field"><select id="fForm">${D.formationNames.map((f) => `<option ${f === st.squad.formation ? 'selected' : ''}>${f}</option>`).join('')}</select></div>
        <button class="btn small" id="auto">Auto-build</button></div>
      <div class="ds-squad">
        <div class="ds-pitch" id="pitch"></div>
        <div class="ds-side"><div class="ds-side-h" id="sideH">Substitutes</div><div class="ds-list" id="side"></div></div>
      </div>`);
    sc.querySelector('#bBack').onclick = hub;
    sc.querySelector('#auto').onclick = () => { autoBuild(st.squad.formation); sel = null; render(); };
    sc.querySelector('#fForm').onchange = (e) => {
      // keep the same eleven, re-slot them
      const cards = xiCards().filter(Boolean);
      const slots = D.formations[e.target.value];
      const xi = new Array(11).fill(null); const avail = new Set(cards);
      slots.map((s, i) => i).sort((a, b) => (slots[a].r === 'GK' ? -1 : slots[b].r === 'GK' ? 1 : 0)).forEach((si) => {
        let best = null, bv = -1; avail.forEach((c) => { const v = info(c).p.ovr * D.fit(info(c).p.pos, slots[si].r); if (v > bv) { bv = v; best = c; } });
        if (best) { xi[si] = best.u; avail.delete(best); }
      });
      st.squad.formation = e.target.value; st.squad.xi = xi; save(); sel = null; render();
    };
    function place(u) {
      // put club card u into the selected slot (swapping if it is already in the squad)
      const sq = st.squad;
      const cur = sel.type === 'xi' ? sq.xi[sel.i] : sq.bench[sel.i];
      const xiIdx = sq.xi.indexOf(u), bIdx = sq.bench.indexOf(u);
      if (xiIdx >= 0) sq.xi[xiIdx] = cur ?? null;
      else if (bIdx >= 0) sq.bench[bIdx] = cur ?? null;
      if (sel.type === 'xi') sq.xi[sel.i] = u; else sq.bench[sel.i] = u;
      sq.bench = sq.bench.filter((x) => x != null);
      save(); sel = null; render();
    }
    function render() {
      const slots = D.formations[st.squad.formation];
      const xi = xiCards(), chem = chemistry(xi, st.squad.formation);
      sc.querySelector('#sub').textContent = `Rating ${squadRating(xi)} • Chemistry ${chem.total}/33 • tap a position, then pick a player`;
      const pitch = sc.querySelector('#pitch');
      pitch.innerHTML = '<div class="pm-box top"></div><div class="pm-box bot"></div><div class="pm-mid"></div>';
      slots.forEach((sl, i) => {
        const c = xi[i];
        const d = document.createElement('div');
        d.className = 'ds-slot' + (sel && sel.type === 'xi' && sel.i === i ? ' sel' : '');
        d.style.left = ((sl.v + 1) / 2) * 82 + 9 + '%';
        d.style.top = 90 - ((sl.u + 1) / 1.3) * 78 + '%';
        const fit = c ? D.fit(info(c).p.pos, sl.r) : 1;
        d.innerHTML = c ? cardHTML(c, { small: true, chem: chem.per[i], cls: fit < 0.85 ? 'oop' : '' }) + `<span class="slot-r">${sl.r}</span>` : `<div class="fut empty sm"><b>+</b></div><span class="slot-r">${sl.r}</span>`;
        d.onclick = () => { sel = { type: 'xi', i }; render(); };
        pitch.appendChild(d);
      });
      const side = sc.querySelector('#side'), head = sc.querySelector('#sideH');
      if (!sel) {
        head.textContent = 'Substitutes';
        const bench = benchCards();
        side.innerHTML = bench.map((c, i) => `<div class="ds-row" data-b="${i}">${c ? rowHTML(c) : ''}</div>`).join('') + (bench.length < 7 ? `<div class="ds-row add" data-b="${bench.length}">+ Add a substitute</div>` : '');
        side.querySelectorAll('[data-b]').forEach((r) => (r.onclick = () => { sel = { type: 'bench', i: +r.dataset.b }; render(); }));
      } else {
        const role = sel.type === 'xi' ? slots[sel.i].r : null;
        head.innerHTML = `${sel.type === 'xi' ? 'Choose a ' + role : 'Choose a substitute'} <button class="btn small ghost" id="cx">Cancel</button>`;
        head.querySelector('#cx').onclick = () => { sel = null; render(); };
        const inXI = new Set(st.squad.xi), inB = new Set(st.squad.bench);
        const list = st.club.slice().sort((a, b) => {
          const fa = role ? D.fit(info(a).p.pos, role) : 1, fb = role ? D.fit(info(b).p.pos, role) : 1;
          return fb * info(b).p.ovr - fa * info(a).p.ovr;
        });
        side.innerHTML = list.map((c) => `<div class="ds-row ${inXI.has(c.u) ? 'in' : inB.has(c.u) ? 'bn' : ''}" data-u="${c.u}">${rowHTML(c, role)}<span class="tag">${inXI.has(c.u) ? 'XI' : inB.has(c.u) ? 'SUB' : ''}</span></div>`).join('');
        side.querySelectorAll('[data-u]').forEach((r) => (r.onclick = () => place(+r.dataset.u)));
      }
    }
    render();
  }
  function rowHTML(c, role) {
    const I = info(c);
    const fit = role ? D.fit(I.p.pos, role) : 1;
    return `<span class="r-ovr ${I.tier}${I.rare ? ' rare' : ''}">${I.p.ovr}</span><span class="r-pos" ${fit < 0.85 ? 'style="color:#ff8a3d"' : ''}>${I.p.pos}</span><span class="r-nm">${esc(I.p.name)}</span><span class="r-cl">${I.team ? D.crestSVG(I.team, 18) : ''}</span>`;
  }

  // ---------- store ----------
  function store() {
    const sc = UI.show(`
      <div class="topbar"><button class="btn small" id="bBack">‹ Back</button><div><h2 class="title">Store</h2><p class="subtitle">Duplicates are turned into coins automatically</p></div><div class="spacer"></div><span class="coins">${fmt(st.coins)}</span></div>
      <div class="pack-shop">${PACKS.map((p, i) => `<button class="pack-buy" data-i="${i}" ${st.coins < p.price ? 'disabled' : ''}><div class="pack-pack mini ${p.cls}"><div class="pp-logo">GOLAZO<em>FC</em></div><div class="pp-name">${p.name}</div></div><div class="pb-desc">${p.desc}</div><div class="pb-price">${fmt(p.price)}</div></button>`).join('')}</div>
      <p class="subtitle" style="text-align:center">Win Squad Clashes or quick sell players to earn more coins.</p>`);
    sc.querySelector('#bBack').onclick = hub;
    sc.querySelectorAll('[data-i]').forEach((b) => (b.onclick = () => {
      const pk = PACKS[+b.dataset.i];
      if (st.coins < pk.price) return;
      st.coins -= pk.price; st.packs++;
      const res = addToClub(openPack(pk));
      GF.TNT.event('dream_pack', { pack: pk.id });
      packReveal(pk, res, store);
    }));
  }

  // ---------- club (collection + quick sell) ----------
  function clubScreen() {
    let filter = 'ALL', sel = null;
    const sc = UI.show(`
      <div class="topbar"><button class="btn small" id="bBack">‹ Back</button><div><h2 class="title">Club</h2><p class="subtitle" id="sub"></p></div><div class="spacer"></div><span class="coins" id="coins"></span></div>
      <div class="chips" id="flt">${['ALL', 'GK', 'DF', 'MF', 'FW'].map((f) => `<button class="chip" data-f="${f}">${f}</button>`).join('')}</div>
      <div class="ds-clubwrap"><div class="card-grid small" id="grid"></div><div class="ds-detail" id="det"></div></div>`);
    sc.querySelector('#bBack').onclick = hub;
    sc.querySelectorAll('[data-f]').forEach((b) => (b.onclick = () => { filter = b.dataset.f; render(); }));
    function render() {
      sc.querySelector('#sub').textContent = `${st.club.length} players`;
      sc.querySelector('#coins').textContent = fmt(st.coins);
      sc.querySelectorAll('[data-f]').forEach((b) => b.classList.toggle('on', b.dataset.f === filter));
      const list = st.club.filter((c) => filter === 'ALL' || D.roleOf(info(c).p.pos) === filter).sort((a, b) => info(b).p.ovr - info(a).p.ovr);
      const grid = sc.querySelector('#grid');
      grid.innerHTML = list.map((c) => `<div class="cg-item ${sel === c.u ? 'sel' : ''}" data-u="${c.u}">${cardHTML(c, { small: true })}</div>`).join('');
      grid.querySelectorAll('[data-u]').forEach((el) => (el.onclick = () => { sel = +el.dataset.u; render(); }));
      const det = sc.querySelector('#det');
      const c = sel != null ? byU(sel) : null;
      if (!c) { det.innerHTML = '<p class="subtitle">Pick a player to see their card.</p>'; return; }
      const inSquad = st.squad.xi.includes(c.u) || st.squad.bench.includes(c.u);
      const I = info(c);
      det.innerHTML = `${cardHTML(c)}<div class="ds-det-info"><div>${esc(I.p.name)}</div><div class="subtitle">${I.team ? esc(I.team.name) : ''}${I.nation && I.nation !== c.t ? ' • ' + esc(D.getTeam(I.nation).name) : ''}</div>
        <button class="btn" id="qs" ${inSquad || st.club.length <= 18 ? 'disabled' : ''}>Quick sell for ${fmt(value(I.p.ovr))}</button>${inSquad ? '<p class="subtitle">In your squad</p>' : st.club.length <= 18 ? '<p class="subtitle">Keep at least 18 players</p>' : ''}</div>`;
      const qs = det.querySelector('#qs');
      qs.onclick = () => { st.coins += value(I.p.ovr); st.club = st.club.filter((x) => x.u !== c.u); sel = null; save(); render(); };
    }
    render();
  }

  // ---------- Squad Clashes ----------
  const TIERS = [
    { name: 'Beginner', r: 66, diff: 1, mult: 1 }, { name: 'Professional', r: 73, diff: 2, mult: 1.4 },
    { name: 'World Class', r: 79, diff: 3, mult: 1.9 }, { name: 'Legendary', r: 84, diff: 4, mult: 2.6 },
  ];
  const OPP_NAMES = ['Riverside Rovers', 'Kingsport Athletic', 'Northgate City', 'Harbour Town', 'Old Mill United', 'Redcliffe FC', 'Stonebridge Wanderers', 'Lakeshore Albion', 'Eastfield Rangers', 'Westbrook Town', 'Highmoor Athletic', 'Ironvale United', 'Silverbay FC', 'Oakridge Celtic', 'Granite City', 'Thornbury Rovers'];
  function makeOpp(i, week) {
    const T = TIERS[i];
    let seed = (week * 977 + i * 131) >>> 0;
    const rnd = () => { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return (seed >>> 0) / 4294967296; };
    const name = OPP_NAMES[(week * 4 + i) % OPP_NAMES.length];
    const need = { GK: 2, DF: 6, MF: 6, FW: 4 };
    const mine = new Set(st.club.map((c) => c.s.split('|')[0]));
    const P = pool().filter((c) => !mine.has(c.s.split('|')[0]));
    const players = [];
    Object.entries(need).forEach(([role, n]) => {
      const cand = P.filter((c) => Math.abs(c.o - T.r) <= 3 && D.roleOf(c.s.split('|')[1]) === role);
      for (let k = 0; k < n; k++) { const c = cand[Math.floor(rnd() * cand.length)]; if (c && !players.includes(c.s)) players.push(c.s); }
    });
    const pal = PALETTES[Math.floor(rnd() * PALETTES.length)], pal2 = PALETTES[Math.floor(rnd() * PALETTES.length)];
    const words = name.split(' ');
    const short = (words[0].slice(0, 2) + (words[1] || 'X')[0]).toUpperCase();
    return {
      id: 'sb' + week + '_' + i, name, short, league: 'eng', tier: i,
      crest: [rnd() < 0.5 ? 'circle' : 'shield', pal.shirt, pal.trim, pal.shorts],
      home: { shirt: pal.shirt, shorts: pal.shorts, socks: pal.shirt, trim: pal.trim, pattern: PATTERNS[Math.floor(rnd() * PATTERNS.length)] },
      away: { shirt: pal2.shirt === pal.shirt ? '#f5f5f5' : pal2.shirt, shorts: pal2.shorts, socks: pal2.shirt, trim: pal2.trim, pattern: 'plain' },
      gk: { shirt: '#2E7D32', shorts: '#2E7D32', socks: '#2E7D32', trim: '#111111', pattern: 'plain' },
      formation: ['4-3-3', '4-2-3-1', '4-4-2', '3-5-2'][Math.floor(rnd() * 4)], players,
    };
  }
  function battles() {
    const opps = TIERS.map((_, i) => makeOpp(i, st.week));
    const sc = UI.show(`
      <div class="topbar"><button class="btn small" id="bBack">‹ Back</button><div><h2 class="title">Squad Clashes</h2><p class="subtitle">Week ${st.week} • new opponents after every match</p></div><div class="spacer"></div><span class="coins">${fmt(st.coins)}</span></div>
      <div class="sb-grid">${opps.map((o, i) => {
        const r = D.teamRatings(o).ovr, T = TIERS[i];
        return `<button class="sb-opp t${i}" data-i="${i}"><span class="sb-tier">${T.name}</span><span class="sb-crest">${D.crestSVG(o, 72)}</span><span class="sb-name">${esc(o.name)}</span><span class="sb-r">Rating ${r}</span><span class="sb-rew">Win: ${fmt(800 * T.mult)}+ coins</span></button>`;
      }).join('')}</div>
      <p class="subtitle" style="text-align:center">Difficulty rises with each tier. Win by more for a bonus.</p>`);
    sc.querySelector('#bBack').onclick = hub;
    sc.querySelectorAll('[data-i]').forEach((b) => (b.onclick = () => play(opps[+b.dataset.i], +b.dataset.i)));
  }
  function myTeam() {
    const xi = xiCards(), bench = benchCards().filter(Boolean);
    return {
      id: 'dream', name: st.name, short: st.short, league: 'eng', crest: ['shield', st.kit.shirt, st.kit.trim, st.kit.shorts],
      home: Object.assign({ socks: st.kit.shirt }, st.kit), away: { shirt: '#f5f5f5', shorts: st.kit.shirt, socks: '#f5f5f5', trim: st.kit.shirt, pattern: 'plain' },
      gk: { shirt: '#111111', shorts: '#111111', socks: '#111111', trim: st.kit.shirt, pattern: 'plain' },
      formation: st.squad.formation, players: [...xi, ...bench].filter(Boolean).map((c) => c.s),
    };
  }
  function myLineup() {
    const xi = xiCards(), bench = benchCards().filter(Boolean);
    const chem = chemistry(xi, st.squad.formation);
    const used = new Set();
    const mk = (c, ch) => {
      const p = Object.assign({}, info(c).p);
      p.attrs = Object.assign({}, p.attrs);
      const boost = ch == null ? 0 : ch === 0 ? -3 : (ch - 1) * 1.5;
      if (boost) Object.keys(p.attrs).forEach((k) => { if (k !== 'gk' || p.pos === 'GK') p.attrs[k] = M.clamp(Math.round(p.attrs[k] + boost), 20, 99); });
      if (!p.num || used.has(p.num)) { let n = 2; while (used.has(n)) n++; p.num = n; }
      used.add(p.num);
      return p;
    };
    const xiP = xi.map((c, i) => mk(c, chem.per[i]));
    const benchP = bench.map((c) => mk(c, null));
    const field = xiP.filter((p) => p.pos !== 'GK');
    const best = (f) => field.slice().sort((a, b) => f(b) - f(a))[0];
    return { formation: st.squad.formation, xi: xiP, bench: benchP, tactics: { style: 1, width: 0.5, depth: 0.5 },
      takers: { captain: best((p) => p.ovr).name, pen: best((p) => p.attrs.sho).name, fk: best((p) => p.attrs.sho + p.attrs.pas).name, corner: best((p) => p.attrs.pas).name } };
  }
  function play(opp, tierIdx) {
    if (xiCards().some((c) => !c)) { squadScreen(); return; }
    const T = TIERS[tierIdx];
    const me = myTeam();
    const ak = UI.resolveKits(me, opp, 'home', 'home');
    GF.TNT.event('dream_battle', { tier: T.name });
    GF.Game.startMatch({
      home: { team: me, kit: 'home', lineup: myLineup(), human: true },
      away: { team: opp, kit: ak, lineup: UI.defaultLineup(opp), human: false },
      context: 'dream', difficulty: T.diff,
      onResult: (res) => {
        const [gf, ga] = res.score;
        const win = gf > ga, draw = gf === ga;
        const coins = Math.round((win ? 800 + Math.min(4, gf - ga) * 150 : draw ? 350 : 150) * T.mult + gf * 40);
        st.coins += coins; st.week++;
        st.rec[win ? 'w' : draw ? 'd' : 'l']++; st.rec.gf += gf; st.rec.ga += ga;
        st.lastReward = coins;
        save();
        GF.E.toast(GF.Game.match, `+${fmt(coins)} COINS`, 'big', 4);
      },
      continueTo: () => { hub(); },
      quitTo: () => { hub(); },
    });
  }

  DS.menu = function () {
    st = GF.TNT.load(KEY, null);
    if (!st || !st.club || st.v !== 1) newClubScreen(); else hub();
  };
  DS.hub = () => (st ? hub() : DS.menu());
  GF.DS = DS;
})(window.GF);
