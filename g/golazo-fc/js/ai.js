/* Golazo FC — team & player AI */
(function (GF) {
  const { M, E } = GF;
  const AI = {};
  const { PL, PW, GW } = E.C;

  function diffFor(m, t) {
    // CPU teams facing a human use the chosen difficulty; everyone else plays at "Pro"
    const vsHuman = m.cfg.home.human !== m.cfg.away.human;
    return !t.human && vsHuman ? m.diff : E.DIFF[Math.max(2, m.diffIdx)];
  }

  // ---------- formation shape ----------
  AI.shapePos = function (m, p, bx, bz, attacking) {
    const t = m.teams[p.team];
    const slot = t.slots[p.slot] || { u: 0, v: 0, r: 'CM' };
    const bu = E.uOf(t, bx), bv = E.vOf(t, bz);
    const tac = t.tactics || { style: 1, width: 0.5, depth: 0.5 };
    let u, v;
    if (p.gk) return { x: E.xOf(t, -0.96), z: M.clamp(bz * 0.08, -2, 2) };
    if (attacking) {
      u = slot.u * 0.62 + 0.2 + bu * 0.42 + (tac.depth - 0.5) * 0.12;
      v = slot.v * (0.82 + tac.width * 0.3) + bv * 0.18;
      if (p.role === 'FW' || slot.r === 'CAM') u = Math.max(u, Math.min(bu + 0.12, 0.84));
      if (slot.r === 'CB') u = Math.min(u, 0.35);
    } else {
      u = slot.u * 0.5 - 0.22 + bu * 0.45 + ((tac.style == null ? 1 : tac.style) - 1) * 0.1 + (tac.depth - 0.5) * 0.1;
      v = slot.v * 0.6 + bv * 0.3;
      if (p.role === 'FW') u = Math.max(u, bu - 0.45);
      // back line holds at the edge of the box until the ball gets into it
      if (p.role === 'DF') {
        const ballInBox = bu < -0.68 && Math.abs(bv) < 0.62;
        u = Math.max(u, ballInBox ? -0.93 : Math.min(-0.66, bu + 0.08));
        if (slot.r === 'CB' && bu < -0.4) v = M.clamp(v, -0.3, 0.3);
      }
    }
    u += ((t.mentality == null ? 2 : t.mentality) - 2) * 0.055;
    if (attacking && t.offLine !== undefined) u = Math.min(u, t.offLine - 0.012);
    u = M.clamp(u, -0.93, 0.95); v = M.clamp(v, -0.95, 0.95);
    return { x: E.xOf(t, u), z: E.zOf(t, v) };
  };

  AI.interceptPoint = function (m, p) {
    const pred = m.pred;
    if (!pred || !pred.length) return null;
    const ms = E.maxSpeed(m, p, true);
    for (const s of pred) {
      if (s.y > 2.3) continue;
      const d = Math.hypot(s.x - p.x, s.z - p.z) - 0.7;
      if (d <= ms * Math.max(0, s.t - 0.1)) return { x: s.x, z: s.z, t: s.t };
    }
    const last = pred[pred.length - 1];
    return { x: last.x, z: last.z, t: last.t + Math.hypot(last.x - p.x, last.z - p.z) / ms };
  };

  // ---------- per-frame team logic ----------
  AI.update = function (m, dt) {
    m.teams.forEach((t) => teamThink(m, t, dt));
    m.players.forEach((p) => {
      if (p.off || p.gk) return;
      const t = m.teams[p.team];
      if (t.human && t.ctrl === p) return;
      playerAI(m, p, t, dt);
    });
  };

  function teamThink(m, t, dt) {
    const b = m.ball, o = m.teams[1 - t.ti];
    // CPU managers change mentality late in games
    if (!t.human && m.period >= 2 && Math.floor(m.time) !== Math.floor(m.time - dt)) {
      const diff = t.score - o.score, min = m.clock / 60;
      let want = 2;
      if (diff < 0 && min > 70) want = min > 84 || diff < -1 ? 4 : 3;
      else if (diff > 0 && min > 78) want = diff > 1 ? 2 : 1;
      t.mentality = want;
    }
    const owner = b.owner || b.held;
    t.inPoss = owner ? owner.team === t.ti : (b.pass ? b.pass.team === t.ti : m.possTeam === t.ti);
    const us = E.active(o).map((p) => E.uOf(t, p.x)).sort((a, c) => c - a);
    t.offLine = Math.max(us.length > 1 ? us[1] : 1, E.uOf(t, b.x));
    t.chaser = null; t.p1 = null; t.p2 = null;
    const field = E.active(t).filter((p) => !p.gk);
    if (!owner) {
      let best = null, bt = 1e9, recvT = 1e9;
      field.forEach((p) => { p.icpt = AI.interceptPoint(m, p); });
      if (b.pass && b.pass.to && b.pass.to.icpt) recvT = b.pass.to.icpt.t;
      field.forEach((p) => {
        if (t.human && t.ctrl === p) return;
        if (p.icpt && p.icpt.t < bt) { bt = p.icpt.t; best = p; }
      });
      if (b.pass && b.pass.team === t.ti) t.chaser = b.pass.to && !(t.human && t.ctrl === b.pass.to) ? b.pass.to : (b.pass.to ? null : best);
      else if (b.pass && b.pass.team !== t.ti) { if (best && bt < recvT - 0.1) t.chaser = best; }
      else t.chaser = best;
      // a human-controlled player who is clearly closest takes priority (no AI chaser)
      if (t.human && t.ctrl && !t.ctrl.gk) {
        const ip = AI.interceptPoint(m, t.ctrl);
        if (ip && ip.t < bt - 0.15) t.chaser = null;
      }
    } else if (owner.team !== t.ti) {
      const sorted = field.slice().sort((a, c) => E.dist(a, owner) - E.dist(c, owner));
      const free = sorted.filter((p) => !(t.human && t.ctrl === p));
      const ctrlClose = t.human && t.ctrl && E.dist(t.ctrl, owner) < (free[0] ? E.dist(free[0], owner) + 2 : 99);
      if (ctrlClose) { t.p1 = null; t.p2 = free[0] || null; }
      else { t.p1 = free[0] || null; t.p2 = free[1] || null; }
    }
    // marking assignments: most dangerous attackers (closest to our goal) get picked up first
    t.marks = new Map();
    if (!t.inPoss) {
      const og = E.ownGoalX(m, t.ti);
      const markers = field.filter((p) => p !== t.p1 && p !== t.p2 && !(t.human && t.ctrl === p) && (p.role !== 'FW'));
      const threats = E.active(o).filter((q) => !q.gk && q !== owner).sort((a, c) => Math.hypot(a.x - og, a.z) - Math.hypot(c.x - og, c.z));
      const used = new Set();
      threats.forEach((q) => {
        const dGoal = Math.hypot(q.x - og, q.z);
        if (dGoal > 45) return;
        let best = null, bd = dGoal < 25 ? 18 : 12;
        markers.forEach((p) => {
          if (used.has(p)) return;
          const home = AI.shapePos(m, p, b.x, b.z, false);
          let d = Math.hypot(q.x - home.x, q.z - home.z) * 0.6 + Math.hypot(q.x - p.x, q.z - p.z) * 0.4;
          if (t.slots[p.slot].r === 'CB' && Math.abs(q.z) > 15) d += 8;
          if (d < bd) { bd = d; best = p; }
        });
        if (best) { used.add(best); t.marks.set(best, q); }
      });
    }
  }

  function moveTo(m, p, tx, tz, sprint, urgent) {
    const dx = tx - p.x, dz = tz - p.z, d = Math.hypot(dx, dz);
    if (d < 0.35) { p.want = { x: 0, z: 0, spd: 0 }; return; }
    const ms = E.maxSpeed(m, p, sprint || d > 9);
    const spd = Math.min(ms, urgent ? ms : Math.max(1.2, d * 1.6));
    p.want = { x: dx / d, z: dz / d, spd };
  }
  AI.moveTo = moveTo;

  function playerAI(m, p, t, dt) {
    const b = m.ball;
    if (b.owner === p) { carrierAI(m, p, t, dt); return; }
    if (p.down > 0 || p.slide) return;
    if (p.wallHold && m.time - (b.lastKickT || 0) < 0.8) { p.want = { x: 0, z: 0, spd: 0 }; return; }
    const owner = b.owner || b.held;
    let target = AI.shapePos(m, p, b.x, b.z, t.inPoss);
    let sprint = false, urgent = false;
    if (!owner) {
      if (t.chaser === p) {
        const ip = p.icpt || AI.interceptPoint(m, p);
        if (ip) { target = ip; sprint = true; urgent = true; }
      } else if (b.pass && b.pass.to === p && b.pass.team === t.ti) {
        const ip = AI.interceptPoint(m, p); if (ip) { target = ip; sprint = true; urgent = true; }
      } else if (!t.inPoss && t.marks && t.marks.get(p)) {
        const q = t.marks.get(p), og = E.ownGoalX(m, t.ti);
        const gx = og - q.x, gz = -q.z, gl = Math.hypot(gx, gz) || 1;
        target = { x: q.x + (gx / gl) * 1.2, z: q.z + (gz / gl) * 1.2 }; sprint = E.dist(p, target) > 4;
      }
    } else if (owner.team !== t.ti) {
      const og = E.ownGoalX(m, t.ti);
      const d = diffFor(m, t);
      const nearOwnGoal = Math.hypot(owner.x - og, owner.z) < 26;
      if (p === t.p1 || (p === t.p2 && (t.teamPress || nearOwnGoal))) {
        const gx = og - owner.x, gz = -owner.z, gl = Math.hypot(gx, gz) || 1;
        target = { x: owner.x + (gx / gl) * 1.0 + owner.vx * 0.25, z: owner.z + (gz / gl) * 1.0 + owner.vz * 0.25 };
        const dist = E.dist(p, owner);
        sprint = dist > 3.5; urgent = true;
        if (dist < 4) p.faceTarget = owner;
        p.jockey = dist < 4 && !sprint;
        // tackle decisions
        if (dist < 1.5 && p.cool <= 0 && p.stun <= 0 && !owner.gk) {
          const inDanger = E.uOf(t, owner.x) < -0.45;
          const inBox = Math.abs(owner.x - og) < 16.5 && Math.abs(owner.z) < 20;
          const rate = (inBox ? 1.0 : inDanger ? 1.6 : 1.3) * d.tackle * (p.a.def / 80) * (owner.skill ? 0.4 : 1);
          if (Math.random() < rate * dt) E.tackle(m, p, 'stand');
        } else if (dist < 3.2 && dist > 1.6 && p.cool <= 0 && owner.speed > 5) {
          // beaten? consider sliding from the side
          const ofx = Math.sin(owner.face), ofz = Math.cos(owner.face);
          const tox = (p.x - owner.x) / dist, toz = (p.z - owner.z) / dist;
          if (ofx * tox + ofz * toz < 0.2 && Math.random() < 0.25 * dt * d.tackle) { p.face = Math.atan2(owner.x + owner.vx * 0.4 - p.x, owner.z + owner.vz * 0.4 - p.z); E.tackle(m, p, 'slide'); }
        }
        if (owner.gk) target = AI.shapePos(m, p, b.x, b.z, false);
      } else if (p === t.p2) {
        const gx = og - owner.x, gz = -owner.z, gl = Math.hypot(gx, gz) || 1;
        const dd2 = E.uOf(t, owner.x) < -0.4 ? 3 : 6;
        target = { x: owner.x + (gx / gl) * dd2, z: owner.z + (gz / gl) * dd2 };
        sprint = E.dist(p, target) > 6;
      } else if (t.marks && t.marks.get(p)) {
        const q = t.marks.get(p);
        const gx = og - q.x, gz = -q.z, gl = Math.hypot(gx, gz) || 1;
        const tight = gl < 28 ? 1.0 : 1.8;
        const mark = { x: q.x + (gx / gl) * tight + q.vx * 0.2, z: q.z + (gz / gl) * tight + q.vz * 0.2 };
        const w = gl < 28 ? 0.9 : 0.6;
        target = { x: M.lerp(target.x, mark.x, w), z: M.lerp(target.z, mark.z, w) };
        sprint = E.dist(p, target) > 4;
      }
      // never stray behind own goal line
      target.x = M.clamp(target.x, -PL + 1, PL - 1);
    } else {
      // our ball: runs & support
      const slot = t.slots[p.slot];
      const wide = ['LW', 'RW', 'LM', 'RM'].includes(slot.r);
      if ((p.role === 'FW' || wide || slot.r === 'CAM') && owner !== p) {
        if (!p.run && Math.random() < dt * 0.3 && E.uOf(t, owner.x) > -0.3) p.run = { t: 0, dur: 2 + Math.random() * 1.5, dv: M.rand(-0.15, 0.15) };
        if (p.run) {
          p.run.t += dt;
          const u = Math.min(t.offLine - 0.008, 0.9);
          target = { x: E.xOf(t, u), z: M.clamp(target.z + E.zOf(t, p.run.dv) * 0.2, -PW + 3, PW - 3) };
          sprint = true;
          if (p.run.t > p.run.dur) p.run = null;
        }
      }
      // overlapping full-backs
      if ((slot.r === 'LB' || slot.r === 'RB') && E.uOf(t, owner.x) > 0.1 && Math.sign(owner.z) === Math.sign(p.z) && Math.random() < 0.002) p.run = { t: 0, dur: 3, dv: 0 };
      if ((slot.r === 'LB' || slot.r === 'RB') && p.run) { p.run.t += dt; target = { x: owner.x + t.dir * 8, z: Math.sign(p.z || 1) * (PW - 4) }; sprint = true; if (p.run.t > p.run.dur) p.run = null; }
      // support: closest two teammates come short
      const dOwner = E.dist(p, owner);
      if (dOwner < 18 && !p.run && owner !== p) {
        const rank = E.active(t).filter((q) => q !== owner && !q.gk && E.dist(q, owner) < dOwner).length;
        if (rank < 2) {
          const side = Math.sign(p.z - owner.z) || (rank ? 1 : -1);
          const sup = { x: owner.x + t.dir * (rank ? 6 : -3), z: owner.z + side * 9 };
          target = { x: M.lerp(target.x, sup.x, 0.45), z: M.lerp(target.z, sup.z, 0.45) };
        }
      }
    }
    target.z = M.clamp(target.z, -PW + 0.5, PW - 0.5);
    moveTo(m, p, target.x, target.z, sprint, urgent);
  }

  // ---------- ball carrier ----------
  function dribbleDir(m, p, t) {
    const gx = E.oppGoalX(m, p.team);
    const tz = M.clamp(p.z * 0.5, -8, 8);
    const base = Math.atan2(tz - p.z, gx - p.x);
    let best = null, bs = -1e9;
    for (const off of [-1.3, -0.8, -0.4, -0.15, 0, 0.15, 0.4, 0.8, 1.3]) {
      const a = base + off, dx = Math.cos(a), dz = Math.sin(a);
      let danger = 0, space = 15;
      for (const o of m.players) {
        if (o.team === p.team || o.off) continue;
        const rx = o.x - p.x, rz = o.z - p.z;
        const along = rx * dx + rz * dz, lat = Math.abs(-rx * dz + rz * dx);
        if (along < -1 || along > 14) continue;
        danger += Math.exp(-((along / 5) ** 2) - ((lat / 2.2) ** 2));
        if (lat < 2.5 && along > 0) space = Math.min(space, along);
      }
      const ex = p.x + dx * 6, ez = p.z + dz * 6;
      let edge = 0;
      if (Math.abs(ez) > PW - 2) edge += 2;
      if (Math.abs(ex) > PL - 1) edge += 1.5;
      if (Math.abs(ex) > PL - 7 && Math.abs(ez) > 9) edge += 1.4; // don't run into the corner
      const s = Math.cos(off) * 1.2 - danger * 1.6 - edge + space * 0.05;
      if (s > bs) { bs = s; best = { x: dx, z: dz, space, score: s }; }
    }
    return best;
  }
  function laneSafety(m, p, tx, tz, ballSpeed = 16) {
    let minS = 99;
    const d = Math.hypot(tx - p.x, tz - p.z);
    for (const o of m.players) {
      if (o.team === p.team || o.off) continue;
      const r = M.segDist(o.x, o.z, p.x, p.z, tx, tz);
      const ballT = (r.t * d) / ballSpeed;
      const s = r.d - 0.9 - ballT * (o.gk ? 3 : 5.2);
      if (s < minS) minS = s;
    }
    return minS;
  }
  function openness(m, p, x, z) {
    let md = 30;
    for (const o of m.players) { if (o.team === p.team || o.off) continue; md = Math.min(md, Math.hypot(o.x - x, o.z - z)); }
    return md;
  }

  function carrierAI(m, p, t, dt) {
    p.holdT += dt;
    p.decideT -= dt;
    const dd = dribbleDir(m, p, t);
    p.dd = dd;
    const press = E.pressure(m, p);
    if (dd) p.want = { x: dd.x, z: dd.z, spd: E.maxSpeed(m, p, dd.space > 7 && press < 0.6) * (dd.space < 2 ? 0.6 : 1) };
    // AI skill move when closed down (better dribblers do it more)
    if (press > 0.65 && p.a.dri > 78 && Math.random() < dt * 0.6 * (p.a.dri - 70) / 20) {
      const side = Math.random() < 0.5 ? 1 : -1;
      const fx = Math.sin(p.face), fz = Math.cos(p.face);
      E.doSkill(m, p, { x: fx * 0.3 - fz * side, z: fz * 0.3 + fx * side, mag: 1 });
    }
    if (p.decideT > 0) return;
    const d = diffFor(m, t);
    p.decideT = d.decision * M.rand(0.8, 1.3);
    if (p.holdT < 0.5 && press < 0.5) return;
    AI.carrierDecide(m, p, false);
  }

  AI.carrierDecide = function (m, p, force) {
    const t = m.teams[p.team], b = m.ball;
    const d = diffFor(m, t);
    const gx = E.oppGoalX(m, p.team);
    const press = E.pressure(m, p);
    const pu = E.uOf(t, p.x);
    const noise = () => M.gauss() * d.noise * 0.3;
    const opts = [];
    // --- shot
    const dg = Math.hypot(gx - p.x, p.z);
    if (dg < 32 && Math.abs(gx - p.x) > 1.5) {
      const xg = E.xg(m, p, p.x, p.z, false);
      const ang = Math.abs(Math.atan2(GW - p.z, Math.abs(gx - p.x)) - Math.atan2(-GW - p.z, Math.abs(gx - p.x)));
      let blockers = 0;
      for (const o of m.players) { if (o.team === p.team || o.off || o.gk) continue; const r = M.segDist(o.x, o.z, p.x, p.z, gx, 0); if (r.d < 1.1 && r.t > 0.05) blockers++; }
      const v = xg * 7 + (dg < 14 ? 0.3 : 0) - blockers * 1.2 + (p.a.sho - 75) * 0.02 - (dg > 22 ? 1.2 : 0) - (xg < 0.08 ? 1.8 : 0) - press * 0.6 - (ang < 0.4 ? 1.0 : 0) + (dg < 18 && ang > 0.4 ? 0.6 : 0) - 0.3;
      opts.push({ kind: 'shoot', v: v + noise() });
    }
    // --- passes
    for (const q of E.active(t)) {
      if (q === p) continue;
      const lead = 0.4;
      const tx = q.x + q.vx * lead, tz = q.z + q.vz * lead;
      const dist = Math.hypot(tx - p.x, tz - p.z);
      if (dist < 4 || dist > 42) continue;
      const safety = laneSafety(m, p, tx, tz);
      const open = openness(m, p, tx, tz);
      const prog = (E.uOf(t, tx) - pu) * PL;
      let v = prog * 0.055 + Math.min(open, 9) * 0.12 + Math.min(safety, 4) * 0.3 - dist * 0.012;
      if (safety < 0.4) v -= 3;
      if (q.gk) v -= pu > -0.6 ? 2.5 : 0.5;
      if (E.uOf(t, q.x) > t.offLine) v -= 4; // offside
      if (Math.abs(gx - q.x) < 17 && Math.abs(q.z) < 20) v += 0.4;
      // cut-backs to a free teammate in a central shooting position
      if (Math.abs(gx - tx) < 18 && Math.abs(tz) < 10 && Math.abs(gx - p.x) < 14 && open > 2.5) v += 1.0 + Math.min(open, 6) * 0.12;
      opts.push({ kind: 'pass', q, v: v + noise() });
      // through ball to runners
      if ((q.role === 'FW' || q.run) && E.uOf(t, q.x) > pu - 0.05) {
        const run = Math.hypot(q.vx, q.vz) > 2 ? { x: q.vx, z: q.vz } : { x: t.dir, z: 0 };
        const rl = Math.hypot(run.x, run.z) || 1;
        const px = M.clamp(q.x + (run.x / rl) * 8 + t.dir * 2, -PL + 3, PL - 3), pz = M.clamp(q.z + (run.z / rl) * 8 - q.z * 0.1, -PW + 3, PW - 3);
        const myT = Math.hypot(px - q.x, pz - q.z) / 8.5;
        let oppT = 99;
        for (const o of m.players) { if (o.team === p.team || o.off) continue; oppT = Math.min(oppT, Math.hypot(o.x - px, o.z - pz) / (o.gk ? 6 : 7.8)); }
        const ls = laneSafety(m, p, px, pz, 18);
        if (oppT - myT > 0.25 && ls > 0.6) opts.push({ kind: 'through', q, v: 1.6 + (E.uOf(t, px) - pu) * PL * 0.04 + (oppT - myT) * 0.5 + noise() });
      }
    }
    // --- cross
    if (pu > 0.58 && Math.abs(p.z) > PW * 0.45) {
      const inBox = E.active(t).filter((q) => q !== p && Math.abs(gx - q.x) < 17 && Math.abs(q.z) < 18);
      if (inBox.length) opts.push({ kind: 'cross', q: inBox[Math.floor(Math.random() * inBox.length)], v: 0.8 + inBox.length * 0.35 + (pu - 0.6) * 2 + noise() });
    }
    // --- dribble
    const dd = p.dd || dribbleDir(m, p, t);
    if (dd) opts.push({ kind: 'dribble', v: (dd.space / 10) * 1.3 + dd.score * 0.3 - press * 1.2 + (p.a.dri - 75) * 0.02 + (force ? -5 : 0) - (dg < 17 ? 1.6 : dg < 24 ? 0.5 : 0) + noise() });
    // --- clearance when in trouble deep
    if (pu < -0.6 && press > 0.6) opts.push({ kind: 'clear', v: 1.2 + noise() });
    opts.sort((a, c) => c.v - a.v);
    const best = opts[0];
    if (!best) return;
    switch (best.kind) {
      case 'shoot': {
        const power = M.clamp(0.45 + dg / 55 + M.rand(-0.08, 0.08), 0.35, 0.9);
        const fin = dg < 22 && Math.abs(p.z) > 4 && p.a.sho > 75 && Math.random() < 0.35;
        E.shoot(m, p, power, Math.random() < 0.5 ? null : M.rand(-1, 1), { finesse: fin, chip: false });
        break;
      }
      case 'pass': E.passGround(m, p, best.q, 0.4); break;
      case 'through': E.passThrough(m, p, best.q, 0.5); break;
      case 'cross': E.passLob(m, p, best.q, 0.6, null, true); break;
      case 'clear': E.passLob(m, p, null, 0.9, { x: p.x + t.dir * 40, z: M.clamp(p.z * 1.2, -PW + 4, PW - 4) }); break;
      default: break; // keep dribbling
    }
  };

  // ---------- goalkeepers ----------
  AI.gkPosition = function (m, gk, dt) {
    const t = m.teams[gk.team], b = m.ball, og = E.ownGoalX(m, gk.team);
    if (b.held === gk || b.owner === gk) return;
    let tx, tz, sprint = false;
    const car = b.owner || b.held;
    // claim loose balls in the area if we get there first
    if (!car && m.state === 'play') {
      const ip = AI.interceptPoint(m, gk);
      if (ip && Math.abs(ip.x - og) < 16 && Math.abs(ip.z) < 19) {
        let oppT = 99;
        m.players.forEach((o) => { if (o.team !== gk.team && !o.off && o.icpt) oppT = Math.min(oppT, o.icpt.t); });
        if (ip.t < oppT - 0.05 || Math.abs(ip.x - og) < 6) { moveTo(m, gk, ip.x, ip.z, true, true); return; }
      }
    }
    const bx = b.x - og, bz = b.z, bl = Math.hypot(bx, bz) || 1;
    let d = M.clamp(bl * 0.075, 0.6, 3.2);
    if (car && car.team !== gk.team) {
      if (bl < 20) d = M.clamp(bl * 0.28, 1.0, 4.0); // narrow the angle
      const dist = E.dist(gk, car);
      const cover = E.active(t).some((q) => !q.gk && E.dist(q, car) < 3.5);
      if (bl < 14 && dist < 5 && !cover) {
        // one-on-one: close down and try to smother
        tx = car.x - (bx / bl) * 0.9; tz = car.z - (bz / bl) * 0.9; sprint = true;
        if (dist < 1.5 && gk.cool <= 0 && Math.random() < dt * (1.6 + (gk.a.gk - car.a.dri) * 0.05)) {
          gk.cool = 0.6;
          if (Math.random() < 0.5 + (gk.a.gk - car.a.dri) * 0.02) {
            b.owner = null; b.held = gk; gk.gkHold = 0; b.vx = b.vy = b.vz = 0; b.lastTouch = gk; b.pass = null; b.offside = null; b.shot = null;
            m.possTeam = gk.team; E.setAnim(gk, 'dive', 0.6, { side: 1, h: 0 });
            gk.st.saves++; t.stats.saves++;
            E.toast(m, 'SMOTHERED!', 'info', 1.2);
            if (t.human) E.setControl(m, t, gk);
          } else { gk.stun = 0.6; E.setAnim(gk, 'dive', 0.8, { side: 1, h: 0 }); }
        }
      }
    }
    if (!sprint) {
      tx = og + (bx / bl) * d; tz = M.clamp((bz / bl) * d * 1.3, -GW + 0.4, GW - 0.4);
      if ((tx - og) * t.dir < 0.3) tx = og + t.dir * 0.3;
    }
    moveTo(m, gk, tx, tz, sprint, sprint);
    if (!sprint) gk.faceTarget = b;
  };

  AI.gkDistribute = function (m, gk) {
    const t = m.teams[gk.team], b = m.ball;
    const opts = E.active(t).filter((q) => !q.gk && E.dist(q, gk) < 38 && E.dist(q, gk) > 8);
    let best = null, bv = -1e9;
    opts.forEach((q) => {
      const s = laneSafety(m, gk, q.x, q.z, 15), o = openness(m, gk, q.x, q.z);
      const v = Math.min(s, 4) + Math.min(o, 10) * 0.3;
      if (s > 1.5 && o > 6 && v > bv) { bv = v; best = q; }
    });
    if (best && Math.random() < 0.75) { b.y = 1.0; E.passGround(m, gk, best, 0.55); }
    else {
      const fw = E.active(t).filter((q) => q.role === 'FW' || q.role === 'MF').sort((a, c) => E.uOf(t, c.x) - E.uOf(t, a.x))[0];
      b.y = 1.0;
      E.passLob(m, gk, fw && E.uOf(t, fw.x) < 0.5 ? fw : null, 0.85, { x: E.xOf(t, 0.2), z: M.rand(-15, 15) });
    }
    gk.gkHold = 0;
  };

  // ---------- set pieces ----------
  AI.takeSetPiece = function (m, sp) {
    const t = m.teams[sp.team], taker = sp.taker, b = m.ball;
    const gx = E.oppGoalX(m, sp.team);
    const open = (q) => openness(m, taker, q.x, q.z);
    const mates = E.active(t).filter((q) => q !== taker);
    b.owner = taker; b.held = null;
    switch (sp.type) {
      case 'kickoff': {
        const back = mates.filter((q) => !q.gk && E.uOf(t, q.x) < -0.02).sort((a, c) => E.dist(a, taker) - E.dist(c, taker))[0];
        if (back) E.passGround(m, taker, back, 0.25); else E.passGround(m, taker, null, 0.3, { x: -t.dir * 12, z: 0 });
        break;
      }
      case 'throwin': {
        b.y = 2.0;
        const cand = mates.filter((q) => !q.gk && E.dist(q, taker) < 22 && E.dist(q, taker) > 3).sort((a, c) => (open(c) + E.uOf(t, c.x) * 6) - (open(a) + E.uOf(t, a.x) * 6));
        E.setAnim(taker, 'throw', 0.5);
        const q = cand[0];
        if (q) E.passGround(m, taker, q, 0.3); else E.passGround(m, taker, null, 0.3, { x: taker.x + t.dir * 10, z: taker.z * 0.7 });
        const s = Math.hypot(b.vx, b.vz); if (s > 15) { b.vx *= 15 / s; b.vz *= 15 / s; }
        b.vy = Math.max(b.vy, 2.6);
        b.offside = null;
        break;
      }
      case 'goalkick': {
        if (Math.random() < 0.55) {
          const fw = mates.filter((q) => q.role === 'FW').sort(() => Math.random() - 0.5)[0];
          E.passLob(m, taker, fw && E.uOf(t, fw.x) < 0.45 ? fw : null, 0.9, { x: E.xOf(t, 0.15), z: M.rand(-18, 18) });
        } else {
          const cb = mates.filter((q) => q.role === 'DF').sort((a, c) => open(c) - open(a))[0];
          if (cb) E.passGround(m, taker, cb, 0.4); else E.passLob(m, taker, null, 0.9, { x: E.xOf(t, 0.1), z: 0 });
        }
        b.offside = null;
        break;
      }
      case 'corner': {
        if (Math.random() < 0.15) {
          const near = mates.filter((q) => !q.gk).sort((a, c) => E.dist(a, taker) - E.dist(c, taker))[0];
          E.passGround(m, taker, near, 0.3);
        } else {
          const box = mates.filter((q) => Math.abs(gx - q.x) < 14 && Math.abs(q.z) < 16);
          const q = box[Math.floor(Math.random() * box.length)];
          E.passLob(m, taker, q || null, 0.6, q ? null : { x: gx - t.dir * 9, z: 0 }, true);
        }
        b.offside = null;
        break;
      }
      case 'penalty': {
        const r = Math.random();
        const tz = r < 0.12 ? M.rand(-0.6, 0.6) : (Math.random() < 0.5 ? -1 : 1) * M.rand(1.5, 2.9);
        const ty = M.rand(0.3, 1.9);
        b.owner = null;
        E.setPieceShot(m, taker, M.rand(0.5, 0.82), tz, ty, false);
        break;
      }
      case 'freekick': {
        const dist = Math.hypot(gx - b.x, b.z);
        if (sp.direct && dist < 30 && Math.random() < 0.8) {
          b.owner = null;
          const side = -Math.sign(b.z || (Math.random() - 0.5));
          E.setPieceShot(m, taker, M.rand(0.52, 0.72), side * M.rand(2.0, 3.1), M.rand(1.4, 2.15), true);
        } else if (E.uOf(t, b.x) > 0.35) {
          const box = mates.filter((q) => Math.abs(gx - q.x) < 16 && Math.abs(q.z) < 18);
          const q = box[Math.floor(Math.random() * box.length)];
          E.passLob(m, taker, q || null, 0.6, q ? null : { x: gx - t.dir * 10, z: 0 }, true);
        } else {
          const cand = mates.filter((q) => !q.gk && E.dist(q, taker) < 30).sort((a, c) => (open(c) + E.uOf(t, c.x) * 5) - (open(a) + E.uOf(t, a.x) * 5));
          if (cand[0]) E.passGround(m, taker, cand[0], 0.4); else E.passLob(m, taker, null, 0.7, { x: taker.x + t.dir * 30, z: 0 });
        }
        break;
      }
    }
  };
  GF.AI = AI;
})(window.GF);
