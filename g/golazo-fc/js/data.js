/* Golazo FC — leagues, teams, squads, formations.
   Squads are based on the 2025-26 season and can be edited here.
   Player format: "Name|POS|OVR|style|number"  style: s=speed f=finisher p=playmaker d=ball-winner b=physical t=technical */
(function (GF) {
  const D = {};
  const K = (shirt, shorts, socks, trim, pattern) => ({ shirt, shorts, socks, trim: trim || shorts, pattern: pattern || 'plain' });

  D.leagues = [
    { id: 'eng', name: 'English League' },
    { id: 'esp', name: 'Spanish League' },
    { id: 'ita', name: 'Italian League' },
    { id: 'ger', name: 'German League' },
    { id: 'fra', name: 'French League' },
    { id: 'int', name: 'Global Cup 2026' },
  ];
  // 2026-27 club squads + 2026 World Cup squads (generated into js/teams.js)
  D.teams = GF.TEAMS_DATA || [];
  D.wcGroups = GF.WC_GROUPS || {};
  D.clubs = () => D.teams.filter((t) => t.league !== 'int');
  D.nations = () => D.teams.filter((t) => t.league === 'int');

  // formations: slot role + normalized position (u: -1 own goal .. 1 opp goal, v: -1..1 across)
  const F = (slots) => slots.map(([r, u, v]) => ({ r, u, v }));
  D.formations = {
    '4-3-3': F([['GK', -0.96, 0], ['RB', -0.6, 0.72], ['CB', -0.68, 0.24], ['CB', -0.68, -0.24], ['LB', -0.6, -0.72], ['CDM', -0.42, 0], ['CM', -0.22, 0.38], ['CM', -0.22, -0.38], ['LW', 0.12, -0.72], ['ST', 0.2, 0], ['RW', 0.12, 0.72]]),
    '4-2-3-1': F([['GK', -0.96, 0], ['RB', -0.6, 0.72], ['CB', -0.68, 0.24], ['CB', -0.68, -0.24], ['LB', -0.6, -0.72], ['CDM', -0.4, 0.22], ['CDM', -0.4, -0.22], ['CAM', -0.08, 0], ['LW', 0.02, -0.68], ['ST', 0.2, 0], ['RW', 0.02, 0.68]]),
    '4-4-2': F([['GK', -0.96, 0], ['RB', -0.6, 0.72], ['CB', -0.68, 0.24], ['CB', -0.68, -0.24], ['LB', -0.6, -0.72], ['RM', -0.22, 0.72], ['CM', -0.32, 0.2], ['CM', -0.32, -0.2], ['LM', -0.22, -0.72], ['ST', 0.18, -0.18], ['ST', 0.18, 0.18]]),
    '3-5-2': F([['GK', -0.96, 0], ['CB', -0.66, 0.4], ['CB', -0.7, 0], ['CB', -0.66, -0.4], ['RM', -0.25, 0.8], ['CM', -0.28, 0.3], ['CDM', -0.42, 0], ['CM', -0.28, -0.3], ['LM', -0.25, -0.8], ['ST', 0.18, -0.18], ['ST', 0.18, 0.18]]),
    '3-4-3': F([['GK', -0.96, 0], ['CB', -0.66, 0.4], ['CB', -0.7, 0], ['CB', -0.66, -0.4], ['RM', -0.28, 0.78], ['CDM', -0.38, 0.18], ['CAM', -0.3, -0.18], ['LM', -0.28, -0.78], ['LW', 0.1, -0.6], ['ST', 0.2, 0], ['RW', 0.1, 0.6]]),
    '3-4-2-1': F([['GK', -0.96, 0], ['CB', -0.66, 0.4], ['CB', -0.7, 0], ['CB', -0.66, -0.4], ['RM', -0.28, 0.78], ['CM', -0.38, 0.18], ['CM', -0.38, -0.18], ['LM', -0.28, -0.78], ['CAM', -0.02, 0.3], ['CAM', -0.02, -0.3], ['ST', 0.2, 0]]),
    '4-1-2-1-2': F([['GK', -0.96, 0], ['RB', -0.6, 0.7], ['CB', -0.68, 0.24], ['CB', -0.68, -0.24], ['LB', -0.6, -0.7], ['CDM', -0.44, 0], ['CM', -0.26, 0.34], ['CM', -0.26, -0.34], ['CAM', -0.06, 0], ['ST', 0.18, -0.16], ['ST', 0.18, 0.16]]),
    '5-3-2': F([['GK', -0.96, 0], ['RB', -0.55, 0.8], ['CB', -0.68, 0.36], ['CB', -0.72, 0], ['CB', -0.68, -0.36], ['LB', -0.55, -0.8], ['CM', -0.3, 0.32], ['CDM', -0.4, 0], ['CM', -0.3, -0.32], ['ST', 0.16, -0.16], ['ST', 0.16, 0.16]]),
  };
  D.formationNames = Object.keys(D.formations);

  // how well a player's natural position fits a slot (1 = perfect)
  const GROUP = { GK: 'G', CB: 'D', LB: 'FL', RB: 'FR', LWB: 'FL', RWB: 'FR', CDM: 'DM', CM: 'M', CAM: 'AM', LM: 'WL', RM: 'WR', LW: 'WL', RW: 'WR', ST: 'S', CF: 'S' };
  const FIT = {
    G: { G: 1 }, D: { D: 1, DM: 0.8, FL: 0.8, FR: 0.8 }, FL: { FL: 1, FR: 0.85, WL: 0.82, D: 0.8 }, FR: { FR: 1, FL: 0.85, WR: 0.82, D: 0.8 },
    DM: { DM: 1, M: 0.92, D: 0.82 }, M: { M: 1, DM: 0.92, AM: 0.92 }, AM: { AM: 1, M: 0.92, S: 0.85, WL: 0.85, WR: 0.85 },
    WL: { WL: 1, WR: 0.9, AM: 0.85, S: 0.82, FL: 0.75 }, WR: { WR: 1, WL: 0.9, AM: 0.85, S: 0.82, FR: 0.75 }, S: { S: 1, AM: 0.85, WL: 0.82, WR: 0.82 },
  };
  D.fit = (playerPos, slotPos) => {
    const a = GROUP[playerPos] || 'M', b = GROUP[slotPos] || 'M';
    return (FIT[b] && FIT[b][a]) || (a === 'G' || b === 'G' ? 0.1 : 0.6);
  };
  D.roleOf = (pos) => (pos === 'GK' ? 'GK' : ['CB', 'LB', 'RB', 'LWB', 'RWB'].includes(pos) ? 'DF' : ['ST', 'CF', 'LW', 'RW'].includes(pos) ? 'FW' : 'MF');

  function hash(s) {
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }
  D.hash = hash;
  const BASE = {
    GK: [-30, -55, -20, -40, -50, -15], CB: [-12, -35, -18, -20, 2, 0], LB: [0, -25, -8, -8, -4, -8], RB: [0, -25, -8, -8, -4, -8],
    CDM: [-15, -18, -4, -8, 0, 0], CM: [-12, -10, 1, -3, -12, -8], CAM: [-8, -4, 1, 1, -40, -20], LM: [3, -8, -4, 0, -35, -18], RM: [3, -8, -4, 0, -35, -18],
    LW: [4, -6, -6, 1, -45, -20], RW: [4, -6, -6, 1, -45, -20], ST: [-2, 1, -12, -5, -50, -6], CF: [-4, 0, -6, -2, -50, -10],
  };
  const STYLE = { s: [8, 0, 0, 3, 0, -3], f: [0, 6, 0, 0, 0, 2], p: [-2, 0, 7, 2, 0, -2], d: [0, 0, 0, 0, 5, 3], b: [-3, 2, -2, -3, 2, 8], t: [2, 0, 2, 7, 0, -4] };
  D.parsePlayer = function (str, teamId) {
    const [name, pos, ovrS, style, numS] = str.split('|');
    const ovr = +ovrS;
    const h = hash(name + teamId);
    const base = BASE[pos] || BASE.CM, st = STYLE[style] || [0, 0, 0, 0, 0, 0];
    const keys = ['pac', 'sho', 'pas', 'dri', 'def', 'phy'];
    const a = {};
    keys.forEach((k, i) => {
      const j = ((h >> (i * 4)) & 7) - 3;
      a[k] = Math.max(25, Math.min(97, ovr + base[i] + st[i] + j));
    });
    if (pos === 'GK') { a.gk = ovr; a.pac = Math.max(40, a.pac); }
    else a.gk = 20;
    const last = name.split(' ').slice(-1)[0];
    return { name, short: name.length > 14 ? last : name, pos, ovr, attrs: a, num: numS ? +numS : 0, style: style || '', skin: h % 6, hair: (h >>> 8) % 7, height: 0.95 + ((h >>> 12) % 10) / 100, hs: (h >>> 16) % 7, beard: ((h >>> 20) % 5) === 0, sleeve: ((h >>> 23) % 4) === 0 };
  };

  D.getTeam = (id) => D.teams.find((t) => t.id === id);
  D.squad = function (team) {
    if (!team._squad) {
      team._squad = team.players.map((s) => D.parsePlayer(s, team.id));
      const used = new Set(team._squad.map((p) => p.num).filter(Boolean));
      let n = 30;
      team._squad.forEach((p) => { if (!p.num) { while (used.has(n)) n++; p.num = n; used.add(n); } });
    }
    return team._squad;
  };
  // pick best XI for a formation; returns { xi:[player...] in slot order, bench:[...] }
  D.autoLineup = function (team, formation) {
    const squad = D.squad(team).slice();
    const slots = D.formations[formation];
    const xi = new Array(slots.length).fill(null);
    // greedy: assign slots in order of scarcity (GK first)
    const order = slots.map((s, i) => i).sort((a, b) => (slots[a].r === 'GK' ? -1 : slots[b].r === 'GK' ? 1 : 0));
    const avail = new Set(squad);
    order.forEach((si) => {
      let best = null, bv = -1;
      avail.forEach((p) => {
        const v = p.ovr * D.fit(p.pos, slots[si].r);
        if (v > bv) { bv = v; best = p; }
      });
      xi[si] = best; avail.delete(best);
    });
    return { xi, bench: [...avail].sort((a, b) => b.ovr - a.ovr) };
  };
  D.teamRatings = function (team) {
    const { xi } = D.autoLineup(team, team.formation);
    const avg = (arr) => Math.round(arr.reduce((s, p) => s + p.ovr, 0) / Math.max(1, arr.length));
    const att = xi.filter((p) => ['ST', 'CF', 'LW', 'RW', 'CAM', 'LM', 'RM'].includes(p.pos));
    const mid = xi.filter((p) => ['CM', 'CDM', 'CAM', 'LM', 'RM'].includes(p.pos));
    const def = xi.filter((p) => ['CB', 'LB', 'RB', 'GK', 'CDM'].includes(p.pos));
    const all = avg(xi);
    return { ovr: all, att: avg(att.length ? att : xi), mid: avg(mid.length ? mid : xi), def: avg(def.length ? def : xi) };
  };

  // crest as SVG string (original designs)
  D.crestSVG = function (team, size = 64) {
    const [shape, c1, c2, c3] = team.crest;
    const t = team.short;
    let body;
    if (shape === 'circle')
      body = `<circle cx="32" cy="32" r="29" fill="${c1}" stroke="${c2}" stroke-width="5"/><circle cx="32" cy="32" r="20" fill="none" stroke="${c3}" stroke-width="2"/>`;
    else
      body = `<path d="M8 6 H56 V30 C56 46 44 55 32 60 C20 55 8 46 8 30 Z" fill="${c1}" stroke="${c2}" stroke-width="4"/><path d="M8 22 H56" stroke="${c3}" stroke-width="3"/>`;
    const lum = parseInt(c1.slice(1, 3), 16) * 0.3 + parseInt(c1.slice(3, 5), 16) * 0.59 + parseInt(c1.slice(5, 7), 16) * 0.11;
    const txt = lum > 150 ? '#111' : '#fff';
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="${size}" height="${size}">${body}<text x="32" y="${shape === 'circle' ? 37 : 42}" font-family="Arial Black,Arial,sans-serif" font-weight="900" font-size="${t.length > 2 ? 14 : 17}" text-anchor="middle" fill="${txt}">${t}</text></svg>`;
  };
  D.kitSVG = function (kit, size = 56) {
    const stripes = kit.pattern === 'stripes' ? [12, 22, 32, 42].map((x) => `<rect x="${x}" y="8" width="5" height="40" fill="${kit.trim}"/>`).join('') :
      kit.pattern === 'hoops' ? [16, 28, 40].map((y) => `<rect x="8" y="${y}" width="40" height="5" fill="${kit.trim}"/>`).join('') :
      kit.pattern === 'band' ? `<rect x="10" y="22" width="36" height="8" fill="${kit.trim}"/>` :
      kit.pattern === 'sash' ? `<path d="M12 8 L20 8 L46 44 L38 48 Z" fill="${kit.trim}"/>` :
      kit.pattern === 'pinstripe' ? [14, 20, 26, 32, 38, 44].map((x) => `<rect x="${x}" y="8" width="1.5" height="40" fill="${kit.trim}"/>`).join('') :
      kit.pattern === 'halves' ? `<rect x="28" y="0" width="28" height="56" fill="${kit.trim}"/>` :
      kit.pattern === 'checks' ? [0, 1, 2, 3, 4, 5].map((r) => [0, 1, 2, 3, 4, 5].map((c) => ((r + c) % 2 ? `<rect x="${c * 9.4}" y="${r * 9.4}" width="9.4" height="9.4" fill="${kit.trim}"/>` : '')).join('')).join('') : '';
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 56 64" width="${size}" height="${size * 1.14}"><defs><clipPath id="sh"><path d="M14 4 L22 2 Q28 7 34 2 L42 4 L54 14 L47 24 L42 20 L42 50 L14 50 L14 20 L9 24 L2 14 Z"/></clipPath></defs><g clip-path="url(#sh)"><rect width="56" height="56" fill="${kit.shirt}"/>${stripes}</g><path d="M14 4 L22 2 Q28 7 34 2 L42 4 L54 14 L47 24 L42 20 L42 50 L14 50 L14 20 L9 24 L2 14 Z" fill="none" stroke="rgba(0,0,0,.35)" stroke-width="1.5"/><rect x="14" y="51" width="28" height="11" rx="2" fill="${kit.shorts}" stroke="rgba(0,0,0,.3)"/></svg>`;
  };
  GF.D = D;
})(window.GF);
