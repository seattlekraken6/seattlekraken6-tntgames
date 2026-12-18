/* Golazo FC — match engine: physics, possession, kicks, rules, set pieces, flow */
(function (GF) {
  const { M, D, S, A, IN } = GF;
  const PL = 52.5, PW = 34, GW = 3.66, GH = 2.44, BR = 0.11, G = 9.81;
  const ROLL = 2.6, DRAG = 0.0065, MAGNUS = 0.16;
  const E = {};
  E.C = { PL, PW, GW, GH, BR };
  E.DIFF = [
    { name: 'Amateur', passErr: 0.11, shotErr: 1.7, gk: -14, tackle: 0.45, speed: 0.9, decision: 0.5, noise: 1.3, press: 0.65, react: 0.12 },
    { name: 'Semi-Pro', passErr: 0.075, shotErr: 1.35, gk: -7, tackle: 0.75, speed: 0.95, decision: 0.38, noise: 0.95, press: 0.8, react: 0.06 },
    { name: 'Pro', passErr: 0.05, shotErr: 1.0, gk: 0, tackle: 1.05, speed: 1.0, decision: 0.28, noise: 0.6, press: 1.0, react: 0 },
    { name: 'World Class', passErr: 0.035, shotErr: 0.85, gk: 4, tackle: 1.35, speed: 1.03, decision: 0.2, noise: 0.35, press: 1.12, react: -0.03 },
    { name: 'Legendary', passErr: 0.022, shotErr: 0.72, gk: 8, tackle: 1.7, speed: 1.06, decision: 0.14, noise: 0.18, press: 1.25, react: -0.05 },
  ];
  E.uOf = (t, x) => (x * t.dir) / PL;
  E.vOf = (t, z) => (z * t.dir) / PW;
  E.xOf = (t, u) => u * PL * t.dir;
  E.zOf = (t, v) => v * PW * t.dir;

  // ======================= creation =======================
  E.create = function (cfg) {
    const m = {
      cfg, players: [], teams: [], time: 0, clock: 0, period: 1, state: 'intro', stateT: 0,
      timeScale: 45 / cfg.halfLen, events: [], toasts: [], stoppage: 0, added: 0, addedShown: false,
      ball: { x: 0, y: BR, z: 0, vx: 0, vy: 0, vz: 0, spin: 0, owner: null, held: null, lastTouch: null, pass: null, offside: null, rollX: 0, rollZ: 0, shotId: 0, shot: null },
      possTeam: 0, possT: [0, 0], cam: { x: 0, y: 30, z: 60, tx: 0, ty: 0, tz: 0, fov: 38, mode: cfg.camera || 'broadcast' },
      replay: { buf: [], acc: 0 }, crowdBounce: 0, excite: 0, paused: false, advantage: null, kickoffTeam: 0, firstKickoff: 0,
      pendingSubs: [], pens: null, mode: cfg.mode || 'match', training: cfg.mode === 'training' || cfg.mode === 'freekick', fkc: null,
    };
    m.ballView = m.ball;
    [0, 1].forEach((ti) => setupTeam(m, ti));
    m.kickoffTeam = Math.random() < 0.5 ? 0 : 1;
    m.firstKickoff = m.kickoffTeam;
    m.diffIdx = cfg.difficulty;
    m.diff = E.DIFF[cfg.difficulty];
    if (m.training) setupTraining(m);
    else { startSetPiece(m, 'kickoff', m.kickoffTeam, { x: 0, z: 0 }); m.state = 'intro'; m.stateT = 0; if (!cfg.demo && (cfg.mode || 'match') === 'match') { m.introLen = 7; m.teamSheet = true; } }
    return m;
  };

  function setupTeam(m, ti) {
    const c = m.cfg, side = ti === 0 ? c.home : c.away;
    const lu = side.lineup;
    const kitSrc = side.team[side.kit];
    const t = {
      ti, team: side.team, name: side.team.name, short: side.team.short, human: side.human, dir: ti === 0 ? 1 : -1,
      formation: lu.formation, slots: D.formations[lu.formation], tactics: lu.tactics || { style: 1, width: 0.5, depth: 0.5 },
      takers: lu.takers || {}, bench: lu.bench.slice(), subsLeft: 5, score: 0, players: [], ctrl: null, charge: null, buffered: null, mentality: 2, windup: null,
      stats: { poss: 0, shots: 0, onT: 0, xg: 0, passes: 0, passOk: 0, fouls: 0, yellow: 0, red: 0, corners: 0, offsides: 0, saves: 0, tackles: 0 },
      kit: { out: S.prepareKit(Object.assign({ teamKey: side.team.id }, kitSrc), false), gk: S.prepareKit(Object.assign({ teamKey: side.team.id }, side.team.gk), true) }, thinkT: 0, pens: [],
    };
    m.teams[ti] = t;
    lu.xi.forEach((data, i) => {
      if (m.cfg.mode === 'training' && ti === 1 && i > 0) return;
      if (m.cfg.mode === 'freekick' && ti === 0 && i > 0 && !['ST', 'CF', 'CAM', 'LW', 'RW'].includes(t.slots[i].r) && i !== 9) return;
      addPlayer(m, t, data, i);
    });
  }
  function addPlayer(m, t, data, slot) {
    const isGK = t.slots[slot].r === 'GK';
    const p = {
      id: m.players.length, team: t.ti, data, a: data.attrs, slot, slotRole: t.slots[slot].r, role: D.roleOf(t.slots[slot].r), gk: isGK, gloves: isGK,
      x: 0, z: 0, vx: 0, vz: 0, y: 0, face: t.dir > 0 ? Math.PI / 2 : -Math.PI / 2, speed: 0, phase: Math.random() * 6, anim: null,
      stamina: 100, fatigue: 0, cool: 0, stun: 0, down: 0, slide: null, skill: null, want: { x: 0, z: 0, spd: 0 }, tx: 0, tz: 0,
      skin: S.skinCols[data.skin], hair: S.hairCols[data.hair], num: data.num, height: data.height, look: { hs: data.hs || 0, beard: !!data.beard, sleeve: !!data.sleeve, name: (data.short || data.name || '').split(' ').pop() }, yellow: 0, off: false, injured: false,
      dive: null, gkHold: 0, holdT: 0, decideT: 0, plan: null, run: null, lastAct: 0,
      st: { goals: 0, assists: 0, shots: 0, onT: 0, passes: 0, passOk: 0, tackles: 0, tackleWon: 0, saves: 0, fouls: 0, inter: 0, conceded: 0, mins: 0 },
    };
    m.players.push(p);
    t.players.push(p);
    return p;
  }

  // ======================= helpers =======================
  E.teamOf = (m, p) => m.teams[p.team];
  E.opp = (m, ti) => m.teams[1 - ti];
  E.active = (t) => t.players.filter((p) => !p.off);
  E.gkOf = (t) => t.players.find((p) => p.gk && !p.off);
  function maxSpeed(m, p, sprint) {
    const a = p.a;
    let s = sprint ? 5.4 + a.pac * 0.045 : 4.4 + a.pac * 0.014;
    s *= 0.8 + 0.2 * (p.stamina / 100);
    if (p.injured) s *= 0.8;
    const t = m.teams[p.team];
    if (!t.human && m.cfg.home.human !== m.cfg.away.human) s *= m.diff.speed;
    if (m.ball.owner === p) s *= sprint ? 0.9 + a.dri * 0.0006 : 0.97;
    if (p.gk) s *= 0.92;
    return s;
  }
  E.maxSpeed = maxSpeed;
  E.dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  function ownGoalX(m, ti) { return -m.teams[ti].dir * PL; }
  E.ownGoalX = ownGoalX;
  E.oppGoalX = (m, ti) => m.teams[ti].dir * PL;
  function setAnim(p, type, dur, extra) { p.anim = Object.assign({ type, t: 0, dur }, extra || {}); }
  E.setAnim = setAnim;
  function toast(m, text, kind, dur = 2.2) { m.toasts.push({ text, kind: kind || '', t: 0, dur }); }
  E.toast = toast;
  function evt(m, type, data) {
    const ev = Object.assign({ type, min: E.minute(m) }, data || {});
    m.events.push(ev);
    if (m.cfg.onEvent) m.cfg.onEvent(ev, m);
  }
  E.minute = function (m) { return Math.floor(m.clock / 60) + 1; };
  E.clockText = function (m) {
    const lim = [0, 45, 90, 105, 120][Math.min(4, m.period)] * 60;
    const c = Math.floor(m.clock);
    if (m.period <= 4 && c >= lim) {
      const over = c - lim;
      return `${lim / 60}+${Math.floor(over / 60) + 1}'`;
    }
    const mm = Math.floor(c / 60), ss = c % 60;
    return `${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
  };

  // ======================= ball physics =======================
  function stepBall(b, dt) {
    const air = b.y > BR + 0.02 || b.vy > 0.3;
    if (air) {
      const sp = Math.hypot(b.vx, b.vy, b.vz), k = DRAG * sp * dt;
      b.vx -= b.vx * k; b.vy -= b.vy * k; b.vz -= b.vz * k;
      b.vy -= G * dt;
      if (b.spin) {
        const hs = Math.hypot(b.vx, b.vz);
        if (hs > 0.5) {
          const a = b.spin * MAGNUS * hs * dt, vx = b.vx, vz = b.vz;
          b.vx += (-vz / hs) * a; b.vz += (vx / hs) * a;
        }
        b.spin *= 1 - 0.5 * dt;
      }
    } else {
      const hs = Math.hypot(b.vx, b.vz);
      if (hs > 0) { const ns = Math.max(0, hs - ROLL * dt); b.vx *= ns / hs; b.vz *= ns / hs; }
      b.spin *= 1 - 4 * dt;
      b.vy = 0;
    }
    b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
    if (b.y < BR) {
      b.y = BR;
      if (b.vy < -1.4) { b.vy = -b.vy * 0.5; b.vx *= 0.85; b.vz *= 0.85; b.spin *= 0.5; b.bounced = true; } else b.vy = 0;
    }
  }
  E.stepBall = stepBall;
  // simulate a copy for prediction; returns array of {x,y,z,t}
  E.predict = function (b, T = 3, dt = 1 / 30) {
    const c = { x: b.x, y: b.y, z: b.z, vx: b.vx, vy: b.vy, vz: b.vz, spin: b.spin };
    const out = [];
    for (let t = 0; t <= T; t += dt) { out.push({ x: c.x, y: c.y, z: c.z, t }); stepBall(c, dt); }
    return out;
  };
  // solve initial velocity so the ball passes through target (tx,ty,tz) given horizontal speed hs and spin
  function solveThrough(from, tx, ty, tz, hs, spin) {
    let yaw = Math.atan2(tz - from.z, tx - from.x);
    const dist = Math.hypot(tx - from.x, tz - from.z);
    let T = dist / hs;
    let vy = (ty - from.y + 0.5 * G * T * T) / T;
    let hsAdj = hs;
    for (let it = 0; it < 6; it++) {
      const c = { x: from.x, y: from.y, z: from.z, vx: Math.cos(yaw) * hsAdj, vy, vz: Math.sin(yaw) * hsAdj, spin };
      let t = 0, done = false, prevD = 1e9;
      const dt = 1 / 120;
      while (t < 4) {
        stepBall(c, dt); t += dt;
        // along distance from origin projected on target direction
        const along = (c.x - from.x) * (tx - from.x) / dist + (c.z - from.z) * (tz - from.z) / dist;
        if (along >= dist) { done = true; break; }
        if (c.y <= BR && c.vy === 0 && t > 0.3 && Math.hypot(c.vx, c.vz) < 1) break;
        prevD = along;
      }
      // lateral error
      const ex = c.x - tx, ez = c.z - tz;
      const lat = (-(tz - from.z) * ex + (tx - from.x) * ez) / dist; // positive = left of line
      yaw -= Math.atan2(lat, dist) * 0.9;
      const ey = c.y - ty;
      if (done) vy -= (ey / Math.max(0.2, t)) * 0.9;
      else { hsAdj *= 1.15; vy += 1; }
    }
    return { vx: Math.cos(yaw) * hsAdj, vy, vz: Math.sin(yaw) * hsAdj, spin };
  }
  E.solveThrough = solveThrough;
  // lofted ball landing (first bounce) at target with given flight time
  function solveLand(from, tx, tz, T, spin = 0) {
    let yaw = Math.atan2(tz - from.z, tx - from.x);
    const dist = Math.hypot(tx - from.x, tz - from.z);
    let hs = dist / T * 1.06;
    const vy = 0.5 * G * T - (from.y - BR) / T;
    for (let it = 0; it < 5; it++) {
      const c = { x: from.x, y: from.y, z: from.z, vx: Math.cos(yaw) * hs, vy, vz: Math.sin(yaw) * hs, spin };
      let t = 0;
      while (t < 6) { stepBall(c, 1 / 60); t += 1 / 60; if (c.vy < 0 && c.y <= BR + 0.05) break; if (c.bounced) break; }
      const lx = c.x - from.x, lz = c.z - from.z, ld = Math.hypot(lx, lz) || 0.01;
      hs *= M.clamp(dist / ld, 0.7, 1.4);
      const ang = Math.atan2(lz, lx), want = Math.atan2(tz - from.z, tx - from.x);
      yaw += M.angleDiff(ang, want) * 0.9;
    }
    return { vx: Math.cos(yaw) * hs, vy, vz: Math.sin(yaw) * hs, spin };
  }
  E.solveLand = solveLand;

  // ======================= kicking =======================
  function releaseBall(m) { const b = m.ball; b.owner = null; b.held = null; }
  function offsideSnapshot(m, kicker) {
    const t = m.teams[kicker.team], o = m.teams[1 - kicker.team], b = m.ball;
    const us = E.active(o).map((p) => E.uOf(t, p.x)).sort((a, b2) => b2 - a);
    const second = us.length > 1 ? us[1] : 1;
    const ballU = E.uOf(t, b.x);
    const line = Math.max(second, ballU) + 0.3 / PL;
    const set = new Set();
    E.active(t).forEach((p) => {
      if (p === kicker) return;
      const u = E.uOf(t, p.x);
      if (u > 0 && u > line) set.add(p.id);
    });
    b.offside = { team: kicker.team, set, x: b.x };
  }
  function kickBall(m, p, vx, vy, vz, spin, kind, info) {
    const b = m.ball;
    releaseBall(m);
    if (kind !== 'held') { b.y = Math.max(b.y, BR); }
    b.vx = vx; b.vy = vy; b.vz = vz; b.spin = spin || 0; b.bounced = false;
    b.lastTouch = p; b.lastKickT = m.time; b.kickBy = p;
    p.cool = 0.3; p.holdT = 0;
    const pw = Math.min(1, Math.hypot(vx, vy, vz) / 30);
    if (!(info && info.noAnim)) setAnim(p, 'kick', 0.42);
    A.kick(pw);
    if (!info || !info.noOffside) offsideSnapshot(m, p); else b.offside = null;
    b.pass = null; b.shot = null;
    if (info && info.pass) {
      b.pass = { from: p, to: info.to || null, team: p.team, t0: m.time, kind };
      p.st.passes++; m.teams[p.team].stats.passes++;
    }
    if (info && info.shot) {
      b.shotId++;
      b.shot = { by: p, team: p.team, t0: m.time, xg: info.xg || 0.05, id: b.shotId, onTarget: info.onTarget };
      const t = m.teams[p.team];
      t.stats.shots++; t.stats.xg += info.xg || 0.05; p.st.shots++;
      m.excite = 1;
    }
    m.lastKick = { by: p, team: p.team, kind, t: m.time, x: b.x, z: b.z };
    m.pred = E.predict(b, 2.5, 1 / 30);
    if (m.state === 'setpiece') {
      m.state = 'play'; m.stateT = 0;
      if (m.sp && m.sp.wall) m.sp.wall.forEach((w) => { setAnim(w, 'jump', 0.7, { h: 0.45 }); w.jumpT = 0.7; });
      m.sp = null;
    }
  }
  E.kickBall = kickBall;
  function face(p, x, z) { p.face = Math.atan2(x - p.x, z - p.z); }
  E.faceTo = face;

  function passError(m, p, base) {
    const t = m.teams[p.team];
    let err = (1 - p.a.pas / 100) * 0.16 + 0.006;
    if (!t.human) err = err * 0.6 + m.diff.passErr * 0.5;
    else err *= 0.55; // pass assistance for players
    const press = E.pressure(m, p);
    err *= 1 + press * 0.8;
    return err * (base || 1);
  }
  // ground pass to player or point
  E.passGround = function (m, p, target, power = 0.4, point) {
    const b = m.ball;
    let tx, tz;
    if (target) {
      const lead = 0.25 + Math.hypot(target.x - b.x, target.z - b.z) / 30;
      tx = target.x + target.vx * lead; tz = target.z + target.vz * lead;
    } else { tx = point.x; tz = point.z; }
    const d = Math.hypot(tx - b.x, tz - b.z);
    const vEnd = M.clamp(6 + d * 0.22, 6, 14) * (0.9 + power * 0.35);
    let v0 = Math.sqrt(vEnd * vEnd + 2 * ROLL * d);
    v0 = Math.min(v0, 30);
    let ang = Math.atan2(tz - b.z, tx - b.x) + M.gauss() * passError(m, p);
    face(p, tx, tz);
    kickBall(m, p, Math.cos(ang) * v0, 0, Math.sin(ang) * v0, 0, 'pass', { pass: true, to: target });
    if (target) target.expectT = m.time;
    return true;
  };
  // lofted pass / cross landing near point (at head height when receiver is there)
  E.passLob = function (m, p, target, power = 0.5, point, cross) {
    const b = m.ball;
    let tx, tz;
    if (target) { const lead = 0.9 + Math.hypot(target.x - b.x, target.z - b.z) / 22; tx = target.x + target.vx * lead; tz = target.z + target.vz * lead; }
    else { tx = point.x; tz = point.z; }
    const d = Math.hypot(tx - b.x, tz - b.z);
    const T = M.clamp(0.75 + d / (cross ? 26 : 20), 0.9, 3.0) * (1.05 - power * 0.15);
    const err = passError(m, p, cross ? 1.3 : 1.1);
    tx += M.gauss() * err * d * 0.6; tz += M.gauss() * err * d * 0.6;
    const spin = cross ? (Math.sign(-b.z * (tx - b.x)) || 1) * 0.5 : 0;
    const v = solveLand({ x: b.x, y: Math.max(b.y, BR), z: b.z }, tx, tz, T, spin);
    face(p, tx, tz);
    kickBall(m, p, v.vx, v.vy, v.vz, v.spin, cross ? 'cross' : 'lob', { pass: true, to: target });
    if (target) target.expectT = m.time;
    return true;
  };
  // through ball into space ahead of runner
  E.passThrough = function (m, p, target, power = 0.5) {
    const t = m.teams[p.team];
    const run = Math.hypot(target.vx, target.vz) > 2 ? { x: target.vx, z: target.vz } : { x: t.dir * 6, z: 0 };
    const rl = Math.hypot(run.x, run.z) || 1;
    const ahead = 5 + power * 9;
    let tx = target.x + (run.x / rl) * ahead + t.dir * 2, tz = target.z + (run.z / rl) * ahead;
    tx = M.clamp(tx, -PL + 2, PL - 2); tz = M.clamp(tz, -PW + 2, PW - 2);
    E.passGround(m, p, null, 0.45 + power * 0.3, { x: tx, z: tz });
    if (m.ball.pass) m.ball.pass.to = target;
    target.expectT = m.time;
    return true;
  };
  E.xg = function (m, p, x, z, header) {
    const gx = E.oppGoalX(m, p.team);
    const d = Math.hypot(gx - x, z);
    const a1 = Math.atan2(GW - z, Math.abs(gx - x)), a2 = Math.atan2(-GW - z, Math.abs(gx - x));
    const ang = Math.abs(a1 - a2);
    let v = -2.6 + 3.4 * ang - 0.06 * d - (header ? 0.6 : 0);
    v -= E.pressure(m, p) * 0.5;
    return M.clamp(1 / (1 + Math.exp(-v)), 0.01, 0.95);
  };
  // shoot at goal. aim = lateral aim -1..1 (left/right from shooter's view, 0 = auto), power 0..1
  E.shoot = function (m, p, power, aim, mods = {}) {
    const b = m.ball, t = m.teams[p.team];
    const gx = E.oppGoalX(m, p.team);
    const dist = Math.hypot(gx - b.x, b.z);
    const gk = E.gkOf(E.opp(m, p.team));
    // default aim: far post / away from keeper
    let tz;
    if (aim === null || aim === undefined || Math.abs(aim) < 0.2) {
      const kz = gk ? gk.z : 0;
      tz = kz > b.z * 0.1 ? -2.75 : 2.75;
      if (Math.abs(b.z) > 8) tz = -Math.sign(b.z) * 2.75; // across goal from wide
    } else tz = M.clamp(aim, -1, 1) * 3.0 * t.dir * -1;
    let ty = 0.35 + power * power * 1.6;
    let hs = 15 + power * 17 * (0.75 + p.a.sho * 0.003);
    let spin = 0;
    if (mods.finesse) { hs *= 0.78; ty = 0.6 + power * 1.3; tz = (Math.sign(tz) || 1) * 3.1; spin = -Math.sign(tz) * t.dir * 1.0; }
    if (mods.chip) { hs = 9 + power * 6 + dist * 0.12; ty = 2.0; }
    // accuracy
    const acc = 1 - p.a.sho / 100;
    let sig = 1.0 + acc * 4.2 + dist * 0.068;
    if (t.human) sig *= 0.86;
    if (mods.timed > 0) sig *= 0.55; else if (mods.timed < 0) sig *= 1.5;
    if (power > 0.8) sig += (power - 0.8) * 4;
    if (power < 0.25) sig *= 0.7;
    sig *= 1 + E.pressure(m, p) * 1.2;
    if (mods.finesse) sig *= 0.75;
    if (!t.human && m.cfg.home.human !== m.cfg.away.human) sig *= m.diff.shotErr;
    // body angle penalty: shooting away from facing direction
    const fx = Math.sin(p.face), fz = Math.cos(p.face);
    const sx = gx - b.x, sz = tz - b.z, sl = Math.hypot(sx, sz) || 1;
    const dot = (fx * sx + fz * sz) / sl;
    if (dot < 0.3) sig *= 1.6;
    tz += M.gauss() * sig * 0.9;
    ty += M.gauss() * sig * 0.32 + Math.abs(M.gauss()) * sig * 0.18 * (power > 0.7 ? 1.5 : 0.5);
    if (power > 0.92) ty += (power - 0.92) * 14;
    ty = Math.max(0.15, ty);
    const v = solveThrough({ x: b.x, y: Math.max(BR, b.y), z: b.z }, gx, ty, tz, hs, spin);
    const xg = E.xg(m, p, b.x, b.z, b.y > 1.2);
    face(p, gx, tz);
    const onTarget = Math.abs(tz) < GW - 0.1 && ty < GH - 0.05;
    kickBall(m, p, v.vx, v.vy, v.vz, v.spin, 'shot', { shot: true, xg, onTarget, noAnim: !!mods.noAnim });
    m.lastShotTarget = { z: tz, y: ty };
    return true;
  };
  E.header = function (m, p, toGoal) {
    const b = m.ball, t = m.teams[p.team];
    setAnim(p, 'header', 0.5, { h: Math.max(0.1, b.y - 1.75) });
    if (toGoal) {
      const gx = E.oppGoalX(m, p.team);
      const gk = E.gkOf(E.opp(m, p.team));
      let tz = (gk && gk.z > 0 ? -2.4 : 2.4) + M.gauss() * (1.05 + (1 - p.a.sho / 100) * 2.8);
      let ty = 0.3 + Math.abs(M.gauss()) * 1.35;
      const v = solveThrough({ x: b.x, y: b.y, z: b.z }, gx, ty, tz, 11 + p.a.phy * 0.05, 0);
      const xg = E.xg(m, p, b.x, b.z, true);
      kickBall(m, p, v.vx, v.vy, v.vz, 0, 'shot', { shot: true, xg, noAnim: true, onTarget: Math.abs(tz) < GW && ty < GH });
    } else {
      // clearing / flick header away from own goal, toward a teammate if possible
      const og = ownGoalX(m, p.team);
      let dx = b.x - og, dz = b.z;
      const mate = E.active(t).filter((q) => q !== p && !q.gk && E.dist(q, p) < 22 && E.dist(q, p) > 5).sort((a, c) => E.uOf(t, c.x) - E.uOf(t, a.x))[0];
      if (mate && Math.random() < 0.6) { dx = mate.x - b.x; dz = mate.z - b.z; }
      const l = Math.hypot(dx, dz) || 1;
      const sp = 9 + Math.random() * 5;
      kickBall(m, p, (dx / l) * sp, 3 + Math.random() * 3, (dz / l) * sp, 0, 'header', { pass: !!mate, to: mate, noAnim: true });
    }
  };
  // pressure: 0..1 based on nearby opponents
  E.pressure = function (m, p) {
    let pr = 0;
    for (const o of m.players) {
      if (o.team === p.team || o.off) continue;
      const d = Math.hypot(o.x - p.x, o.z - p.z);
      if (d < 3.5) pr = Math.max(pr, 1 - d / 3.5);
    }
    return pr;
  };

  // ======================= possession =======================
  function gainPossession(m, p) {
    const b = m.ball;
    // offside?
    if (b.offside && b.offside.team === p.team && b.offside.set.has(p.id) && m.state === 'play') {
      b.offside = null;
      const t = m.teams[p.team];
      t.stats.offsides++;
      toast(m, 'OFFSIDE', 'warn');
      evt(m, 'offside', { team: p.team, player: p.data.short });
      A.whistle('short');
      if (b.pass) b.pass = null;
      startSetPiece(m, 'freekick', 1 - p.team, { x: p.x, z: p.z }, { indirect: true });
      return false;
    }
    if (b.pass) {
      const from = b.pass.from;
      if (p.team === b.pass.team && p !== from) {
        from.st.passOk++; m.teams[from.team].stats.passOk++;
        p.lastPasser = from; p.lastPassT = m.time;
      } else if (p.team !== b.pass.team) p.st.inter++;
    }
    b.pass = null;
    if (b.offside && b.offside.team !== p.team) b.offside = null;
    if (b.offside && b.offside.team === p.team) b.offside = null;
    b.owner = p; b.held = null; b.shot = null;
    b.lastTouch = p;
    if (m.possTeam !== p.team) {
      m.possTeam = p.team;
      // possession change: chain ends
    }
    p.holdT = 0; p.decideT = 0.15 + Math.random() * 0.25;
    p.receivedT = m.time;
    const t = m.teams[p.team];
    if (t.human && !p.gk) setControl(m, t, p);
    // advantage ends naturally
    return true;
  }
  E.gainPossession = gainPossession;

  function contestBall(m, dt) {
    const b = m.ball, car = b.owner;
    if (!car || m.state !== 'play' || car.gk) return;
    const vsHuman = m.cfg.home.human !== m.cfg.away.human;
    for (const o of m.players) {
      if (o.off || o.team === car.team || o.gk || o.stun > 0 || o.cool > 0 || o.down > 0 || o.slide) continue;
      const t = m.teams[o.team];
      if (t.human && t.ctrl === o) continue; // humans must press the tackle button
      const d = Math.hypot(b.x - o.x, b.z - o.z);
      if (d > 0.85) continue;
      let rate = 0.9 + (o.a.def - car.a.dri) * 0.035 + (car.skill ? -0.8 : 0) + (car.speed > 6.5 ? 0.3 : 0);
      if (Math.hypot(car.x - ownGoalX(m, o.team), car.z) < 24) rate += 0.9; // desperate defending near goal
      if (!t.human && vsHuman) rate *= m.diff.tackle;
      if (Math.random() < Math.max(0.1, rate) * dt) {
        o.cool = 0.4;
        t.stats.tackles++; o.st.tackles++; o.st.tackleWon++;
        if (Math.random() < 0.45) { gainPossession(m, o); car.stun = 0.35; }
        else {
          releaseBall(m);
          const a = Math.atan2(b.z - car.z, b.x - car.x) + M.rand(-1.2, 1.2);
          const sp = 3 + Math.random() * 4;
          b.vx = Math.cos(a) * sp; b.vz = Math.sin(a) * sp; b.vy = 0.2; b.lastTouch = o; car.cool = 0.25; car.stun = 0.2;
        }
        A.kick(0.25);
        return;
      }
    }
  }
  function checkPossession(m) {
    const b = m.ball;
    if (b.owner || b.held || m.state !== 'play') return;
    let best = null, bd = 1e9, header = false;
    const bs = Math.hypot(b.vx, b.vz);
    for (const p of m.players) {
      if (p.off || p.cool > 0 || p.down > 0 || p.stun > 0 || (p.dive && !p.dive.done)) continue;
      if (p.gk) continue; // keepers handled separately
      // fast balls are checked along their path this step so they cannot pass through players
      const d = bs > 12 && b.px !== undefined ? M.segDist(p.x, p.z, b.px, b.pz, b.x, b.z).d : Math.hypot(b.x - p.x, b.z - p.z);
      const jumpH = 2.25 + (p.jumpT > 0 ? 0.4 : 0) + p.a.phy * 0.002;
      const isRecv = b.pass && b.pass.to === p;
      const reach = (b.y < 0.9 ? 0.85 : 0.65) + (isRecv ? 0.2 : 0) + (p.slide ? 0.4 : 0);
      if (d > reach) continue;
      if (b.y > jumpH) continue;
      if (b.kickBy === p && m.time - b.lastKickT < 0.25) continue;
      if (d < bd) { bd = d; best = p; header = b.y >= 0.9; }
    }
    if (!best) return;
    const p = best;
    const t = m.teams[p.team];
    if (header) {
      // header or chest control
      if (b.y < 1.5 && Math.hypot(b.vx - p.vx, b.vy, b.vz - p.vz) < 14) { // chest/thigh trap
        b.y = BR; b.vy = 0; b.vx = p.vx + Math.sin(p.face) * 1.5; b.vz = p.vz + Math.cos(p.face) * 1.5;
        gainPossession(m, p);
        return;
      }
      const og = ownGoalX(m, p.team);
      const nearOppGoal = Math.abs(E.oppGoalX(m, p.team) - p.x) < 20 && Math.abs(p.z) < 14;
      const want = t.human && t.ctrl === p ? !!(t.buffered && ['shoot', 'lob', 'through', 'pass'].includes(t.buffered.btn)) : true;
      if (nearOppGoal && (t.human && t.ctrl === p ? t.buffered && t.buffered.btn === 'shoot' : Math.random() < 0.6)) { t.buffered = null; E.header(m, p, true); }
      else if (want) E.header(m, p, false);
      else E.header(m, p, false);
      return;
    }
    const rel = Math.hypot(b.vx - p.vx, b.vz - p.vz);
    const limit = 17 + p.a.dri * 0.08 + (b.pass && b.pass.team === p.team ? 4 : 0);
    const shotFast = b.shot && b.shot.team !== p.team && bs > 14;
    if (rel < limit && !shotFast) {
      if (gainPossession(m, p)) {
        // human first-time buffered action
        if (t.human && t.ctrl === p && t.buffered && m.time - t.buffered.t < 1.1) {
          const bf = t.buffered;
          if (bf.power !== null) { t.buffered = null; E.doAction(m, p, bf.btn, bf.power, bf.dir, bf.mods); }
        }
      }
    } else if (bd < (b.shot && b.shot.team !== p.team ? 0.72 : 0.55) && !(b.shot && b.shot.team !== p.team && b.shot.blockTried === p.id && Math.random() < 1)) {
      if (b.shot && b.shot.team !== p.team) { b.shot.blockTried = p.id; if (Math.random() > 0.55 + p.a.def * 0.003) return; }
      // deflection / block
      const sp = Math.hypot(b.vx, b.vy, b.vz) * (0.25 + Math.random() * 0.3);
      const ang = Math.random() * Math.PI * 2;
      b.vx = b.vx * -0.2 + Math.cos(ang) * sp; b.vz = b.vz * -0.2 + Math.sin(ang) * sp; b.vy = Math.abs(b.vy) * 0.3 + Math.random() * 2;
      b.lastTouch = p; p.cool = 0.3; b.pass = null;
      if (b.shot && b.shot.team !== p.team) { toast(m, 'BLOCKED', ''); A.ooh(); b.shot = null; }
      if (b.offside && b.offside.team !== p.team) b.offside = null;
      A.kick(0.3);
    }
  }

  // ======================= control (human) =======================
  function setControl(m, t, p) {
    if (t.ctrl === p) return;
    if (t.ctrl) t.ctrl.ctrl = false;
    t.ctrl = p; if (p) { p.ctrl = true; p.ctrlT = m.time; }
    t.charge = null;
  }
  E.setControl = setControl;
  E.switchPlayer = function (m, t, auto) {
    const b = m.ball;
    const cands = E.active(t).filter((p) => !p.gk && p !== t.ctrl);
    if (!cands.length) return;
    const fx = b.x + b.vx * 0.4, fz = b.z + b.vz * 0.4;
    cands.sort((a, c) => Math.hypot(a.x - fx, a.z - fz) - Math.hypot(c.x - fx, c.z - fz));
    setControl(m, t, cands[0]);
  };
  // camera-relative input -> world direction
  E.inputDir = function (m) {
    const c = m.cam;
    let fx = c.tx - c.x, fz = c.tz - c.z;
    const l = Math.hypot(fx, fz) || 1; fx /= l; fz /= l;
    const rx = -fz, rz = fx;
    const ax = IN.axis.x, ay = IN.axis.y;
    const wx = rx * ax + fx * ay, wz = rz * ax + fz * ay;
    const mag = Math.hypot(ax, ay);
    return { x: wx, z: wz, mag };
  };
  function pickTarget(m, p, dir, mode) {
    const t = m.teams[p.team];
    let dx = dir.x, dz = dir.z;
    if (dir.mag < 0.3) { dx = Math.sin(p.face); dz = Math.cos(p.face); }
    let best = null, bs = -1e9;
    for (const q of E.active(t)) {
      if (q === p) continue;
      const ox = q.x - p.x, oz = q.z - p.z, d = Math.hypot(ox, oz);
      if (d < 2.5 || d > (mode === 'lob' ? 65 : 50)) continue;
      const cs = (ox * dx + oz * dz) / d;
      if (cs < 0.45) continue;
      let s = cs * 3 - d / 35;
      if (mode === 'through') s += E.uOf(t, q.x) * 1.5 + (q.role === 'FW' ? 0.6 : 0);
      if (q.gk) s -= 1.5;
      if (s > bs) { bs = s; best = q; }
    }
    return best;
  }
  E.pickTarget = pickTarget;

  E.MENT = ['Ultra defensive', 'Defensive', 'Balanced', 'Attacking', 'Ultra attacking'];
  E.setMentality = function (m, t, v) {
    if (t.mentality === v) return;
    t.mentality = v;
    if (t.human) toast(m, 'Mentality: ' + E.MENT[v], 'info', 1.4);
  };
  E.doAction = function (m, p, btn, power, dir, mods) {
    if (m.ball.owner !== p && m.ball.held !== p) return false;
    const t = m.teams[p.team];
    mods = mods || {};
    dir = dir || { x: Math.sin(p.face), z: Math.cos(p.face), mag: 0 };
    if (m.ball.held === p && p.gk) { // keeper distribution
      p.gkHold = 0;
      if (btn === 'lob' || btn === 'shoot') {
        const tx = M.clamp(p.x + t.dir * 45 + dir.x * 10, -PL + 5, PL - 5), tz = M.clamp(p.z + (dir.mag > 0.3 ? dir.z * 25 : 0), -PW + 5, PW - 5);
        const tgt = pickTarget(m, p, dir.mag > 0.3 ? dir : { x: t.dir, z: 0, mag: 1 }, 'lob');
        m.ball.y = 1.0;
        E.passLob(m, p, tgt && E.uOf(t, tgt.x) > -0.2 ? tgt : null, 0.7, { x: tx, z: tz });
      } else {
        const tgt = pickTarget(m, p, dir.mag > 0.3 ? dir : { x: t.dir, z: -p.z * 0.02, mag: 1 }, 'pass');
        m.ball.y = BR;
        if (tgt) E.passGround(m, p, tgt, 0.5); else E.passGround(m, p, null, 0.5, { x: p.x + t.dir * 20, z: p.z });
      }
      return true;
    }
    const gx = E.oppGoalX(m, p.team);
    switch (btn) {
      case 'pass': {
        const tgt = pickTarget(m, p, dir, 'pass');
        if (tgt) E.passGround(m, p, tgt, power);
        else { const dd = dir.mag > 0.3 ? dir : { x: Math.sin(p.face), z: Math.cos(p.face) }; E.passGround(m, p, null, power, { x: p.x + dd.x * (10 + power * 15), z: p.z + dd.z * (10 + power * 15) }); }
        return true;
      }
      case 'through': {
        const tgt = pickTarget(m, p, dir, 'through');
        if (tgt) return E.passThrough(m, p, tgt, power);
        const dd = dir.mag > 0.3 ? dir : { x: Math.sin(p.face), z: Math.cos(p.face) };
        return E.passGround(m, p, null, 0.7, { x: p.x + dd.x * 22, z: p.z + dd.z * 22 });
      }
      case 'lob': {
        const u = E.uOf(t, p.x), v = Math.abs(p.z) / PW;
        if (u > 0.55 && v > 0.42 && (dir.mag < 0.3 || Math.abs(dir.z) > 0.3 || (dir.z * -p.z) > 0)) {
          // cross into the box
          const box = E.active(t).filter((q) => q !== p && Math.abs(gx - q.x) < 18 && Math.abs(q.z) < 16);
          const tgt = box.sort((a, c) => Math.abs(a.z) - Math.abs(c.z))[0];
          const pt = tgt ? { x: tgt.x, z: tgt.z } : { x: gx - t.dir * 9, z: -Math.sign(p.z) * 2 };
          return E.passLob(m, p, tgt || null, power, pt, true);
        }
        const tgt = pickTarget(m, p, dir, 'lob');
        if (tgt) return E.passLob(m, p, tgt, power);
        const dd = dir.mag > 0.3 ? dir : { x: Math.sin(p.face), z: Math.cos(p.face) };
        return E.passLob(m, p, null, power, { x: p.x + dd.x * (18 + power * 22), z: p.z + dd.z * (18 + power * 22) });
      }
      case 'shoot': {
        // aim from input: lateral relative to goal direction
        let aim = 0;
        if (dir.mag > 0.3) {
          // positive = shooter's left when facing the goal
          const sx = gx - p.x, sz = -p.z, sl = Math.hypot(sx, sz) || 1;
          aim = M.clamp((dir.x * sz - dir.z * sx) / sl, -1, 1);
        }
        return E.shoot(m, p, power, Math.abs(aim) > 0.25 ? aim : null, mods);
      }
    }
    return false;
  };

  // ======================= tackling =======================
  E.tackle = function (m, p, kind) {
    if (p.slide || p.down > 0 || p.stun > 0 || p.cool > 0) return;
    const b = m.ball, car = b.owner;
    const t = m.teams[p.team];
    t.stats.tackles++; p.st.tackles++;
    if (kind === 'slide') {
      const fx = Math.sin(p.face), fz = Math.cos(p.face);
      p.slide = { t: 0, dur: 0.75, vx: fx * Math.max(6.5, p.speed + 1), vz: fz * Math.max(6.5, p.speed + 1), hit: false };
      setAnim(p, 'slide', 1.0);
      p.cool = 0.1;
      return;
    }
    // standing tackle
    setAnim(p, 'tackle', 0.4);
    p.cool = 0.5;
    if (!car || car.team === p.team) { p.stun = 0.25; return; }
    const d = E.dist(p, car);
    if (d > 1.9) { p.stun = 0.35; return; }
    // angle: from behind?
    const cfx = Math.sin(car.face), cfz = Math.cos(car.face);
    const tox = (p.x - car.x) / (d || 1), toz = (p.z - car.z) / (d || 1);
    const behind = cfx * tox + cfz * toz < -0.4;
    let chance = 0.5 + (p.a.def - car.a.dri) * 0.012 + (car.skill ? -0.25 : 0) - (d > 1.4 ? 0.15 : 0);
    if (!t.human && m.cfg.home.human !== m.cfg.away.human) chance += (m.diff.tackle - 1) * 0.15;
    if (Math.random() < M.clamp(chance, 0.08, 0.9)) {
      // win the ball
      p.st.tackleWon++;
      if (Math.random() < 0.55 + p.a.def * 0.003) { b.owner = null; b.x = p.x + Math.sin(p.face) * 0.6; b.z = p.z + Math.cos(p.face) * 0.6; gainPossession(m, p); }
      else { releaseBall(m); const a = p.face + M.rand(-0.8, 0.8); b.vx = Math.sin(a) * 6; b.vz = Math.cos(a) * 6; b.vy = 0.5; b.lastTouch = p; }
      car.stun = 0.4;
      if (behind && Math.random() < 0.35) foul(m, p, car, 0.6);
    } else {
      p.stun = 0.45;
      if ((behind && Math.random() < 0.6) || Math.random() < 0.1) foul(m, p, car, behind ? 0.65 : 0.35);
    }
  };
  function updateSlide(m, p, dt) {
    const s = p.slide;
    s.t += dt;
    const k = Math.max(0, 1 - s.t / s.dur);
    p.vx = s.vx * k; p.vz = s.vz * k;
    p.x += p.vx * dt; p.z += p.vz * dt;
    p.speed = Math.hypot(p.vx, p.vz);
    const b = m.ball;
    if (!s.hit && s.t < s.dur * 0.8) {
      const fx = Math.sin(p.face), fz = Math.cos(p.face);
      const footX = p.x + fx * 0.9, footZ = p.z + fz * 0.9;
      const db = Math.hypot(b.x - footX, b.z - footZ);
      const car = b.owner;
      if (db < 1.0 && b.y < 0.6 && (!car || car.team !== p.team)) {
        s.hit = true;
        p.st.tackleWon++;
        if (car) car.stun = 0.5;
        releaseBall(m);
        const a = p.face + M.rand(-0.6, 0.6);
        b.vx = Math.sin(a) * (5 + Math.random() * 6); b.vz = Math.cos(a) * (5 + Math.random() * 6); b.vy = 0.3; b.lastTouch = p;
        b.pass = null;
        if (b.offside && b.offside.team !== p.team) b.offside = null;
        A.kick(0.4);
        // possible late contact with carrier after winning ball
        if (car && E.dist(car, p) < 0.9 && Math.random() < 0.15) foul(m, p, car, 0.4);
      } else if (car && car.team !== p.team && Math.hypot(car.x - footX, car.z - footZ) < 0.85) {
        s.hit = true;
        const cfx = Math.sin(car.face), cfz = Math.cos(car.face);
        const behind = cfx * fx + cfz * fz > 0.5;
        foul(m, p, car, behind ? 1.0 : 0.75);
      }
    }
    if (s.t >= s.dur) { p.slide = null; p.stun = 0.45; }
  }

  // ======================= fouls / cards =======================
  function foul(m, off, vic, severity) {
    if (m.state !== 'play') return;
    const t = m.teams[off.team], vt = m.teams[vic.team];
    t.stats.fouls++; off.st.fouls++;
    // card decision
    const lastMan = E.active(t).filter((q) => !q.gk && E.uOf(vt, q.x) > E.uOf(vt, vic.x)).length === 0 && E.uOf(vt, vic.x) > 0.45 && Math.abs(vic.z) < 22;
    let card = null;
    if (lastMan && severity > 0.7 && Math.random() < 0.4) card = 'red';
    else if (Math.random() < severity * 0.38) card = Math.random() < 0.03 * severity ? 'red' : 'yellow';
    const og = ownGoalX(m, off.team);
    const inBox = Math.abs(vic.x - og) < 16.5 && Math.abs(vic.z) < 20.16;
    // advantage: fouled player rides the challenge and keeps the ball in a useful area
    const hadBall = m.ball.owner === vic;
    const adv = hadBall && !inBox && card !== 'red' && E.uOf(vt, vic.x) > -0.15 && severity < 0.85 && Math.random() < 0.55;
    if (adv) {
      vic.stun = 0.3;
      toast(m, 'ADVANTAGE', 'info');
      m.advantage = { team: vic.team, t: 0 };
      if (card) giveCard(m, off, card);
      evt(m, 'foul', { team: off.team, player: off.data.short, adv: true });
      return;
    }
    setAnim(vic, 'fall', 1.6); vic.down = 1.4;
    if (m.ball.owner === vic) { releaseBall(m); m.ball.vx = vic.vx * 0.5; m.ball.vz = vic.vz * 0.5; }
    // injury
    if (Math.random() < 0.025 + severity * 0.03) { vic.injured = true; m.stoppage += 50; evt(m, 'injury', { team: vic.team, player: vic.data.short }); toast(m, `${vic.data.short} is injured`, 'warn'); }
    A.whistle('short');
    if (card) giveCard(m, off, card);
    m.stoppage += 20;
    evt(m, 'foul', { team: off.team, player: off.data.short });
    if (inBox) {
      toast(m, 'PENALTY!', 'big', 2.6);
      A.roar(0.6, 2.5);
      startSetPiece(m, 'penalty', vic.team, { x: og - Math.sign(og) * 11, z: 0 });
    } else startSetPiece(m, 'freekick', vic.team, { x: vic.x, z: vic.z });
  }
  E.foul = foul;
  function giveCard(m, p, card) {
    const t = m.teams[p.team];
    if (card === 'yellow') {
      p.yellow++;
      t.stats.yellow++;
      if (p.yellow >= 2) { card = 'red'; toast(m, `Second yellow — ${p.data.short} is sent off!`, 'red', 3); }
      else { toast(m, `Yellow card — ${p.data.short}`, 'yellow', 2.6); evt(m, 'yellow', { team: p.team, player: p.data.short }); }
    }
    if (card === 'red') {
      t.stats.red++;
      if (p.yellow < 2) toast(m, `Red card — ${p.data.short}`, 'red', 3);
      evt(m, 'red', { team: p.team, player: p.data.short });
      p.off = true; p.sentOff = true;
      if (m.ball.owner === p) releaseBall(m);
      if (t.ctrl === p) { t.ctrl = null; E.switchPlayer(m, t); }
      A.boo();
    }
    m.stoppage += 20;
  }

  // ======================= set pieces =======================
  function startSetPiece(m, type, ti, spot, opts = {}) {
    const b = m.ball, t = m.teams[ti], o = m.teams[1 - ti];
    m.state = 'setpiece'; m.stateT = 0;
    m.advantage = null; m.replayView = null;
    b.owner = null; b.held = null; b.vx = b.vy = b.vz = 0; b.spin = 0; b.pass = null; b.shot = null; b.offside = null;
    b.x = spot.x; b.z = spot.z; b.y = BR;
    applyPendingSubs(m);
    m.players.forEach((p) => { p.slide = null; p.dive = null; p.stun = 0; p.vx = p.vz = 0; p.speed = 0; p.run = null; if (p.anim && p.anim.type !== 'fall') p.anim = null; p.jumpT = 0; p.cool = 0; });
    const sp = { type, team: ti, x: spot.x, z: spot.z, opts, t: 0, taker: null, aim: { z: 0, y: 1, x: 0 }, wall: null, ready: 0.6 };
    m.sp = sp;
    const gxOpp = E.oppGoalX(m, ti);
    // generic placement from AI shape
    m.players.forEach((p) => { if (p.off) return; const pos = GF.AI.shapePos(m, p, spot.x, spot.z, p.team === ti); p.x = pos.x; p.z = pos.z; p.face = Math.atan2(spot.x - p.x, spot.z - p.z); });
    const keepAway = (team, r) => E.active(team).forEach((p) => {
      const d = Math.hypot(p.x - spot.x, p.z - spot.z);
      if (d < r) { const a = Math.atan2(p.z - spot.z, p.x - spot.x); p.x = spot.x + Math.cos(a) * r; p.z = spot.z + Math.sin(a) * r; }
    });
    const nearest = (team, filt) => E.active(team).filter(filt || (() => true)).sort((a, c) => Math.hypot(a.x - spot.x, a.z - spot.z) - Math.hypot(c.x - spot.x, c.z - spot.z))[0];
    const byName = (team, key, fallback) => {
      const nm = team.takers[key];
      return E.active(team).find((p) => p.data.name === nm) || fallback;
    };
    let taker;
    const gkO = E.gkOf(o), gkT = E.gkOf(t);
    if (type === 'kickoff') {
      E.active(t).forEach((p) => { if (E.uOf(t, p.x) > -0.02) p.x = E.xOf(t, -0.03 - Math.random() * 0.05); });
      E.active(o).forEach((p) => { if (E.uOf(o, p.x) > -0.02) p.x = E.xOf(o, -0.03 - Math.random() * 0.05); });
      keepAway(o, 9.4);
      const fw = E.active(t).filter((p) => !p.gk).sort((a, c) => E.uOf(t, c.x) - E.uOf(t, a.x));
      taker = fw[0]; taker.x = -t.dir * 0.4; taker.z = 0.3;
      if (fw[1]) { fw[1].x = -t.dir * 1.5; fw[1].z = -6; }
      b.x = 0; b.z = 0;
    } else if (type === 'throwin') {
      taker = nearest(t, (p) => !p.gk);
      taker.x = spot.x; taker.z = Math.sign(spot.z) * (PW + 0.35);
      b.held = taker; b.y = 2.1;
      keepAway(o, 2);
    } else if (type === 'goalkick') {
      taker = gkT;
      b.x = ownGoalX(m, ti) + t.dir * 5.5; b.z = spot.z > 0 ? 4 : -4;
      sp.x = b.x; sp.z = b.z;
      E.active(o).forEach((p) => { const og = ownGoalX(m, ti); if (Math.abs(p.x - og) < 17 && Math.abs(p.z) < 21) p.x = og + t.dir * 18; });
      taker.x = b.x - t.dir * 1.5; taker.z = b.z;
    } else if (type === 'corner') {
      taker = byName(t, 'corner', nearest(t, (p) => !p.gk && p.role !== 'DF'));
      const cx = Math.sign(spot.x) * (PL - 0.4), cz = Math.sign(spot.z) * (PW - 0.4);
      b.x = cx; b.z = cz; sp.x = cx; sp.z = cz;
      taker.x = cx + Math.sign(cx) * 0.9; taker.z = cz + Math.sign(cz) * 0.9;
      // attackers into the box
      const gx = gxOpp;
      const spots = [[6, -0.12], [10, 0.05], [7, 0.35], [12, -0.3], [16, 0.1], [20, -0.1]];
      const atk = E.active(t).filter((p) => p !== taker && !p.gk).sort((a, c) => (c.a.phy + c.a.sho) - (a.a.phy + a.a.sho));
      atk.slice(0, 6).forEach((p, i) => { const [dx, fz] = spots[i]; p.x = gx - t.dir * dx; p.z = fz * PW * Math.sign(cz) * -1 + M.rand(-1, 1); });
      atk.slice(6).forEach((p) => { p.x = E.xOf(t, 0.05 + Math.random() * 0.1); p.z = M.rand(-15, 15); });
      // defenders mark/zone
      const def = E.active(o).filter((p) => !p.gk);
      def.forEach((p, i) => {
        if (i < 6 && atk[i]) { p.x = atk[i].x + t.dir * 0.8; p.z = atk[i].z + M.rand(-0.6, 0.6); }
        else if (i < 9) { p.x = gx - t.dir * (3 + (i - 6) * 3); p.z = M.rand(-8, 8); }
        else { p.x = E.xOf(o, -0.15); p.z = M.rand(-12, 12); }
      });
      if (gkO) { gkO.x = gx - t.dir * 0.8; gkO.z = Math.sign(cz) * 0.6; }
      t.stats.corners++;
    } else if (type === 'penalty') {
      taker = byName(t, 'pen', E.active(t).filter((p) => !p.gk).sort((a, c) => c.a.sho - a.a.sho)[0]);
      const gx = gxOpp;
      b.x = gx - t.dir * 11; b.z = 0; sp.x = b.x; sp.z = 0;
      m.players.forEach((p) => {
        if (p.off || p === taker || p.gk) return;
        if (Math.abs(p.x - gx) < 20 && Math.abs(p.z) < 22) { p.x = gx - t.dir * M.rand(21, 24); p.z = M.rand(-18, 18); }
      });
      taker.x = b.x - t.dir * 2.2; taker.z = 0.6;
      if (gkO) { gkO.x = gx - t.dir * 0.2; gkO.z = 0; gkO.face = t.dir > 0 ? -Math.PI / 2 : Math.PI / 2; }
      if (gkT) { gkT.x = ownGoalX(m, ti) + t.dir * 2; gkT.z = 0; }
      sp.ready = 1.0;
    } else if (type === 'freekick') {
      const og = ownGoalX(m, 1 - ti);
      const dGoal = Math.hypot(gxOpp - spot.x, spot.z);
      const direct = !opts.indirect && dGoal < 33 && Math.abs(spot.z) < 26 && Math.abs(gxOpp - spot.x) > 12;
      sp.direct = direct;
      taker = direct ? byName(t, 'fk', E.active(t).filter((p) => !p.gk).sort((a, c) => c.a.sho + c.a.pas - a.a.sho - a.a.pas)[0]) : nearest(t, (p) => !p.gk);
      keepAway(o, 9.15);
      if (direct) {
        // wall
        const n = dGoal < 21 ? 5 : dGoal < 27 ? 4 : 3;
        const gdx = gxOpp - spot.x, gdz = -spot.z, gl = Math.hypot(gdx, gdz);
        const ux = gdx / gl, uz = gdz / gl, px = -uz, pz = ux;
        const cx = spot.x + ux * 9.15, cz = spot.z + uz * 9.15;
        const nearPostSide = Math.sign(spot.z) || 1;
        const wall = E.active(o).filter((p) => !p.gk).sort((a, c) => Math.hypot(a.x - cx, a.z - cz) - Math.hypot(c.x - cx, c.z - cz)).slice(0, n);
        wall.forEach((p, i) => {
          const off = (i - (n - 1) / 2) * 0.6 + nearPostSide * 0.5 * (pz > 0 ? 1 : -1);
          p.x = cx + px * off; p.z = cz + pz * off; p.face = Math.atan2(-ux, -uz); p.wallMember = true;
        });
        sp.wall = wall;
        if (gkO) { gkO.x = gxOpp - t.dir * 0.7; gkO.z = -Math.sign(spot.z || 1) * 1.0; }
        // attackers near box edge
        E.active(t).filter((p) => p !== taker && !p.gk && p.role !== 'DF').slice(0, 4).forEach((p, i) => { p.x = gxOpp - t.dir * (15 + i); p.z = M.rand(-14, 14); });
        sp.aim = { z: -Math.sign(spot.z || 1) * 2.2, y: 1.6 };
      }
      taker.x = spot.x - (gxOpp - spot.x) / Math.max(1, dGoal) * 1.6; taker.z = spot.z - (-spot.z) / Math.max(1, dGoal) * 1.6;
    }
    sp.taker = taker;
    if (taker) { taker.face = Math.atan2(b.x - taker.x, b.z - taker.z); if (type === 'penalty' || sp.direct) taker.face = Math.atan2(gxOpp - taker.x, -taker.z); }
    if (t.human && taker) setControl(m, t, taker);
    if (o.human) { const near = nearest(o, (p) => !p.gk && !p.wallMember); if (near && type !== 'penalty') setControl(m, o, near); }
    m.players.forEach((p) => { p.tx = p.x; p.tz = p.z; p.wallHold = p.wallMember; p.wallMember = false; });
    if (sp.wall) sp.wall.forEach((p) => (p.wallHold = true));
    if (type === 'corner') sp.aim = { x: gxOpp - t.dir * 8, z: 0 };
    if (type !== 'kickoff') {
      if (type === 'corner') toast(m, 'CORNER', 'info', 1.4);
      else if (type === 'goalkick') toast(m, 'GOAL KICK', 'info', 1.2);
      else if (type === 'throwin') toast(m, 'THROW-IN', 'info', 1.0);
      else if (type === 'freekick') toast(m, sp.direct ? 'FREE KICK' : 'FREE KICK', 'info', 1.2);
    }
  }
  E.startSetPiece = startSetPiece;

  function setPieceUpdate(m, dt) {
    const sp = m.sp; if (!sp) return;
    sp.t += dt;
    const t = m.teams[sp.team], taker = sp.taker, b = m.ball;
    if (!taker || taker.off) { m.state = 'play'; m.sp = null; return; }
    // keep players still (light idle)
    m.players.forEach((p) => { p.vx = p.vz = 0; p.speed = 0; });
    if (sp.type === 'throwin') { b.held = taker; b.x = taker.x; b.z = M.clamp(taker.z, -PW + 0.15, PW - 0.15); b.y = 2.15; setAnim(taker, 'hold', 1); taker.anim.type = 'throw'; taker.anim.t = 0; }
    if (sp.t < sp.ready) return;
    if (t.human && m.pens == null) humanSetPiece(m, t, sp, dt);
    else if (t.human && m.pens) humanSetPiece(m, t, sp, dt);
    else if (sp.t > (sp.type === 'penalty' ? 2.2 : sp.type === 'kickoff' ? 1.2 : 1.6)) GF.AI.takeSetPiece(m, sp);
    // human goalkeeper dive choice on penalties
    const o = m.teams[1 - sp.team];
    if (sp.type === 'penalty' && o.human) {
      const d = E.inputDir(m);
      if (d.mag > 0.4) {
        const gk = E.gkOf(o);
        if (gk) { const side = Math.sign(d.x * -1 * (o.dir)) || 0; sp.humanDive = M.clamp(-o.dir * IN.axis.x, -1, 1); }
      }
    }
  }
  function humanSetPiece(m, t, sp, dt) {
    const taker = sp.taker, b = m.ball;
    const dir = E.inputDir(m);
    const mods = { finesse: IN.down('finesse'), chip: IN.down('chip') };
    const gx = E.oppGoalX(m, t.ti);
    if (sp.type === 'penalty' || (sp.type === 'freekick' && sp.direct)) {
      // aim reticle in goal (screen-relative left/right maps to goal z)
      const cam = m.cam;
      const rx = -(cam.tz - cam.z), rz = cam.tx - cam.x; const rl = Math.hypot(rx, rz) || 1;
      const right = { x: rx / rl, z: rz / rl };
      sp.aim.z = M.clamp(sp.aim.z + right.z * IN.axis.x * dt * 4.5, -4.2, 4.2);
      sp.aim.y = M.clamp(sp.aim.y + IN.axis.y * dt * 2.2, 0.2, 3.0);
      if (IN.pressed('shoot')) sp.charging = 0;
      if (sp.charging !== undefined && IN.down('shoot')) sp.charging = Math.min(1.2, sp.charging + dt);
      t.chargeView = sp.charging !== undefined ? { btn: 'shoot', t: sp.charging } : null;
      if (sp.charging !== undefined && IN.released('shoot')) {
        const pw = M.clamp(sp.charging / 1.0, 0.15, 1);
        sp.charging = undefined; t.chargeView = null;
        setPieceShot(m, taker, pw, sp.aim.z, sp.aim.y, mods.finesse || sp.type === 'freekick');
        return;
      }
      if (sp.type === 'freekick' && (IN.released('pass') || IN.released('lob'))) {
        const btn = IN.released('pass') ? 'pass' : 'lob';
        b.owner = taker; E.doAction(m, taker, btn, 0.5, dir, mods); b.owner = null;
      }
      return;
    }
    if (sp.type === 'corner') {
      sp.aim.x = M.clamp(sp.aim.x + dir.x * dt * 14, gx - t.dir * 18, gx - t.dir * 2);
      if (t.dir < 0) sp.aim.x = M.clamp(sp.aim.x, gx + 2, gx + 18); else sp.aim.x = M.clamp(sp.aim.x, gx - 18, gx - 2);
      sp.aim.z = M.clamp(sp.aim.z + dir.z * dt * 14, -18, 18);
      if (IN.released('lob') || IN.released('shoot')) {
        const pw = M.clamp(IN.hold('lob') || IN.hold('shoot'), 0.3, 1);
        const tgt = E.active(t).filter((q) => q !== taker).sort((a, c) => Math.hypot(a.x - sp.aim.x, a.z - sp.aim.z) - Math.hypot(c.x - sp.aim.x, c.z - sp.aim.z))[0];
        b.owner = taker;
        E.passLob(m, taker, null, pw, { x: sp.aim.x, z: sp.aim.z }, true);
        if (tgt && Math.hypot(tgt.x - sp.aim.x, tgt.z - sp.aim.z) < 6) m.ball.pass && (m.ball.pass.to = tgt);
        m.ball.offside = null;
        return;
      }
      if (IN.released('pass')) { b.owner = taker; E.doAction(m, taker, 'pass', 0.3, dir, mods); m.ball.offside = null; }
      return;
    }
    // throw-in / goal kick / kickoff / indirect free kick: pass or lob in direction
    const btns = ['pass', 'lob', 'through', 'shoot'];
    for (const btn of btns) {
      if (IN.released(btn)) {
        const pw = M.clamp(IN.hold(btn), 0.2, 1);
        if (sp.type === 'throwin') { b.held = null; b.owner = taker; b.y = 2.0; setAnim(taker, 'throw', 0.5); }
        else b.owner = taker;
        if (sp.type === 'kickoff' && dir.mag < 0.3) dir = { x: -t.dir, z: 0.3, mag: 1 };
        const ok = E.doAction(m, taker, btn === 'shoot' && sp.type !== 'freekick' ? 'lob' : btn, sp.type === 'throwin' ? Math.min(pw, 0.6) : pw, dir, mods);
        if (sp.type === 'throwin' || sp.type === 'goalkick' || sp.type === 'corner') m.ball.offside = null;
        if (sp.type === 'throwin') { const b2 = m.ball; const s = Math.hypot(b2.vx, b2.vz); if (s > 16) { b2.vx *= 16 / s; b2.vz *= 16 / s; } b2.vy = Math.max(b2.vy, 2.5); }
        return;
      }
    }
  }
  function setPieceShot(m, taker, power, aimZ, aimY, curve) {
    const b = m.ball, t = m.teams[taker.team];
    const gx = E.oppGoalX(m, taker.team);
    b.owner = null;
    const dist = Math.hypot(gx - b.x, b.z);
    const acc = 1 - taker.a.sho / 100;
    let sig = 0.15 + acc * 1.6 + dist * 0.02;
    const sweet = Math.abs(power - 0.62);
    sig += sweet * 1.6;
    if (m.sp && m.sp.type === 'penalty') sig *= 0.6;
    let tz = aimZ + M.gauss() * sig * 0.5, ty = aimY + M.gauss() * sig * 0.35 + Math.max(0, power - 0.85) * 3;
    ty = Math.max(0.15, ty);
    const hs = (m.sp && m.sp.type === 'penalty') ? 17 + power * 12 : 16 + power * 12;
    const spin = curve && m.sp && m.sp.type === 'freekick' ? (aimZ - b.z > 0 ? -1 : 1) * t.dir * 1.25 : 0;
    const v = solveThrough({ x: b.x, y: BR, z: b.z }, gx, ty, tz, hs, spin);
    const pen = m.sp && m.sp.type === 'penalty';
    const xg = pen ? 0.76 : E.xg(m, taker, b.x, b.z, false);
    face(taker, gx, tz);
    const onTarget = Math.abs(tz) < GW && ty < GH;
    const sp = m.sp;
    kickBall(m, taker, v.vx, v.vy, v.vz, spin, 'shot', { shot: true, xg, noOffside: pen, onTarget });
    if (pen) penaltyKeeper(m, taker, tz, ty, sp);
  }
  E.setPieceShot = setPieceShot;
  function penaltyKeeper(m, taker, tz, ty, sp) {
    const o = m.teams[1 - taker.team];
    const gk = E.gkOf(o); if (!gk) return;
    let side;
    if (o.human && sp && sp.humanDive !== undefined) side = sp.humanDive * 2.6;
    else {
      const guessRight = Math.random() < 0.3 + (gk.a.gk - 75) * 0.01;
      side = guessRight ? M.clamp(tz, -3, 3) : [-2.6, 0, 2.6][M.randInt(0, 2)];
    }
    const reach = Math.abs(tz - side) < 1.5 && ty < 2.3;
    gk.dive = { t: 0, delay: 0.05, tz: side, ty: Math.min(2.2, Math.max(0.3, ty)), save: reach && Math.random() < (Math.abs(tz) > 2.4 ? 0.3 : 0.5), catch: Math.random() < 0.3, done: false, dur: 1.1, pen: true };
    if (Math.abs(side) > 0.5) setAnim(gk, 'dive', 1.1, { side: Math.sign((side - gk.z) * o.dir) || 1, h: Math.max(0.2, gk.dive.ty - 0.9) });
  }

  // ======================= goalkeepers =======================
  function gkUpdate(m, gk, dt) {
    const t = m.teams[gk.team], b = m.ball, og = ownGoalX(m, gk.team);
    if (b.held === gk) {
      gk.gkHold += dt;
      setAnim(gk, 'hold', 1); gk.anim.t = 0;
      b.x = gk.x + Math.sin(gk.face) * 0.35; b.z = gk.z + Math.cos(gk.face) * 0.35; b.y = 1.15; b.vx = b.vy = b.vz = 0;
      gk.want = { x: 0, z: 0, spd: 0 };
      // move to edge of box slowly
      const wantX = og + t.dir * 8;
      if (Math.abs(gk.x - og) < 8) gk.want = { x: t.dir, z: 0, spd: 2 };
      face(gk, gk.x + t.dir * 5, gk.z * 0.5);
      const limit = t.human ? 4.0 : 1.2 + Math.random() * 0.02;
      if (!t.human || m.cfg.mode === 'training') { if (gk.gkHold > limit) GF.AI.gkDistribute(m, gk); }
      else if (gk.gkHold > limit) GF.AI.gkDistribute(m, gk);
      return;
    }
    // dive in progress
    if (gk.dive) {
      const d = gk.dive;
      d.t += dt;
      if (d.t > d.delay && !d.done) {
        const dz = d.tz - gk.z;
        const sp = 5.2 + gk.a.gk * 0.02;
        const step = Math.sign(dz) * Math.min(Math.abs(dz), sp * dt);
        gk.z += step;
        if (d.tx !== undefined) gk.x += M.clamp(d.tx - gk.x, -sp * dt, sp * dt);
        gk.vx = 0; gk.vz = step / dt;
        if (Math.abs(dz) > 1.0 && (!gk.anim || gk.anim.type !== 'dive')) setAnim(gk, 'dive', 1.0, { side: Math.sign(dz * t.dir) || 1, h: Math.max(0.1, d.ty - 0.9) });
        // contact
        const hx = gk.x, hz = gk.z + Math.sign(dz) * 0.3, hy = M.clamp(b.y, 0.2, 2.3);
        const near = Math.hypot(b.x - hx, b.z - hz) < 1.0 + (gk.anim && gk.anim.type === 'dive' ? 0.6 : 0.2) && Math.abs(b.y - d.ty) < 1.2;
        const body = Math.hypot(b.x - gk.x, b.z - gk.z) < 0.55 && b.y < 1.95;
        if (body && !d.save) { d.save = true; d.catch = Math.hypot(b.vx, b.vz) < 20; }
        if ((near || body) && !b.owner && !b.held) {
          d.done = true;
          if (d.save) {
            const ts = m.teams[1 - gk.team];
            const bs = Math.hypot(b.vx, b.vy, b.vz);
            gk.st.saves++; t.stats.saves++;
            if (b.shot) { const shooter = b.shot.by; if (shooter) { shooter.st.onT++; ts.stats.onT++; } b.shot = null; }
            if (d.catch && bs < 24) {
              b.held = gk; b.owner = null; b.vx = b.vy = b.vz = 0; b.pass = null; b.offside = null; gk.gkHold = 0; b.lastTouch = gk;
              m.possTeam = gk.team; toast(m, 'SAVE!', 'info', 1.2);
              if (t.human) setControl(m, t, gk);
            } else {
              // parry — or tip it behind for a corner
              const away = t.dir;
              const side = Math.sign(b.z - 0.0001 * Math.random()) || 1;
              if (Math.random() < 0.42 && (b.y > 1.3 || Math.abs(b.z) > 1.4)) {
                if (b.y > 1.3) { b.vx = -away * (3 + Math.random() * 2); b.vy = 6.5 + Math.random(); b.vz = side * (1 + Math.random() * 2); }
                else { b.vx = -away * (2 + Math.random()); b.vy = 1 + Math.random() * 2; b.vz = side * (11 + Math.random() * 3); }
              } else { b.vx = away * (1.5 + Math.random() * 4); b.vz = side * (6 + Math.random() * 6); b.vy = 2.5 + Math.random() * 4; }
              b.lastTouch = gk; b.pass = null; b.offside = null;
              toast(m, 'GREAT SAVE!', 'info', 1.4);
            }
            A.ooh(); A.kick(0.5);
            evt(m, 'save', { team: gk.team, player: gk.data.short });
            gk.cool = 0.3;
          }
        }
      }
      if (d.t > d.dur + 0.5) { gk.dive = null; gk.down = d.pen ? 0 : 0.4; }
      return;
    }
    // shot detection
    if (!b.owner && !b.held && m.state === 'play') {
      const towards = b.vx * -t.dir;
      if (towards > 5 && b.lastTouch && b.lastTouch.team !== gk.team && (!gk.lastShotId || gk.lastShotId !== (b.shot ? b.shot.id : -1) || !b.shot)) {
        const pred = m.pred;
        let cross = null, atKeeper = null;
        for (const s of pred) {
          if (!atKeeper && (s.x - gk.x) * -t.dir >= 0) atKeeper = s;
          if ((s.x - og) * -t.dir >= 0) { cross = s; break; }
        }
        if (cross && atKeeper && cross.t < 2.2 && Math.abs(cross.z) < GW + 1.2 && cross.y < GH + 0.8) {
          const onTarget = Math.abs(cross.z) < GW && cross.y < GH;
          if (b.shot && gk.lastShotId === b.shot.id) { /* already decided */ }
          else {
            gk.lastShotId = b.shot ? b.shot.id : -1;
            const bs = Math.hypot(b.vx, b.vy, b.vz);
            let rating = gk.a.gk + (t.human ? 0 : (m.cfg.home.human !== m.cfg.away.human ? m.diff.gk : 0));
            const reaction = M.clamp(0.3 - (rating - 60) * 0.004, 0.1, 0.32);
            const dz = atKeeper.z - gk.z;
            const avail = Math.max(0, atKeeper.t - reaction);
            const reach = 1.8 + (5.2 + rating * 0.024) * avail;
            const can = Math.abs(dz) <= reach && atKeeper.y < 2.65;
            const close = Math.hypot(b.x - og, b.z);
            let p = can ? 0.91 + (rating - 75) * 0.02 - Math.max(0, bs - 24) * 0.02 - (Math.abs(atKeeper.z) > 2.8 ? 0.16 : 0) - (atKeeper.y > 1.95 ? 0.06 : 0) + (Math.abs(dz) < 1.2 ? 0.2 : 0) : 0.04;
            if (close > 22) p += 0.18; else if (close < 8) p -= 0.1;
            p = M.clamp(p, 0.02, 0.97);
            const willSave = onTarget ? Math.random() < p : Math.random() < 0.15;
            if (onTarget || Math.abs(cross.z) < GW + 0.6) {
              gk.dive = { t: 0, delay: reaction, tz: M.clamp(atKeeper.z, -GW - 0.4, GW + 0.4), ty: atKeeper.y, save: willSave, catch: Math.random() < 0.5 + (rating - 70) * 0.02 && bs < 27 && Math.abs(dz) < 1.9 && atKeeper.y < 2.0, done: false, dur: 1.1 };
            }
            if (b.shot) b.shot.onTarget = onTarget;
          }
          return;
        }
      }
    }
    // positioning / claiming
    GF.AI.gkPosition(m, gk, dt);
    // collect loose / slow balls in own box with hands
    if (!b.owner && !b.held && m.state === 'play') {
      const inBox = Math.abs(b.x - og) < 16.5 && Math.abs(b.z) < 20;
      const d = Math.hypot(b.x - gk.x, b.z - gk.z);
      if (inBox && d < 1.3 && b.y < 2.6 && gk.cool <= 0) {
        const bs = Math.hypot(b.vx, b.vz);
        const fromTeammate = b.lastTouch && b.lastTouch.team === gk.team && m.lastKick && m.lastKick.by === b.lastTouch && b.pass;
        if (fromTeammate) { gainPossession(m, gk); return; } // back-pass: feet
        if (bs < 26) {
          b.held = gk; b.owner = null; b.vx = b.vy = b.vz = 0; gk.gkHold = 0; b.lastTouch = gk; b.offside = null;
          if (b.shot && b.shot.team !== gk.team) { const sh = b.shot.by; if (sh) { sh.st.onT++; m.teams[sh.team].stats.onT++; } gk.st.saves++; t.stats.saves++; b.shot = null; }
          b.pass = null; m.possTeam = gk.team;
          if (t.human) setControl(m, t, gk);
        }
      } else if (!inBox && d < 0.9 && b.y < 0.9 && gk.cool <= 0) gainPossession(m, gk);
    }
    // keeper with ball at feet (back-pass): AI clears
    if (b.owner === gk) { gk.holdT += dt; if (gk.holdT > (t.human ? 99 : 0.6)) GF.AI.carrierDecide(m, gk, true); }
  }

  // ======================= out of play / goals =======================
  function checkBallBounds(m, prevX) {
    const b = m.ball;
    if (m.state !== 'play') return;
    // posts & crossbar
    [-1, 1].forEach((s) => {
      const gx = s * PL;
      [-GW, GW].forEach((pz) => {
        const dx = b.x - gx, dz = b.z - pz, d = Math.hypot(dx, dz);
        if (d < BR + 0.06 && b.y < GH) {
          const nx = dx / d, nz = dz / d, vn = b.vx * nx + b.vz * nz;
          if (vn < 0) { b.vx -= 1.6 * vn * nx; b.vz -= 1.6 * vn * nz; b.x = gx + nx * (BR + 0.07); b.z = pz + nz * (BR + 0.07); A.post(); toast(m, 'OFF THE POST!', 'info'); m.excite = 1; A.ooh(); }
        }
      });
      if (Math.abs(b.z) < GW) {
        const dx = b.x - gx, dy = b.y - GH, d = Math.hypot(dx, dy);
        if (d < BR + 0.06) {
          const nx = dx / d, ny = dy / d, vn = b.vx * nx + b.vy * ny;
          if (vn < 0) { b.vx -= 1.6 * vn * nx; b.vy -= 1.6 * vn * ny; b.x = gx + nx * (BR + 0.07); b.y = GH + ny * (BR + 0.07); A.post(); toast(m, 'OFF THE BAR!', 'info'); A.ooh(); }
        }
      }
    });
    // goal?
    if (!m.goalPending && Math.abs(prevX) < PL && Math.abs(b.x) >= PL) {
      if (Math.abs(b.z) < GW - BR * 0.5 && b.y < GH - BR * 0.5) {
        goalScored(m, b.x > 0 ? 1 : -1);
        return;
      }
    }
    if (m.goalPending) {
      // net collisions
      const s = Math.sign(b.x);
      if (Math.abs(b.x) > PL + 1.9) { b.x = s * (PL + 1.9); b.vx *= -0.1; b.vz *= 0.3; A.net(); }
      if (Math.abs(b.z) > GW - BR) { b.z = Math.sign(b.z) * (GW - BR); b.vz *= -0.2; }
      if (b.y > GH - BR) { b.y = GH - BR; b.vy *= -0.2; }
      return;
    }
    const last = b.lastTouch;
    const out = Math.abs(b.z) > PW + BR || Math.abs(b.x) > PL + BR;
    if (out && m.fkc) { fkcMiss(m); return; }
    if (out && m.mode === 'training') { if (b.shot) { A.ooh(); toast(m, 'WIDE', '', 1.2); } resetTraining(m); return; }
    if (Math.abs(b.z) > PW + BR) {
      const team = last ? 1 - last.team : 0;
      m.ball.pass && failPass(m);
      A.whistle('short');
      startSetPiece(m, 'throwin', team, { x: M.clamp(b.x, -PL + 1, PL - 1), z: Math.sign(b.z) * PW });
      return;
    }
    if (Math.abs(b.x) > PL + BR) {
      const end = Math.sign(b.x);
      // team defending this end
      const defTeam = m.teams[0].dir === end ? 1 : 0;
      const atkTeam = 1 - defTeam;
      if (b.shot) { A.ooh(); toast(m, 'WIDE', '', 1.2); }
      b.pass && failPass(m);
      if (last && last.team === defTeam) startSetPiece(m, 'corner', atkTeam, { x: end * PL, z: Math.sign(b.z) * PW });
      else startSetPiece(m, 'goalkick', defTeam, { x: end * PL, z: b.z });
      return;
    }
  }
  function failPass(m) { m.ball.pass = null; }

  function goalScored(m, end) {
    const b = m.ball;
    const defTeam = m.teams[0].dir === end ? 1 : 0;
    const atk = 1 - defTeam;
    const t = m.teams[atk];
    m.goalPending = true;
    if (m.pens) { A.net(); A.roar(0.9, 3); return; }
    if (m.fkc) {
      const corner = Math.abs(b.z) > 2.4 ? 50 : 0, top = b.y > 1.7 ? 50 : 0;
      const pts = 100 + corner + top;
      m.fkc.score += pts; m.fkc.results.push(pts);
      toast(m, `GOAL! +${pts}`, 'big', 1.8);
      A.net(); A.roar(1, 3.5);
      m.state = 'goal'; m.stateT = 3.4; m.celebrator = null; m.lastGoal = { team: atk };
      return;
    }
    if (m.mode === 'training') {
      toast(m, 'GOAL!', 'big', 1.6); A.net(); A.roar(1, 3);
      m.state = 'goal'; m.stateT = 3.6; m.celebrator = null; m.lastGoal = { team: atk };
      return;
    }
    t.score++;
    const last = b.lastTouch;
    let scorer = last, own = false;
    if (!last || last.team !== atk) { own = true; }
    let assist = null;
    if (!own && scorer && scorer.lastPasser && m.time - scorer.lastPassT < 12 && scorer.lastPasser.team === atk) assist = scorer.lastPasser;
    if (!own && scorer) scorer.st.goals++;
    if (assist) assist.st.assists++;
    if (b.shot && b.shot.by) { b.shot.by.st.onT++; t.stats.onT++; }
    b.shot = null;
    const gk = E.gkOf(m.teams[defTeam]); if (gk) gk.st.conceded++;
    m.lastGoal = { team: atk, scorer: scorer, own, assist, min: E.minute(m), clock: E.clockText(m) };
    evt(m, 'goal', { team: atk, player: own ? (last ? last.data.short + ' (OG)' : 'Own goal') : scorer.data.short, assist: assist ? assist.data.short : null, own });
    A.net(); A.roar(1, 5.5); A.whistle('short');
    m.crowdT = 4;
    m.state = 'goal'; m.stateT = 0; m.stoppage += 45;
    m.celebrator = own ? null : scorer;
    m.celebStyle = M.randInt(0, 4);
    m.celebChosen = false;
    if (m.celebrator) {
      const cx = Math.sign(m.celebrator.x || 1) * (PL - 8), cz = (m.celebrator.z > 0 ? 1 : 1) * 30;
      m.celebTarget = { x: cx, z: cz };
    }
    m.replay.goalBuf = m.replay.buf.slice();
    if (m.fkc) m.fkc.scored = true;
  }

  // ======================= substitutions =======================
  E.queueSub = function (m, ti, outP, inData) {
    const t = m.teams[ti];
    if (t.subsLeft <= 0) return false;
    if (m.pendingSubs.some((s) => s.out === outP || s.in === inData)) return false;
    m.pendingSubs.push({ ti, out: outP, in: inData });
    if (m.state === 'setpiece' || m.state === 'halftime' || m.state === 'intro') applyPendingSubs(m);
    else toast(m, 'Substitution ready — at next stoppage', 'info', 1.6);
    return true;
  };
  function applyPendingSubs(m) {
    const list = m.pendingSubs; m.pendingSubs = [];
    list.forEach((s) => {
      const t = m.teams[s.ti];
      if (t.subsLeft <= 0 || s.out.off) return;
      t.subsLeft--;
      const np = addPlayer(m, t, s.in, s.out.slot);
      np.x = s.out.x; np.z = s.out.z; np.face = s.out.face;
      s.out.off = true; s.out.subbedOff = true; s.out.st.minsOut = E.minute(m);
      np.st.minsIn = E.minute(m);
      t.bench = t.bench.filter((d) => d !== s.in);
      t.bench.push(s.out.data); t.benchUsed = (t.benchUsed || []).concat([s.out.data]);
      if (t.ctrl === s.out) setControl(m, t, np);
      m.stoppage += 25;
      toast(m, `SUB ${t.short}: ${s.in.short} ⇄ ${s.out.data.short}`, 'info', 2.4);
      evt(m, 'sub', { team: s.ti, player: s.in.short, out: s.out.data.short });
    });
  }
  E.applyPendingSubs = applyPendingSubs;
  function aiSubs(m) {
    m.teams.forEach((t) => {
      if (t.human && !m.cfg.autoSubsHuman) {
        // auto-sub injured players for human team
        E.active(t).filter((p) => p.injured && !p.subQueued).forEach((p) => {
          const rep = bestBench(t, p); if (rep && t.subsLeft > 0) { p.subQueued = true; E.queueSub(m, t.ti, p, rep); }
        });
        return;
      }
      const min = m.clock / 60;
      E.active(t).forEach((p) => {
        if (p.subQueued || t.subsLeft <= 0) return;
        const need = p.injured || (min > 58 && p.stamina < 62 && Math.random() < 0.004) || (min > 70 && p.stamina < 72 && Math.random() < 0.002) || (p.yellow && min > 60 && Math.random() < 0.002);
        if (need && !p.gk) { const rep = bestBench(t, p); if (rep) { p.subQueued = true; E.queueSub(m, t.ti, p, rep); } }
      });
    });
  }
  function bestBench(t, p) {
    const used = new Set((t.benchUsed || []).map((d) => d.name));
    return t.bench.filter((d) => !used.has(d.name) && d.pos !== 'GK').sort((a, c) => c.ovr * D.fit(c.pos, p.slotRole) - a.ovr * D.fit(a.pos, p.slotRole))[0];
  }

  // ======================= training modes =======================
  function setupTraining(m) {
    m.state = 'play'; m.period = 1; m.clock = 0;
    const t = m.teams[0];
    if (m.cfg.mode === 'freekick') {
      m.fkc = { n: 0, total: 8, score: 0, results: [], spots: [[24, -8], [22, 6], [27, 0], [20, -14], [25, 12], [30, -4], [19, 3], [28, 10]] };
      nextFreeKick(m);
    } else {
      const st = t.players.find((p) => p.role === 'FW') || t.players[1];
      m.ball.x = 0; m.ball.z = 0;
      E.gainPossession(m, st);
      st.x = -1; st.z = 0;
      m.state = 'play';
    }
  }
  function nextFreeKick(m) {
    const f = m.fkc;
    if (f.n >= f.total) { m.state = 'fulltime'; m.stateT = 0; if (m.cfg.onEnd) m.cfg.onEnd(E.result(m)); return; }
    const [d, z] = f.spots[f.n];
    const t = m.teams[0];
    // need an opposing wall: create a temporary defending team from team 1 players
    const o = m.teams[1];
    while (E.active(o).length < 6) {
      const data = o.bench.find((x) => x.pos !== 'GK' && !o.players.some((p) => p.data === x)) || o.bench[0];
      addPlayer(m, o, data, Math.min(o.players.length, 10));
    }
    f.scored = false; f.t = 0;
    o.players.forEach((p) => { p.off = false; });
    m.goalPending = false;
    startSetPiece(m, 'freekick', 0, { x: E.oppGoalX(m, 0) - t.dir * d, z });
    // only the wall and the keeper stay on the pitch
    o.players.forEach((p) => { if (!p.gk && !(m.sp.wall || []).includes(p)) p.off = true; });
    t.players.forEach((p) => { if (p !== m.sp.taker && !p.gk) { p.x = E.oppGoalX(m, 0) - t.dir * M.rand(13, 17); p.z = M.rand(-14, 14); p.tx = p.x; p.tz = p.z; } });
    f.n++;
  }

  // ======================= main update =======================
  E.update = function (m, dtReal) {
    if (m.paused) return;
    const dt = Math.min(dtReal, 1 / 20);
    m.time += dt; m.stateT += dt;
    m.toasts.forEach((tt) => (tt.t += dt)); m.toasts = m.toasts.filter((tt) => tt.t < tt.dur);
    m.crowdBounce = m.crowdT > 0 ? Math.abs(Math.sin(m.time * 9)) * 0.004 : 0;
    if (m.crowdT > 0) m.crowdT -= dt;
    m.excite = Math.max(0, m.excite - dt * 0.4);
    switch (m.state) {
      case 'intro':
        updateCamera(m, dt);
        if (m.stateT > (m.introLen || 2.5) || (m.stateT > 0.6 && (IN.pressed('confirm') || IN.pressed('pass')))) { m.state = 'setpiece'; m.stateT = 0; A.whistle('long'); if (m.sp) m.sp.t = 0; }
        return;
      case 'halftime': case 'fulltime': case 'break':
        updateCamera(m, dt);
        animatePlayers(m, dt, true);
        return;
      case 'replay':
        updateReplay(m, dt);
        return;
      case 'goal':
        updateGoal(m, dt);
        stepWorld(m, dt);
        updateCamera(m, dt);
        return;
    }
    // play / setpiece
    // on-the-fly mentality (keys 1-5, or L3 / R3 on a controller)
    m.teams.forEach((t) => {
      if (!t.human) return;
      for (let i = 1; i <= 5; i++) if (IN.pressed('m' + i)) E.setMentality(m, t, i - 1);
      if (IN.pressed('mentUp')) E.setMentality(m, t, Math.min(4, t.mentality + 1));
      if (IN.pressed('mentDown')) E.setMentality(m, t, Math.max(0, t.mentality - 1));
    });
    if (m.state === 'setpiece') setPieceUpdate(m, dt);
    m.pred = E.predict(m.ball, 2.5, 1 / 30);
    if (m.state === 'play') {
      m.teams.forEach((t) => { if (t.human) humanUpdate(m, t, dt); });
      GF.AI.update(m, dt);
    } else {
      m.teams.forEach((t) => { if (t.human && t.ctrl && m.sp && t.ctrl !== m.sp.taker && !m.pens) humanMoveOnly(m, t, dt); });
    }
    stepWorld(m, dt);
    // possession time
    if (m.state === 'play') {
      const pt = m.ball.owner ? m.ball.owner.team : m.ball.held ? m.ball.held.team : m.possTeam;
      m.teams[pt].stats.poss += dt;
      if (m.advantage) { m.advantage.t += dt; if (m.advantage.t > 3) m.advantage = null; }
    }
    // clock
    if (!m.training && m.state !== 'goal' && !m.pens) updateClock(m, dt);
    if (m.training && m.fkc) updateFKC(m, dt);
    if (m.mode === 'training' && m.state === 'setpiece' && m.sp && m.sp.type !== 'freekick') { m.state = 'play'; m.sp = null; }
    if (m.pens) updatePens(m, dt);
    // stamina
    m.players.forEach((p) => {
      if (p.off) return;
      const sprinting = p.speed > 6.2;
      p.fatigue = Math.min(40, p.fatigue + dt * m.timeScale / 60 * 0.17 * (1.2 - p.a.phy / 200));
      if (sprinting) p.stamina -= dt * 1.4 * (1.15 - p.a.phy / 200);
      else p.stamina += dt * (p.speed < 2 ? 1.6 : 0.6);
      p.stamina = M.clamp(p.stamina, 15, 100 - p.fatigue);
    });
    if (Math.floor(m.time * 2) !== Math.floor((m.time - dt) * 2)) aiSubs(m);
    updateCamera(m, dt);
    recordReplay(m, dt);
    // crowd excitement: ball near goals
    const ex = Math.max(m.excite, 1 - Math.min(1, (PL - Math.abs(m.ball.x)) / 30) * 1.0);
    m.crowdLevel = ex;
  };

  function humanMoveOnly(m, t, dt) {
    const p = t.ctrl; if (!p || p.off || p.wallHold) return;
    const d = E.inputDir(m);
    if (d.mag > 0.1) { p.want = { x: d.x, z: d.z, spd: maxSpeed(m, p, IN.down('sprint')) * Math.min(1, d.mag) }; p.humanMoved = true; }
  }

  function humanUpdate(m, t, dt) {
    const b = m.ball;
    let p = t.ctrl;
    if (!p || p.off) { E.switchPlayer(m, t); p = t.ctrl; if (!p) return; }
    const hasBall = b.owner === p || b.held === p;
    const oppHas = (b.owner && b.owner.team !== t.ti) || (b.held && b.held.team !== t.ti);
    // shot wind-up: press shoot again just before contact for a timed finish
    if (t.windup) {
      const w = t.windup;
      w.t += dt;
      if (b.owner !== w.p) t.windup = null;
      else {
        if (IN.pressed('shoot') && w.press == null) w.press = w.t;
        if (w.t >= w.dur) {
          t.windup = null;
          let timed = 0;
          if (w.press != null) timed = w.dur - w.press <= 0.09 ? 1 : -1;
          t.timedFx = timed ? { kind: timed > 0 ? 'green' : 'red', t: m.time } : null;
          E.doAction(m, w.p, 'shoot', M.clamp(w.power + (timed > 0 ? 0.04 : 0), 0.12, 1), w.d, Object.assign({}, w.mods, { timed, noAnim: true }));
        }
        p.want = { x: 0, z: 0, spd: Math.min(p.speed, 4) };
        return;
      }
    }
    // switching
    if (IN.pressed('switch') && !hasBall) { E.switchPlayer(m, t); p = t.ctrl; }
    // auto switch when ball far and opponent has it
    if (!hasBall && m.cfg.autoSwitch !== false) {
      if (p.gk && b.held !== p) { E.switchPlayer(m, t); p = t.ctrl; }
      else if (m.time - (p.ctrlT || 0) > 1.2) {
        const target = oppHas ? (b.owner || b.held) : b;
        const myD = Math.hypot(p.x - target.x, p.z - target.z);
        if (myD > 14) {
          let best = null, bd = 1e9;
          E.active(t).forEach((q) => { if (q.gk || q === p) return; const d = Math.hypot(q.x - target.x, q.z - target.z); if (d < bd) { bd = d; best = q; } });
          if (best && bd < myD - 9) setControl(m, t, best), (p = best);
        }
      }
    }
    const d = E.inputDir(m);
    const sprint = IN.down('sprint');
    const mods = { finesse: IN.down('finesse'), chip: IN.down('chip') };
    p.jockey = false;
    // movement
    if (p.slide || p.down > 0) return;
    let spd = maxSpeed(m, p, sprint) * Math.min(1, d.mag * 1.2);
    let want = { x: d.x, z: d.z, spd: d.mag > 0.1 ? spd : 0 };
    if (hasBall && p.gk && b.held === p) {
      want.spd = 0;
      ['pass', 'lob', 'shoot', 'through'].forEach((btn) => { if (IN.released(btn)) E.doAction(m, p, btn, 0.6, d, mods); });
      p.want = want;
      return;
    }
    if (hasBall) {
      if (IN.pressed('skill') || IN.skillDir) doSkill(m, p, IN.skillDir ? E.inputDirFrom(m, IN.skillDir) : d);
      // charge & release actions
      ['shoot', 'pass', 'lob', 'through'].forEach((btn) => {
        if (IN.pressed(btn) && !t.windup) t.charge = { btn, t: 0 };
      });
      if (t.charge) {
        if (IN.down(t.charge.btn)) t.charge.t += dt;
        const max = t.charge.btn === 'shoot' ? 1.15 : 1.0;
        if (IN.released(t.charge.btn) || t.charge.t > max + 0.25) {
          const power = M.clamp(t.charge.t / (t.charge.btn === 'pass' ? 0.9 : 1.0), t.charge.btn === 'shoot' ? 0.12 : 0.15, 1);
          const btn = t.charge.btn; t.charge = null;
          if (btn === 'shoot' && !p.gk) {
            t.windup = { p, power, d, mods, t: 0, dur: 0.16, press: null };
            setAnim(p, 'kick', 0.46);
          } else E.doAction(m, p, btn, power, d, mods);
        }
      }
      if (p.skill) want = { x: p.skill.dx, z: p.skill.dz, spd: p.skill.spd };
    } else {
      t.charge = null;
      if (oppHas) {
        const car = b.owner || b.held;
        if (IN.down('pass') && car) {
          // contain / jockey toward carrier
          const og = ownGoalX(m, t.ti);
          const gx = car.x + (og - car.x) * 0.06, gz = car.z * 0.94;
          const dx = gx - p.x, dz = gz - p.z, dl = Math.hypot(dx, dz);
          if (dl > 1.3) { want = { x: dx / dl, z: dz / dl, spd: maxSpeed(m, p, sprint || dl > 6) * (dl > 3 ? 1 : 0.6) }; }
          else want = { x: d.x * 0.5, z: d.z * 0.5, spd: d.mag * 3 };
          p.faceTarget = car; p.jockey = dl < 5 && !sprint;
        }
        if (IN.pressed('shoot')) E.tackle(m, p, 'stand');
        if (IN.pressed('lob')) E.tackle(m, p, 'slide');
        t.teamPress = IN.down('through');
      } else {
        // ball loose / in flight: buffer first-time actions
        ['shoot', 'pass', 'lob', 'through'].forEach((btn) => {
          if (IN.pressed(btn)) t.buffered = { btn, t: m.time, power: null, dir: d, mods };
          if (t.buffered && t.buffered.btn === btn && IN.released(btn)) {
            t.buffered.power = M.clamp(IN.hold(btn) / 1.0, 0.25, 1); t.buffered.dir = E.inputDir(m); t.buffered.mods = mods;
          }
        });
        if (t.buffered && m.time - t.buffered.t > 1.4) t.buffered = null;
        // receive assistance: if I'm the pass target and not moving, go meet the ball
        if (d.mag < 0.1 && b.pass && b.pass.to === p) {
          const ip = GF.AI.interceptPoint(m, p);
          if (ip) { const dx = ip.x - p.x, dz = ip.z - p.z, dl = Math.hypot(dx, dz); if (dl > 0.4) want = { x: dx / dl, z: dz / dl, spd: maxSpeed(m, p, dl > 4) }; }
        }
      }
    }
    p.want = want;
  }
  E.inputDirFrom = function (m, v) {
    const c = m.cam; let fx = c.tx - c.x, fz = c.tz - c.z; const l = Math.hypot(fx, fz) || 1; fx /= l; fz /= l;
    return { x: -fz * v.x + fx * v.y, z: fx * v.x + fz * v.y, mag: Math.hypot(v.x, v.y) };
  };
  function doSkill(m, p, dir) {
    if (p.skill || p.cool > 0) return;
    let dx = dir.x, dz = dir.z;
    if (dir.mag < 0.3) { dx = Math.sin(p.face); dz = Math.cos(p.face); }
    const fx = Math.sin(p.face), fz = Math.cos(p.face);
    const dot = dx * fx + dz * fz, crs = fx * dz - fz * dx;
    let kind;
    if (dot > 0.7) kind = 'burst'; else if (dot < -0.5) kind = 'drag'; else kind = 'side';
    const q = p.a.dri / 100;
    if (kind === 'drag') { p.face += Math.PI; p.vx *= -0.3; p.vz *= -0.3; p.skill = { t: 0, dur: 0.35, dx: -fx, dz: -fz, spd: 3 }; setAnim(p, 'skill', 0.35, { spin: 0 }); }
    else if (kind === 'side') { p.skill = { t: 0, dur: 0.45, dx, dz, spd: 6 + q * 2 }; setAnim(p, 'skill', 0.45, { spin: Math.sign(crs) * Math.PI }); }
    else { p.skill = { t: 0, dur: 0.4, dx: fx, dz: fz, spd: maxSpeed(m, p, true) * 1.12 }; setAnim(p, 'skill', 0.4, { spin: 0 }); }
    p.cool = 0.15;
    // wrong-foot nearby defenders
    m.players.forEach((o) => {
      if (o.team === p.team || o.off) return;
      const dd = E.dist(o, p);
      if (dd < 3 && Math.random() < 0.25 + q * 0.5 - o.a.def * 0.003) o.stun = 0.45 + q * 0.3;
    });
  }
  E.doSkill = doSkill;

  // ======================= world step =======================
  function stepWorld(m, dt) {
    const steps = 2, h = dt / steps;
    for (let s = 0; s < steps; s++) {
      m.players.forEach((p) => { if (!p.off) movePlayer(m, p, h); });
      const prevX = m.ball.x;
      updateBall(m, h);
      if (m.state === 'play' || m.state === 'goal') {
        m.teams.forEach((t) => { const gk = E.gkOf(t); if (gk) gkUpdate(m, gk, h); });
        checkPossession(m);
        contestBall(m, h);
        checkBallBounds(m, prevX);
      }
    }
    separatePlayers(m);
    animatePlayers(m, dt, false);
  }
  function movePlayer(m, p, dt) {
    if (p.cool > 0) p.cool -= dt;
    if (p.stun > 0) p.stun -= dt;
    if (p.down > 0) { p.down -= dt; p.vx *= 0.9; p.vz *= 0.9; p.x += p.vx * dt; p.z += p.vz * dt; p.speed = Math.hypot(p.vx, p.vz); return; }
    if (p.jumpT > 0) p.jumpT -= dt;
    if (p.slide) { updateSlide(m, p, dt); return; }
    if (p.dive && p.gk) { p.speed = Math.abs(p.vz); return; }
    if (p.skill) { p.skill.t += dt; if (p.skill.t > p.skill.dur) p.skill = null; }
    if (m.state === 'setpiece') { p.vx = p.vz = 0; p.speed = 0; return; }
    const w = p.want || { x: 0, z: 0, spd: 0 };
    let spd = w.spd || 0;
    if (p.stun > 0) spd *= 0.3;
    const tvx = w.x * spd, tvz = w.z * spd;
    const accel = (p.ctrl ? 13 : 10) + p.a.pac * 0.04;
    const dvx = tvx - p.vx, dvz = tvz - p.vz, dl = Math.hypot(dvx, dvz);
    const maxDv = (spd < Math.hypot(p.vx, p.vz) ? accel * 1.5 : accel) * dt;
    if (dl > maxDv) { p.vx += (dvx / dl) * maxDv; p.vz += (dvz / dl) * maxDv; } else { p.vx = tvx; p.vz = tvz; }
    p.x += p.vx * dt; p.z += p.vz * dt;
    p.speed = Math.hypot(p.vx, p.vz);
    // facing
    let fa = null;
    if (p.faceTarget) { fa = Math.atan2(p.faceTarget.x - p.x, p.faceTarget.z - p.z); p.faceTarget = null; }
    else if (p.speed > 0.6) fa = Math.atan2(p.vx, p.vz);
    else if (m.ball && !p.ctrl) fa = Math.atan2(m.ball.x - p.x, m.ball.z - p.z);
    if (fa !== null) {
      const turn = (m.ball.owner === p ? 6 + p.a.dri * 0.05 : 9) * dt;
      p.face += M.clamp(M.angleDiff(p.face, fa), -turn, turn);
    }
    // keep on field area
    p.x = M.clamp(p.x, -PL - 4, PL + 4); p.z = M.clamp(p.z, -PW - 3, PW + 3);
  }
  function separatePlayers(m) {
    const ps = m.players;
    for (let i = 0; i < ps.length; i++) {
      const a = ps[i]; if (a.off) continue;
      for (let j = i + 1; j < ps.length; j++) {
        const c = ps[j]; if (c.off) continue;
        const dx = c.x - a.x, dz = c.z - a.z, d2 = dx * dx + dz * dz;
        if (d2 < 0.49 && d2 > 1e-6) {
          const d = Math.sqrt(d2), push = (0.7 - d) * 0.5;
          const nx = dx / d, nz = dz / d;
          if (!a.wallHold && m.state !== 'setpiece') { a.x -= nx * push; a.z -= nz * push; }
          if (!c.wallHold && m.state !== 'setpiece') { c.x += nx * push; c.z += nz * push; }
        }
      }
    }
  }
  function animatePlayers(m, dt, idle) {
    m.players.forEach((p) => {
      if (p.off) return;
      p.phase += Math.max(0.6, p.speed) * dt * 1.55;
      if (p.anim) {
        p.anim.t += dt;
        if (p.anim.t > p.anim.dur && !['celebrate', 'hold'].includes(p.anim.type)) p.anim = null;
      }
      if (idle) { p.vx *= 0.9; p.vz *= 0.9; p.speed = Math.hypot(p.vx, p.vz); }
    });
  }
  function updateBall(m, dt) {
    const b = m.ball;
    if (b.held) {
      const p = b.held;
      if (p.gk) return; // handled in gkUpdate
      b.x = p.x; b.z = M.clamp(p.z, -PW + 0.15, PW - 0.15); b.y = 2.15; b.vx = b.vy = b.vz = 0;
      return;
    }
    if (b.owner) {
      const p = b.owner;
      if (p.off || p.down > 0) { releaseBall(m); return; }
      const fx = Math.sin(p.face), fz = Math.cos(p.face);
      const spdN = Math.min(1, p.speed / 8);
      const touch = Math.max(0, Math.sin(p.phase * 0.5)) * 0.35 * spdN;
      const reach = 0.42 + spdN * 0.25 + touch;
      const tx = p.x + fx * reach, tz = p.z + fz * reach;
      const k = 1 - Math.exp(-dt * (16 + p.a.dri * 0.12));
      const ox = b.x, oz = b.z;
      b.x += (tx - b.x) * k; b.z += (tz - b.z) * k; b.y = BR;
      b.vx = (b.x - ox) / dt; b.vz = (b.z - oz) / dt; b.vy = 0;
      b.rollX += (b.vz * dt) / BR; b.rollZ -= (b.vx * dt) / BR;
      return;
    }
    b.px = b.x; b.pz = b.z;
    stepBall(b, dt);
    b.rollX += (b.vz * dt) / BR; b.rollZ -= (b.vx * dt) / BR;
    // wall collision on free kicks
    m.players.forEach((p) => {
      if (p.off || !p.wallHold || (b.kickBy && b.kickBy.team === p.team)) return;
      const d = Math.hypot(b.x - p.x, b.z - p.z);
      const top = 1.85 + (p.jumpT > 0 ? Math.sin((0.7 - p.jumpT) / 0.7 * Math.PI) * 0.45 : 0);
      if (d < 0.32 && b.y < top && Math.hypot(b.vx, b.vz) > 4) {
        b.vx *= -0.3; b.vz *= -0.3 + M.rand(-0.4, 0.4); b.vy = Math.abs(b.vy) * 0.4 + 1.5; b.lastTouch = p; b.shot = null; A.kick(0.4); toast(m, 'HITS THE WALL', '', 1.2);
        b.pass = null; b.offside = null;
        p.wallHold = false;
      }
    });
    if (m.state === 'play' && Math.hypot(b.vx, b.vz) < 0.5 && m.time - (b.lastKickT || 0) > 1) m.players.forEach((p) => (p.wallHold = false));
  }

  // ======================= goal celebration & replay =======================
  function updateGoal(m, dt) {
    const c = m.celebrator, scT = m.teams[m.lastGoal.team];
    m.players.forEach((p) => {
      if (p.off) return;
      if (p === c) {
        const dx = m.celebTarget.x - p.x, dz = m.celebTarget.z - p.z, dl = Math.hypot(dx, dz);
        if (m.stateT < 2.2 && dl > 1.5) p.want = { x: dx / dl, z: dz / dl, spd: 7.5 };
        else { p.want = { x: 0, z: 0, spd: 0 }; if (!p.anim || p.anim.type !== 'celebrate') setAnim(p, 'celebrate', 99, { style: m.celebStyle }); }
        if (scT.human && !m.celebChosen) {
          const map = { pass: 0, shoot: 3, lob: 1, through: 2 };
          for (const k in map) if (IN.pressed(k)) { m.celebStyle = map[k]; m.celebChosen = true; setAnim(p, 'celebrate', 99, { style: m.celebStyle }); }
        }
      } else if (c && p.team === c.team && !p.gk) {
        const dx = c.x - p.x, dz = c.z - p.z, dl = Math.hypot(dx, dz);
        p.want = dl > 2 ? { x: dx / dl, z: dz / dl, spd: 6.5 } : { x: 0, z: 0, spd: 0 };
        if (dl < 2.5 && m.stateT > 2.5 && !p.anim) setAnim(p, 'celebrate', 99, { style: 4 });
      } else {
        // walk back to own half slowly
        const t = m.teams[p.team];
        const tx = E.xOf(t, -0.25), dx = tx - p.x;
        p.want = Math.abs(dx) > 3 ? { x: Math.sign(dx), z: 0, spd: 1.6 } : { x: 0, z: 0, spd: 0 };
        p.faceTarget = null;
      }
    });
    if (m.stateT > 5.2 || (m.stateT > 1.5 && IN.pressed('confirm'))) {
      if (m.fkc) { m.goalPending = false; m.players.forEach((p) => (p.anim = null)); nextFreeKick(m); return; }
      if (m.mode === 'training') { m.goalPending = false; resetTraining(m); return; }
      startReplay(m);
    }
  }
  function startReplay(m) {
    const buf = m.replay.goalBuf || [];
    if (buf.length < 20 || m.cfg.replays === false) return endReplay(m);
    m.state = 'replay'; m.stateT = 0;
    m.replay.frames = buf.slice(Math.max(0, buf.length - 210));
    m.replay.pos = 0;
  }
  function updateReplay(m, dt) {
    const r = m.replay;
    r.pos += dt * 30 * 0.55;
    const i = Math.floor(r.pos);
    if (i >= r.frames.length - 1 || (m.stateT > 0.5 && (IN.pressed('confirm') || IN.pressed('pass') || IN.pressed('shoot') || IN.pressed('pause')))) { endReplay(m); return; }
    const f = r.frames[i], g = r.frames[i + 1], k = r.pos - i;
    const L = M.lerp;
    m.replayView = {
      ball: { x: L(f.b[0], g.b[0], k), y: L(f.b[1], g.b[1], k), z: L(f.b[2], g.b[2], k), rollX: f.b[3], rollZ: f.b[4] },
      players: f.p.map((fp, j) => {
        const gp = g.p[j] || fp; const src = m.players[fp[0]];
        return { id: src.id, team: src.team, gk: src.gk, off: fp[8], skin: src.skin, hair: src.hair, num: src.num, height: src.height, gloves: src.gloves, look: src.look,
          x: L(fp[1], gp[1], k), z: L(fp[2], gp[2], k), y: fp[3], face: fp[4] + M.angleDiff(fp[4], gp[4]) * k, speed: fp[5], phase: L(fp[6], gp[6], k), anim: fp[7] };
      }),
    };
    // replay camera: low angle near goal, tracking ball
    const b = m.replayView.ball;
    const end = Math.sign(m.replay.frames[m.replay.frames.length - 1].b[0]) || 1;
    const c = m.cam;
    const want = { x: end * (PL + 10), y: 6.5, z: b.z * 0.5 + 10, tx: b.x, ty: 0.8, tz: b.z, fov: 38 };
    if (Math.abs(b.x) < PL - 25) { want.x = b.x - end * 13; want.z = b.z * 0.6 + 15; want.y = 7.5; want.tx = b.x + end * 4; }
    camLerp(c, want, dt, 2.5);
  }
  function endReplay(m) {
    m.replayView = null;
    m.goalPending = false;
    m.players.forEach((p) => { if (p.anim && p.anim.type === 'celebrate') p.anim = null; });
    const conceded = 1 - m.lastGoal.team;
    // check end of period immediately if time is up
    if (checkPeriodEnd(m, true)) return;
    startSetPiece(m, 'kickoff', conceded, { x: 0, z: 0 });
    m.sp.ready = 1.2;
  }
  function recordReplay(m, dt) {
    const r = m.replay;
    r.acc += dt;
    if (r.acc < 1 / 30) return;
    r.acc = 0;
    const b = m.ball;
    r.buf.push({ b: [b.x, b.y, b.z, b.rollX, b.rollZ], p: m.players.map((p) => [p.id, p.x, p.z, p.y || 0, p.face, p.speed, p.phase, p.anim ? Object.assign({}, p.anim) : null, p.off]) });
    if (r.buf.length > 300) r.buf.shift();
  }

  // ======================= clock & periods =======================
  const PERIOD_END = [0, 45, 90, 105, 120];
  function updateClock(m, dt) {
    m.clock += dt * m.timeScale * (m.period >= 3 ? 1 : 1);
    const end = PERIOD_END[m.period] * 60;
    if (!m.addedShown && m.clock > end - 60) {
      m.added = M.clamp(Math.round(m.stoppage / 60 + Math.random() * 1.2), m.period === 2 ? 2 : 1, 7);
      if (m.period >= 3) m.added = M.clamp(Math.round(m.stoppage / 120), 0, 2);
      m.addedShown = true;
      if (m.added > 0) toast(m, `+${m.added} MIN ADDED`, 'board', 3);
    }
    checkPeriodEnd(m, false);
  }
  function checkPeriodEnd(m, force) {
    const end = (PERIOD_END[m.period] + m.added) * 60;
    if (m.clock < end || !m.addedShown) return false;
    const b = m.ball;
    // allow attacks in progress a few seconds of grace (not during set pieces in the box)
    if (!force && m.state === 'play') {
      const nearGoal = Math.abs(b.x) > PL - 25;
      if (nearGoal && m.clock < end + 25 * m.timeScale / 15) return false;
    }
    endPeriod(m);
    return true;
  }
  function endPeriod(m) {
    const p = m.period;
    m.stoppage = 0; m.addedShown = false; m.added = 0;
    m.ball.owner = null; m.ball.held = null;
    m.players.forEach((q) => { q.slide = null; q.dive = null; q.anim = null; });
    if (p === 1 || p === 3) {
      A.whistle('double');
      m.state = p === 1 ? 'halftime' : 'break'; m.stateT = 0;
      evt(m, p === 1 ? 'halftime' : 'etbreak', {});
      return;
    }
    const draw = m.teams[0].score === m.teams[1].score;
    if (p === 2 && m.cfg.knockout && draw) { A.whistle('end'); m.state = 'break'; m.stateT = 0; m.nextIsET = true; evt(m, 'fulltime90', {}); return; }
    if (p === 4 && draw) { A.whistle('end'); m.state = 'break'; m.stateT = 0; m.nextIsPens = true; return; }
    A.whistle('end');
    m.state = 'fulltime'; m.stateT = 0;
    evt(m, 'fulltime', {});
    if (m.cfg.onEnd) m.cfg.onEnd(E.result(m));
  }
  // continue from halftime/break
  E.continueMatch = function (m) {
    if (m.state === 'halftime' || (m.state === 'break' && !m.nextIsPens)) {
      const wasET = m.nextIsET; m.nextIsET = false;
      m.period = m.state === 'halftime' ? 2 : wasET ? 3 : 4;
      if (m.period === 3) m.clock = 90 * 60; else if (m.period === 2) m.clock = 45 * 60; else if (m.period === 4) m.clock = 105 * 60;
      m.teams.forEach((t) => (t.dir *= -1));
      const ko = (m.period === 2 || m.period === 4) ? 1 - m.firstKickoff : m.firstKickoff;
      m.players.forEach((p) => { p.stamina = Math.min(100 - p.fatigue, p.stamina + (m.period === 2 ? 25 : 10)); });
      startSetPiece(m, 'kickoff', ko, { x: 0, z: 0 });
      m.state = 'intro'; m.stateT = 1.5; m.introLen = 0; m.teamSheet = false;
      return;
    }
    if (m.state === 'break' && m.nextIsPens) { m.nextIsPens = false; startPens(m); }
  };

  // ======================= penalty shootout =======================
  function startPens(m) {
    m.period = 5;
    m.pens = { kicks: [[], []], turn: m.firstKickoff, idx: [0, 0], phase: 'setup', t: 0, done: false };
    m.teams.forEach((t) => { t.penOrder = E.active(t).filter((p) => !p.gk).sort((a, c) => c.a.sho - a.a.sho); const pk = t.takers.pen && t.penOrder.find((p) => p.data.name === t.takers.pen); if (pk) { t.penOrder = [pk].concat(t.penOrder.filter((p) => p !== pk)); } });
    // shootout at one end: team 0 dir set to attack +x end for both by flipping each kick
    toast(m, 'PENALTY SHOOTOUT', 'big', 2.5);
    nextPen(m);
  }
  function nextPen(m) {
    const P = m.pens, ti = P.turn, t = m.teams[ti], o = m.teams[1 - ti];
    // both teams shoot at the +x goal: set dirs
    t.dir = 1; o.dir = -1;
    const taker = t.penOrder[P.idx[ti] % t.penOrder.length];
    P.idx[ti]++;
    t.takers = Object.assign({}, t.takers, { pen: taker.data.name });
    startSetPiece(m, 'penalty', ti, { x: PL - 11, z: 0 });
    // move everyone else to center circle
    m.players.forEach((p) => {
      if (p.off || p === m.sp.taker || (p.gk && p.team !== ti)) return;
      const k = p.id % 11; p.x = -2 + (k % 4) * 1.2 * (p.team ? 1 : -1); p.z = -6 + Math.floor(k / 4) * 1.5 + (p.team ? 6 : 0);
      if (p.gk) { p.x = -4; p.z = p.team ? 6 : -6; }
    });
    P.phase = 'kick'; P.t = 0; P.result = null;
    m.ball.pensLive = true;
  }
  function updatePens(m, dt) {
    const P = m.pens, b = m.ball;
    if (P.done) return;
    P.t += dt;
    if (P.phase === 'kick' && m.state === 'play') { P.phase = 'flight'; P.t = 0; }
    if (P.phase === 'flight') {
      let res = null;
      if (m.goalPending) res = true;
      else if (b.held || (Math.hypot(b.vx, b.vz) < 1 && P.t > 1.2) || P.t > 3.5 || m.state === 'setpiece') res = false;
      if (res !== null) {
        P.kicks[P.turn].push(res);
        toast(m, res ? 'SCORED!' : 'MISSED!', res ? 'big' : 'warn', 1.6);
        if (res) A.roar(0.8, 2.5); else A.ooh();
        P.phase = 'wait'; P.t = 0;
        m.goalPending = false;
      }
    }
    if (P.phase === 'wait' && P.t > 1.8) {
      // decide winner
      const a = P.kicks[0], c = P.kicks[1];
      const sa = a.filter(Boolean).length, sc = c.filter(Boolean).length;
      const na = a.length, nc = c.length;
      let winner = null;
      if (na <= 5 && nc <= 5) {
        if (sa > sc + (5 - nc)) winner = 0; else if (sc > sa + (5 - na)) winner = 1;
      }
      if (winner === null && na >= 5 && nc >= 5 && na === nc && sa !== sc) winner = sa > sc ? 0 : 1;
      if (winner !== null) {
        P.done = true; P.winner = winner;
        m.state = 'fulltime'; m.stateT = 0; A.whistle('end'); A.roar(1, 5);
        evt(m, 'fulltime', { pens: true });
        if (m.cfg.onEnd) m.cfg.onEnd(E.result(m));
        return;
      }
      P.turn = 1 - P.turn;
      nextPen(m);
    }
  }

  // free kick challenge scoring
  function fkcMiss(m) {
    const f = m.fkc;
    f.results.push(0); toast(m, 'MISS', 'warn', 1.2); A.ooh();
    nextFreeKick(m);
  }
  function updateFKC(m, dt) {
    const f = m.fkc;
    if (m.state === 'play') {
      f.t = (f.t || 0) + dt;
      const b = m.ball;
      const dead = (Math.hypot(b.vx, b.vz) < 0.8 && f.t > 1.5) || f.t > 4.5 || b.held || (b.owner && b.owner.team === 1);
      if (dead && !m.goalPending) fkcMiss(m);
    }
  }
  function resetTraining(m) {
    const t = m.teams[0];
    const b = m.ball;
    m.state = 'play'; m.sp = null; m.goalPending = false;
    b.vx = b.vy = b.vz = 0; b.spin = 0; b.held = null; b.owner = null; b.pass = null; b.shot = null; b.offside = null;
    const p = (t.ctrl && !t.ctrl.gk) ? t.ctrl : t.players.find((q) => q.role === 'FW');
    p.x = E.xOf(t, 0.25); p.z = M.rand(-12, 12); p.vx = p.vz = 0;
    b.x = p.x + t.dir * 0.6; b.z = p.z; b.y = BR;
    p.face = t.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
    E.gainPossession(m, p);
    const gk = E.gkOf(m.teams[1]); if (gk) { gk.x = E.oppGoalX(m, 0) - t.dir * 1; gk.z = 0; gk.dive = null; gk.anim = null; }
    m.players.forEach((q) => { q.anim = null; q.down = 0; });
  }
  E.resetTraining = resetTraining;

  // ======================= camera =======================
  function camLerp(c, w, dt, rate = 3) {
    const k = 1 - Math.exp(-dt * rate), k2 = 1 - Math.exp(-dt * rate * 1.4);
    c.x += (w.x - c.x) * k; c.y += (w.y - c.y) * k; c.z += (w.z - c.z) * k;
    c.tx += (w.tx - c.tx) * k2; c.ty += (w.ty - c.ty) * k2; c.tz += (w.tz - c.tz) * k2;
    c.fov += (w.fov - c.fov) * k;
  }
  function updateCamera(m, dt) {
    const c = m.cam, b = m.ball;
    let w;
    const ctrl = m.teams.find((t) => t.human && t.ctrl);
    const mode = c.mode;
    let fx = b.x, fz = b.z;
    if (ctrl && ctrl.ctrl) { fx = M.lerp(fx, ctrl.ctrl.x, 0.15); fz = M.lerp(fz, ctrl.ctrl.z, 0.15); }
    fx = M.clamp(fx, -PL + 6, PL - 6);
    if (m.state === 'intro' && m.stateT < (m.introLen ? m.introLen - 0.6 : 2)) {
      const a = m.stateT * 0.25;
      w = { x: Math.sin(a) * 70, y: 28, z: 70 * Math.cos(a * 0.5), tx: 0, ty: 0, tz: 0, fov: 40 };
      camLerp(c, w, dt, 1.2);
      return;
    }
    if (m.state === 'halftime' || m.state === 'fulltime' || m.state === 'break') {
      const a = m.time * 0.08;
      w = { x: Math.sin(a) * 60, y: 32, z: 62, tx: 0, ty: 0, tz: 0, fov: 42 };
      camLerp(c, w, dt, 0.8);
      return;
    }
    if (m.state === 'goal' && m.celebrator && m.stateT > 0.8) {
      const p = m.celebrator;
      w = { x: p.x * 0.92 + Math.sign(-p.x || 1) * 3, y: 2.6, z: p.z + (p.z > 0 ? -7 : 7) * -1 + 7, tx: p.x, ty: 1.2, tz: p.z, fov: 36 };
      w.z = p.z + 8; w.x = p.x - Math.sign(p.x) * 4;
      camLerp(c, w, dt, 2.2);
      return;
    }
    const sp = m.sp;
    if (m.state === 'setpiece' && sp && (sp.type === 'penalty' || (sp.type === 'freekick' && sp.direct))) {
      const t = m.teams[sp.team], gx = E.oppGoalX(m, sp.team);
      const dx = gx - b.x, dz = -b.z, dl = Math.hypot(dx, dz);
      const sideOff = sp.type === 'penalty' ? 1.6 : 0;
      w = { x: b.x - (dx / dl) * 10 + (dz / dl) * sideOff, y: 4.2, z: b.z - (dz / dl) * 10 - (dx / dl) * sideOff, tx: gx, ty: 1.0, tz: 0, fov: sp.type === 'penalty' ? 34 : 44 };
      camLerp(c, w, dt, 4);
      return;
    }
    if (mode === 'pro' && ctrl && ctrl.ctrl) {
      const p = ctrl.ctrl, d = ctrl.dir;
      w = { x: p.x - d * 10, y: 5.2, z: p.z * 0.92, tx: p.x + d * 9, ty: 0.6, tz: p.z * 0.95, fov: 58 };
      camLerp(c, w, dt, 3);
      return;
    }
    if (mode === 'tele') w = { x: fx * 0.86, y: 42, z: 88 + fz * 0.25, tx: fx, ty: 0, tz: fz * 0.75, fov: 25 };
    else w = { x: fx * 0.9, y: 17, z: 41 + fz * 0.3, tx: fx, ty: 0, tz: fz * 0.85 - 1.5, fov: 33 };
    if (m.state === 'setpiece' && sp && sp.type === 'corner') { w.tx = M.lerp(fx, E.oppGoalX(m, sp.team) * 0.85, 0.5); w.x = w.tx * 0.9; w.tz = sp.z * 0.4; }
    camLerp(c, w, dt, 2.6);
  }
  E.updateCamera = updateCamera;

  // ======================= results =======================
  E.playerRating = function (m, p) {
    const s = p.st, t = m.teams[p.team], o = m.teams[1 - p.team];
    let r = 6.0 + s.goals * 1.0 + s.assists * 0.7 + s.onT * 0.12 + s.passOk * 0.025 - (s.passes - s.passOk) * 0.06 + s.tackleWon * 0.18 + s.saves * 0.35 + s.inter * 0.12 - s.fouls * 0.12 - p.yellow * 0.3 - (p.sentOff ? 1.5 : 0);
    if (t.score > o.score) r += 0.35; else if (t.score < o.score) r -= 0.25;
    if ((p.gk || p.role === 'DF') && o.score === 0) r += 0.6;
    if (p.gk || p.role === 'DF') r -= o.score * 0.2;
    return Math.round(M.clamp(r, 3, 10) * 10) / 10;
  };
  E.result = function (m) {
    const ratings = m.players.filter((p) => !p.subbedOff || p.st.minsOut > 10 || true).map((p) => ({ p, team: p.team, name: p.data.short, pos: p.slotRole, r: E.playerRating(m, p) }));
    ratings.sort((a, c) => c.r - a.r);
    const motm = ratings[0];
    return {
      score: [m.teams[0].score, m.teams[1].score], pens: m.pens ? [m.pens.kicks[0].filter(Boolean).length, m.pens.kicks[1].filter(Boolean).length] : null,
      winner: m.pens ? m.pens.winner : m.teams[0].score > m.teams[1].score ? 0 : m.teams[1].score > m.teams[0].score ? 1 : -1,
      events: m.events.slice(), ratings, motm, stats: m.teams.map((t) => Object.assign({}, t.stats)), fkc: m.fkc ? { score: m.fkc.score, results: m.fkc.results } : null,
    };
  };
  E.skipToEnd = function (m) { // debugging/sim
    m.clock = 90 * 60;
  };
  GF.E = E;
})(window.GF);
