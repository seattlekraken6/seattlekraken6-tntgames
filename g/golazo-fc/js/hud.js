/* Golazo FC — in-match HUD (DOM scorebug + 2D canvas overlay) */
(function (GF) {
  const { R, E, M, IN, D } = GF;
  const H = {};
  let cv, cx, toastEls = new Map();
  const $ = (id) => document.getElementById(id);

  H.init = function (canvas) { cv = canvas; cx = cv.getContext('2d'); };
  H.show = function (m) {
    $('hud').classList.remove('hidden');
    const [h, a] = m.teams;
    $('sbHome').querySelector('.sb-name').textContent = h.short;
    $('sbAway').querySelector('.sb-name').textContent = a.short;
    $('sbHome').querySelector('.sb-kit').style.background = h.kit.out.shirt;
    $('sbAway').querySelector('.sb-kit').style.background = a.kit.out.shirt;
    $('scorebug').classList.toggle('hidden', m.training);
    toastEls.forEach((el) => el.remove()); toastEls.clear();
    H.resetPresentation();
  };
  // ---------- broadcast presentation ----------
  const P = { goal: null, evN: 0, toastSeen: new WeakSet(), l3Until: 0, l3Key: '', statClock: 0, statIdx: 0, statUntil: 0, prevState: '', sheetFor: null };
  const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  function showL3(html, cls, secs, key) {
    const el = $('lower3');
    if (P.l3Key === key) return;
    P.l3Key = key;
    el.className = 'show ' + (cls || '');
    el.innerHTML = html;
    P.l3Until = performance.now() + secs * 1000;
  }
  function hideL3() { const el = $('lower3'); if (el.classList.contains('show')) { el.classList.remove('show'); el.classList.add('out'); } P.l3Key = ''; }
  function wipe() { const w = $('wipe'); w.classList.remove('run'); void w.offsetWidth; w.classList.add('run'); }
  function scoreLine(m) { const [h, a] = m.teams; return `<span class="l3-sc"><i style="background:${h.kit.out.shirt}"></i>${esc(h.short)} <b>${h.score}</b><span>–</span><b>${a.score}</b> ${esc(a.short)}<i style="background:${a.kit.out.shirt}"></i></span>`; }
  function fullName(p) { return p && p.data ? p.data.name : ''; }
  function teamSheet(m) {
    const col = (t) => {
      const xi = t.players.slice().sort((a, b) => a.slot - b.slot);
      const rows = xi.map((p) => `<li><span class="n">${p.num}</span><span class="nm">${esc(p.data.name)}</span><span class="ps">${esc(p.slotRole)}</span><span class="ov">${p.data.ovr}</span></li>`).join('');
      const rgb = t.kit.out.shirtRgb || [0, 0, 0], light = rgb[0] * 0.3 + rgb[1] * 0.59 + rgb[2] * 0.11 > 0.62;
      return `<div class="ts-col"><div class="ts-head${light ? ' light' : ''}" style="--k:${t.kit.out.shirt};--k2:${t.kit.out.trim || t.kit.out.shorts}"><span class="ts-crest">${D.crestSVG ? D.crestSVG(t.team, 44) : ''}</span><div><div class="ts-name">${esc(t.name)}</div><div class="ts-form">${esc(t.formation)} • OVR ${D.teamRatings ? D.teamRatings(t.team).ovr : ''}</div></div></div><ol>${rows}</ol></div>`;
    };
    return `<div class="ts-title">STARTING LINEUPS</div><div class="ts-grid">${col(m.teams[0])}<div class="ts-vs">VS</div>${col(m.teams[1])}</div><div class="ts-skip">Press ${label('pass')} to kick off</div>`;
  }
  function present(m) {
    const now = performance.now();
    // team sheet during the pre-match intro
    const sheet = $('teamsheet');
    if (m.state === 'intro' && m.teamSheet && m.stateT > 0.4) {
      if (P.sheetFor !== m) { sheet.innerHTML = teamSheet(m); P.sheetFor = m; }
      sheet.classList.remove('hidden');
    } else sheet.classList.add('hidden');
    // replay wipes
    if ((m.state === 'replay') !== (P.prevState === 'replay') && P.prevState) wipe();
    P.prevState = m.state;
    // goal banner
    if (m.lastGoal && m.lastGoal !== P.goal && m.state === 'goal' && !m.training && m.stateT > 1.1 && m.lastGoal.min) {
      P.goal = m.lastGoal;
      const g = m.lastGoal, t = m.teams[g.team];
      const who = g.own ? (g.scorer ? fullName(g.scorer) + ' (OG)' : 'Own goal') : fullName(g.scorer);
      const sub = `${g.min}'${g.assist ? ` &nbsp;•&nbsp; Assist: ${esc(g.assist.data.name)}` : ''}`;
      showL3(`<div class="l3-tag" style="--k:${t.kit.out.shirt}">GOAL</div><div class="l3-main"><div class="l3-name">${esc(who)}</div><div class="l3-sub">${sub}</div></div>${scoreLine(m)}`, 'goal', 5.5, 'g' + m.events.length);
    }
    // cards and substitutions from toasts
    for (const t of m.toasts) {
      if (P.toastSeen.has(t)) continue;
      P.toastSeen.add(t);
      if (t.kind === 'yellow' || t.kind === 'red') {
        const name = t.text.split(/ — |— /).pop().replace(' is sent off!', '');
        const second = /Second yellow/.test(t.text);
        showL3(`<div class="l3-card ${t.kind}${second ? ' second' : ''}"></div><div class="l3-main"><div class="l3-name">${esc(name)}</div><div class="l3-sub">${second ? 'Second yellow — sent off' : t.kind === 'red' ? 'Red card — sent off' : 'Yellow card'} &nbsp;•&nbsp; ${E.minute(m)}'</div></div>`, 'card', 3.4, 'c' + now);
      } else if (/^SUB /.test(t.text)) {
        const mm = t.text.match(/^SUB (\S+): (.+) ⇄ (.+)$/);
        if (mm) showL3(`<div class="l3-tag sub">SUB</div><div class="l3-main"><div class="l3-sub2"><span class="in">▲</span> ${esc(mm[2])} &nbsp; <span class="out">▼</span> ${esc(mm[3])}</div><div class="l3-sub">${esc(mm[1])} &nbsp;•&nbsp; ${E.minute(m)}'</div></div>`, 'sub', 3.2, 's' + now);
      }
    }
    // live stats at dead balls (every ~15 game minutes)
    const sp = m.sp;
    if (m.state === 'setpiece' && sp && (sp.type === 'throwin' || sp.type === 'goalkick') && !m.training && !m.pens && m.clock - P.statClock > 900 && m.clock > 600 && now > P.l3Until) {
      P.statClock = m.clock;
      const [h, a] = m.teams;
      const tp = (h.stats.poss + a.stats.poss) || 1;
      const kinds = [
        ['POSSESSION', Math.round(h.stats.poss / tp * 100) + '%', Math.round(a.stats.poss / tp * 100) + '%', h.stats.poss / tp],
        ['SHOTS (ON TARGET)', `${h.stats.shots} (${h.stats.onT})`, `${a.stats.shots} (${a.stats.onT})`, (h.stats.shots + 0.5) / (h.stats.shots + a.stats.shots + 1)],
        ['PASS ACCURACY', Math.round(h.stats.passOk / Math.max(1, h.stats.passes) * 100) + '%', Math.round(a.stats.passOk / Math.max(1, a.stats.passes) * 100) + '%', 0.5],
        ['EXPECTED GOALS', h.stats.xg.toFixed(1), a.stats.xg.toFixed(1), (h.stats.xg + 0.1) / (h.stats.xg + a.stats.xg + 0.2)],
        ['CORNERS', String(h.stats.corners), String(a.stats.corners), (h.stats.corners + 0.5) / (h.stats.corners + a.stats.corners + 1)],
      ];
      const k = kinds[P.statIdx++ % kinds.length];
      const sb = $('statbar');
      sb.innerHTML = `<div class="st-t">${k[0]}</div><div class="st-row"><span class="st-team"><i style="background:${h.kit.out.shirt}"></i>${esc(h.short)}</span><b>${k[1]}</b><div class="st-bar"><span style="width:${Math.round(k[3] * 100)}%;background:${h.kit.out.shirt}"></span><span style="background:${a.kit.out.shirt}"></span></div><b>${k[2]}</b><span class="st-team">${esc(a.short)}<i style="background:${a.kit.out.shirt}"></i></span></div>`;
      sb.className = 'show';
      P.statUntil = now + 4200;
    }
    if (P.statUntil && now > P.statUntil) { $('statbar').className = 'out'; P.statUntil = 0; }
    if (P.l3Key && (now > P.l3Until || m.state === 'replay' && P.l3Key[0] !== 'g')) hideL3();
  }
  H.resetPresentation = function () { P.goal = null; P.statClock = 0; P.statIdx = 0; P.prevState = ''; P.sheetFor = null; hideL3(); $('statbar').className = ''; $('lower3').className = ''; };
  H.hide = function () { $('hud').classList.add('hidden'); cx && cx.clearRect(0, 0, cv.width, cv.height); };

  function label(btn) {
    const dev = IN.lastDevice;
    const K = { pass: 'J', shoot: 'K', lob: 'L', through: 'I', switch: 'Q', sprint: 'Shift', finesse: 'E', chip: 'R', skill: 'F' };
    const P = { pass: 'A', shoot: 'B', lob: 'X', through: 'Y', switch: 'LB', sprint: 'RT', finesse: 'RB', chip: 'LT', skill: 'RS' };
    const T = { pass: 'PASS', shoot: 'SHOOT', lob: 'LOB', through: 'THRU', switch: 'SWITCH', sprint: 'SPRINT', finesse: '—', chip: '—', skill: 'SKILL' };
    return `<b>${(dev === 'gamepad' ? P : dev === 'touch' ? T : K)[btn]}</b>`;
  }
  H.label = label;

  H.update = function (m) {
    const [h, a] = m.teams;
    $('sbHS').textContent = h.score; $('sbAS').textContent = a.score;
    $('sbClock').textContent = m.pens ? 'PENS' : E.clockText(m);
    const add = $('sbAdded');
    if (m.addedShown && m.added > 0 && !m.pens) { add.classList.remove('hidden'); add.textContent = '+' + m.added; } else add.classList.add('hidden');
    // toasts
    const box = $('toasts');
    const live = new Set(m.toasts);
    toastEls.forEach((el, t) => { if (!live.has(t)) { el.remove(); toastEls.delete(t); } });
    m.toasts.filter((t) => t.kind !== 'yellow' && t.kind !== 'red' && !/^SUB /.test(t.text) && !(t.kind === 'big' && t.text === 'GOAL!' && !m.training)).slice(-3).forEach((t) => {
      if (!toastEls.has(t)) { const el = document.createElement('div'); el.className = 'toast ' + t.kind; el.textContent = t.text; box.appendChild(el); toastEls.set(t, el); }
    });
    // shootout
    const pb = $('pensBar');
    if (m.pens) {
      pb.classList.remove('hidden');
      const dots = (arr) => { let s = ''; for (let i = 0; i < Math.max(5, arr.length); i++) s += `<span class="pd ${arr[i] === true ? 'g' : arr[i] === false ? 'm' : ''}"></span>`; return s; };
      pb.innerHTML = `<span>${h.short}</span><span>${dots(m.pens.kicks[0])}</span><span>${a.short}</span><span>${dots(m.pens.kicks[1])}</span>`;
    } else pb.classList.add('hidden');
    const tb = $('trainBar');
    if (m.fkc) { tb.classList.remove('hidden'); tb.textContent = `FREE KICK ${Math.min(m.fkc.n, m.fkc.total)}/${m.fkc.total}  •  SCORE ${m.fkc.score}`; }
    else if (m.mode === 'training') { tb.classList.remove('hidden'); tb.textContent = 'PRACTICE ARENA'; }
    else tb.classList.add('hidden');
    present(m);
    // context hint
    const hint = $('hint');
    let txt = '';
    const sp = m.sp, ht = m.teams.find((t) => t.human);
    if (m.state === 'replay') txt = `REPLAY — press ${label('pass')} to skip`;
    else if (m.state === 'goal' && ht && m.lastGoal && m.lastGoal.team === ht.ti && m.celebrator && !m.celebChosen) txt = `Celebrate: ${label('pass')} ${label('lob')} ${label('through')} ${label('shoot')}`;
    else if (m.state === 'intro' && ht && !m.teamSheet) txt = `Press ${label('pass')} to start`;
    else if (m.state === 'setpiece' && sp && ht && sp.team === ht.ti && sp.t > sp.ready) {
      if (sp.type === 'penalty') txt = `Aim with direction • hold ${label('shoot')} for power, release to shoot`;
      else if (sp.type === 'freekick' && sp.direct) txt = `Aim with direction • hold ${label('shoot')} to shoot • ${label('pass')} pass • ${label('lob')} cross`;
      else if (sp.type === 'corner') txt = `Move the target • ${label('lob')} cross • ${label('pass')} short corner`;
      else if (sp.type === 'throwin') txt = `${label('pass')} short throw • ${label('lob')} long throw`;
      else if (sp.type === 'goalkick') txt = `${label('pass')} short • ${label('lob')} long kick`;
      else if (sp.type === 'kickoff') txt = `${label('pass')} to kick off`;
      else txt = `${label('pass')} pass • ${label('lob')} lob • ${label('through')} through ball`;
    } else if (m.state === 'setpiece' && sp && sp.type === 'penalty' && ht && sp.team !== ht.ti) txt = 'Hold left / right to choose your dive';
    else if (m.mode === 'training' && m.time < 8) txt = `Shoot ${label('shoot')} • Finesse ${label('finesse')}+${label('shoot')} • Chip ${label('chip')}+${label('shoot')} • Skill ${label('skill')}`;
    if (txt) { hint.classList.remove('hidden'); if (hint._t !== txt) { hint.innerHTML = txt; hint._t = txt; } } else hint.classList.add('hidden');
  };

  // ---------- canvas overlay ----------
  H.draw = function (m, view) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const W = cv.clientWidth, Hh = cv.clientHeight;
    if (cv.width !== Math.floor(W * dpr) || cv.height !== Math.floor(Hh * dpr)) { cv.width = Math.floor(W * dpr); cv.height = Math.floor(Hh * dpr); }
    cx.setTransform(dpr, 0, 0, dpr, 0, 0);
    cx.clearRect(0, 0, W, Hh);
    if (!m) return;
    const live = m.state !== 'replay' && m.state !== 'halftime' && m.state !== 'fulltime' && m.state !== 'break';
    const behindCam = m.state === 'setpiece' && m.sp && (m.sp.type === 'penalty' || (m.sp.type === 'freekick' && m.sp.direct));
    if (live) {
      m.teams.forEach((t) => {
        if (!t.human || !t.ctrl || t.ctrl.off || (behindCam && !(t.chargeView))) return;
        const p = t.ctrl;
        const s = behindCam ? { x: W / 2, y: Hh - 70 } : R.project(p.x, 2.35 * (p.height || 1), p.z);
        if (!s) return;
        cx.font = '700 13px "Barlow Condensed", Arial, sans-serif';
        cx.textAlign = 'center';
        const name = `${p.num} ${p.data.short.toUpperCase()}`;
        const tw = cx.measureText(name).width + 12;
        cx.fillStyle = 'rgba(8,14,28,0.78)';
        roundRect(s.x - tw / 2, s.y - 26, tw, 17, 4); cx.fill();
        cx.fillStyle = '#fff'; cx.fillText(name, s.x, s.y - 13);
        // stamina
        cx.fillStyle = 'rgba(0,0,0,0.5)'; cx.fillRect(s.x - 22, s.y - 7, 44, 4);
        const st = p.stamina / 100;
        cx.fillStyle = st > 0.6 ? '#19e3b1' : st > 0.35 ? '#ffd23a' : '#ff3d57';
        cx.fillRect(s.x - 22, s.y - 7, 44 * st, 4);
        // timed finishing feedback
        if (t.timedFx && m.time - t.timedFx.t < 1.1) {
          const g = t.timedFx.kind === 'green';
          cx.font = '800 12px "Barlow Condensed", Arial, sans-serif';
          const txt = g ? 'TIMED FINISH' : 'POORLY TIMED';
          const w2 = cx.measureText(txt).width + 12;
          cx.fillStyle = g ? '#19e3b1' : '#ff3d57';
          roundRect(s.x - w2 / 2, s.y - 46, w2, 16, 4); cx.fill();
          cx.fillStyle = '#0b1222'; cx.fillText(txt, s.x, s.y - 34);
        }
        // power bar
        const ch = t.charge || t.chargeView;
        if (ch) {
          const max = 1.0;
          const f = Math.min(1, ch.t / max);
          const by = s.y + 2;
          cx.fillStyle = 'rgba(0,0,0,0.55)'; roundRect(s.x - 34, by, 68, 9, 4); cx.fill();
          const g = cx.createLinearGradient(s.x - 34, 0, s.x + 34, 0);
          g.addColorStop(0, '#19e3b1'); g.addColorStop(0.65, '#c8ff2e'); g.addColorStop(0.85, '#ffd23a'); g.addColorStop(1, '#ff3d57');
          cx.fillStyle = g; roundRect(s.x - 33, by + 1, 66 * f, 7, 3); cx.fill();
        }
      });
      // set piece aim reticle
      const sp = m.sp, ht = m.teams.find((t) => t.human);
      if (m.state === 'setpiece' && sp && ht && sp.team === ht.ti && (sp.type === 'penalty' || (sp.type === 'freekick' && sp.direct))) {
        const gx = E.oppGoalX(m, sp.team);
        const s = R.project(gx, sp.aim.y, sp.aim.z);
        if (s) {
          cx.strokeStyle = '#c8ff2e'; cx.lineWidth = 3;
          cx.beginPath(); cx.arc(s.x, s.y, 13, 0, Math.PI * 2); cx.stroke();
          cx.beginPath(); cx.moveTo(s.x - 20, s.y); cx.lineTo(s.x - 8, s.y); cx.moveTo(s.x + 8, s.y); cx.lineTo(s.x + 20, s.y);
          cx.moveTo(s.x, s.y - 20); cx.lineTo(s.x, s.y - 8); cx.moveTo(s.x, s.y + 8); cx.lineTo(s.x, s.y + 20); cx.stroke();
        }
        // curved path preview (first part)
        if (sp.type === 'freekick') {
          const b = m.ball, t = m.teams[sp.team];
          const spin = (sp.aim.z - b.z > 0 ? -1 : 1) * t.dir * 1.25;
          const v = E.solveThrough({ x: b.x, y: 0.11, z: b.z }, gx, sp.aim.y, sp.aim.z, 23, spin);
          const path = E.predict({ x: b.x, y: 0.11, z: b.z, vx: v.vx, vy: v.vy, vz: v.vz, spin }, 0.42, 1 / 30);
          cx.fillStyle = 'rgba(200,255,46,0.85)';
          path.forEach((q, i) => { if (i % 2) return; const ps = R.project(q.x, q.y, q.z); if (ps) { cx.beginPath(); cx.arc(ps.x, ps.y, 3, 0, Math.PI * 2); cx.fill(); } });
        }
      }
    }
    if (m.state !== 'replay' && m.state !== 'intro' && !m.training && !behindCam && !(m.state === 'goal' && m.stateT > 0.8)) { drawRadar(m, W, Hh); drawMentality(m, W, Hh); }
  };
  function roundRect(x, y, w, h, r) {
    cx.beginPath(); cx.moveTo(x + r, y); cx.arcTo(x + w, y, x + w, y + h, r); cx.arcTo(x + w, y + h, x, y + h, r); cx.arcTo(x, y + h, x, y, r); cx.arcTo(x, y, x + w, y, r); cx.closePath();
  }
  function drawMentality(m, W, Hh) {
    const t = m.teams.find((x) => x.human);
    if (!t || W < 700 || !document.getElementById('touch').classList.contains('hidden')) return;
    const x0 = 16, y0 = Hh - 58, n = 5, w = 26;
    cx.fillStyle = 'rgba(8,14,28,0.78)'; roundRect(x0 - 8, y0 - 22, n * (w + 4) + 12, 52, 6); cx.fill();
    cx.font = '700 11px "Barlow Condensed", Arial, sans-serif'; cx.textAlign = 'left';
    cx.fillStyle = '#aab4c8'; cx.fillText('MENTALITY  •  ' + GF.E.MENT[t.mentality].toUpperCase(), x0, y0 - 8);
    for (let i = 0; i < n; i++) {
      const on = i === t.mentality;
      cx.fillStyle = on ? (i < 2 ? '#3db7ff' : i > 2 ? '#ff5a6e' : '#c8ff2e') : 'rgba(255,255,255,0.14)';
      roundRect(x0 + i * (w + 4), y0, w, 16, 3); cx.fill();
      cx.fillStyle = on ? '#0b1222' : '#8f9ab0'; cx.textAlign = 'center'; cx.fillText(String(i + 1), x0 + i * (w + 4) + w / 2, y0 + 12);
    }
    cx.textAlign = 'left';
  }
  function drawRadar(m, W, Hh) {
    const rw = Math.min(230, W * 0.32), rh = rw * 68 / 105;
    const touch = !document.getElementById('touch').classList.contains('hidden');
    const x0 = (W - rw) / 2, y0 = touch ? 10 + (W < 700 ? 44 : 0) : Hh - rh - 12;
    cx.fillStyle = 'rgba(10,40,20,0.55)'; roundRect(x0 - 4, y0 - 4, rw + 8, rh + 8, 6); cx.fill();
    cx.strokeStyle = 'rgba(255,255,255,0.35)'; cx.lineWidth = 1;
    cx.strokeRect(x0, y0, rw, rh);
    cx.beginPath(); cx.moveTo(x0 + rw / 2, y0); cx.lineTo(x0 + rw / 2, y0 + rh); cx.stroke();
    cx.beginPath(); cx.arc(x0 + rw / 2, y0 + rh / 2, rw * 9.15 / 105, 0, Math.PI * 2); cx.stroke();
    const bw = rw * 16.5 / 105, bh = rh * 40.3 / 68;
    cx.strokeRect(x0, y0 + (rh - bh) / 2, bw, bh); cx.strokeRect(x0 + rw - bw, y0 + (rh - bh) / 2, bw, bh);
    const px = (x) => x0 + (x + 52.5) / 105 * rw, pz = (z) => y0 + (z + 34) / 68 * rh;
    m.players.forEach((p) => {
      if (p.off) return;
      const t = m.teams[p.team];
      cx.fillStyle = p.gk ? t.kit.gk.shirt : t.kit.out.shirt;
      cx.strokeStyle = 'rgba(0,0,0,0.6)';
      cx.beginPath(); cx.arc(px(p.x), pz(p.z), p.ctrl && t.human ? 4.6 : 3.4, 0, Math.PI * 2); cx.fill(); cx.stroke();
      if (p.ctrl && t.human) { cx.strokeStyle = '#c8ff2e'; cx.lineWidth = 2; cx.beginPath(); cx.arc(px(p.x), pz(p.z), 7, 0, Math.PI * 2); cx.stroke(); cx.lineWidth = 1; }
    });
    cx.fillStyle = '#fff';
    cx.beginPath(); cx.arc(px(m.ball.x), pz(m.ball.z), 2.6, 0, Math.PI * 2); cx.fill();
  }
  GF.HUD = H;
})(window.GF);
