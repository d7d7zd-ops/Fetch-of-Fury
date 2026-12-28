// 规则主循环：阶段推进、警戒圈判定、能量与弹簧拳、胜负、弹幕事件入口
import { Arena } from './arena.js';
import { Gate } from './gate.js';
import { Bone } from './bone.js';
import { Dog } from './dog.js';
import { Kicker, tickBoots } from './kicker.js';
import { Hazards } from './hazards.js';
import { CFG, RED, BLUE, SIGN, TEAM, rand, clamp } from './config.js';
import { parseEvent } from './commands.js';
import { P } from './vfx.js';
import { sfx } from './audio.js';

export class Game {
  constructor(scene, vfx) {
    this.scene = scene; this.vfx = vfx; this.flash = 0; this.t = 0;
    this.players = new Map(); this.kickers = []; this.bones = []; this.dogs = [];
    this.arena = new Arena(scene, vfx);
    this.gates = [new Gate(scene, vfx, RED), new Gate(scene, vfx, BLUE)];
    this.hazards = new Hazards(this);
    this.dogs.push(new Dog(this)); this.shadowDog = new Dog(this, true); this.shadowDog.set('gone');
    this.silver = null; this.round = 0;
    this.listeners = {};
    this.start();
  }
  on(n, f) { (this.listeners[n] ||= []).push(f); }
  emit(n, ...a) { this.listeners[n]?.forEach((f) => f(...a)); }

  start() {
    this.round++; this.time = 0; this.phase = 0; this.overtime = 0; this.over = false; this.playing = false; this.winner = -1; this.count = 3.6; this.lastCount = 4; this.endT = 0; this.slowmo = 0;
    this.energy = [0, 0]; this.armed = [0, 0]; this.stats = { bonks: 0, bites: 0, fists: 0, tnt: 0, geysers: 0 };
    this.gates.forEach((g) => g.reset()); this.hazards.reset();
    this.bones.forEach((b) => b.dispose()); this.bones = [];
    this.dogs = [this.dogs[0]]; this.dogs[0].reset(0, 0); this.shadowDog.reset(0, 0); this.shadowDog.set('gone'); this.shadowDog.group.visible = false;
    for (const p of this.players.values()) { p.kicks = p.score = p.saves = p.minTier = 0; }
    this.kickers.forEach((k) => { k.setBoot(); k.state = 'run'; k.tilt = 0; k.p.set(rand(-6, 6), 0, k.s * rand(6, 13)); k.y = rand(5, 10); k.vy = 0; k.v.set(0, 0, 0); });
    this.emit('start');
  }

  // ---------- 弹幕事件 ----------
  handle(ev) {
    const cmd = parseEvent(ev), u = ev.user; let pl = this.players.get(u.id);
    if (pl) pl.active = this.t;
    if (cmd.join !== undefined && !pl) pl = this.join(u, cmd.join);
    this.emit('chat', ev, pl);
    if (!pl || this.over) return;
    if (cmd.energy) this.addEnergy(pl.team, cmd.energy);
    if (cmd.tier && pl.kicker) { pl.minTier = Math.min(3, Math.max(pl.minTier, pl.kicker.bootTier) + cmd.tier); pl.kicker.setBoot(); }
    if (cmd.kick) { if (pl.kicker) { if (pl.kicker.state !== 'tumble') pl.kicker.superKick(); } else this.addEnergy(pl.team, 1); }
  }
  join(user, team) {
    const pl = { user, team, kicks: 0, score: 0, saves: 0, minTier: 0, active: this.t, texture: () => user.texture(team) };
    const mates = this.kickers.filter((k) => k.team === team);
    if (mates.length >= CFG.maxPerTeam) { // 满员：顶替最久没发弹幕的人，否则作为场外应援
      const old = mates.reduce((a, b) => (a.player.active < b.player.active ? a : b));
      if (this.t - old.player.active > CFG.idleReplace || user.me) this.leave(old.player);
    }
    this.players.set(user.id, pl);
    if (this.kickers.filter((k) => k.team === team).length < CFG.maxPerTeam) { pl.kicker = new Kicker(this, pl); this.kickers.push(pl.kicker); this.vfx.ring(pl.kicker.p.x, pl.kicker.p.z, 2.2, TEAM[team].color); }
    return pl;
  }
  leave(pl) { this.players.delete(pl.user.id); if (pl.kicker) { this.kickers.splice(this.kickers.indexOf(pl.kicker), 1); this.vfx.burst(P.PUFF, 6, pl.kicker.p.x, 1, pl.kicker.p.z, 3); pl.kicker.dispose(); } }
  addEnergy(team, n) { if (this.playing) { const o = this.energy[team]; this.energy[team] = Math.min(100, o + n); if (o < 100 && this.energy[team] >= 100) this.emit('armed', team); } }

  // ---------- 规则 ----------
  boneFor(k) {
    if (this.bones.length === 1) return this.bones[0];
    const [a, b] = this.bones; // 双骨：以近为主，带一点粘性避免反复横跳
    const d = (q) => q.p.distanceToSquared(k.p) * (k.bone === q ? 0.6 : 1); return d(a) < d(b) ? a : b;
  }
  rankKickers() {
    for (const b of this.bones) for (const t of [0, 1]) {
      const l = this.kickers.filter((k) => k.team === t && k.state === 'run' && this.boneFor(k) === b);
      for (const k of l) k.dist = Math.hypot(k.p.x - b.p.x, k.p.z - b.p.z);
      l.sort((x, y) => x.dist - y.dist).forEach((k, i) => (k.rank = i));
    }
  }
  separate() {
    const K = this.kickers;
    for (let i = 0; i < K.length; i++) for (let j = i + 1; j < K.length; j++) {
      const a = K[i], b = K[j]; if (a.state === 'tumble' || b.state === 'tumble') continue;
      const dx = b.p.x - a.p.x, dz = b.p.z - a.p.z, d2 = dx * dx + dz * dz;
      if (d2 < 1.3 && d2 > 1e-5) { const d = Math.sqrt(d2), m = (1.14 - d) * 0.25 / d; a.p.x -= dx * m; a.p.z -= dz * m; b.p.x += dx * m; b.p.z += dz * m; }
    }
  }
  // 恶犬起跳：防守方自动小人吓得一哆嗦，把极限救球留给发弹幕的观众
  scare(side, b) { for (const k of this.kickers) if (k.team === side && k.dash <= 0 && Math.hypot(k.p.x - b.p.x, k.p.z - b.p.z) < 6) { k.cd = Math.max(k.cd, rand(...CFG.fright)); if (k.y <= 0) k.vy = 4; } }
  blast(x, z, r, pow) {
    for (const k of this.kickers) { const dx = k.p.x - x, dz = k.p.z - z, d = Math.hypot(dx, dz); if (d < r) { const f = pow * (1 - d / r * 0.5); k.bowl((dx / (d || 1)) * f * 0.8, f, (dz / (d || 1)) * f * 0.8); } }
  }
  bite(side, dt, heat) {
    if (!this.playing) return;
    this.stats.bites += dt;
    const dmg = CFG.biteDPS * (1 + heat * CFG.biteHeatMul) * (1 + this.overtime * CFG.overtimeRamp) * dt;
    if (this.gates[side].damage(dmg)) this.finish(1 - side);
  }
  finish(winner) {
    this.winner = winner; this.over = true; this.playing = false; this.endT = 0; this.slowmo = 1.7; this.flash = 0.8;
    this.bones.forEach((b) => b.launch(rand(-6, 6), 12, SIGN[winner] * 6));
    this.dogs.forEach((d) => { if (d === this.dogs[0]) d.victory(1 - winner); else { d.set('idle'); d.y = 0; } });
    this.vfx.pop('CRUNCH!', 0, 6, SIGN[1 - winner] * (CFG.hl - 9.5), { size: 8, fill: '#fff04a', burst: TEAM[winner].css, d: 1.8, wobble: 0.1 });
    const mvp = [...this.players.values()].filter((p) => p.team === winner && p.score > 0).sort((a, b) => b.score - a.score).slice(0, 3);
    this.emit('over', winner, mvp);
  }
  setPhase(i) {
    this.phase = i; this.emit('phase', i);
    if (i === 2) {
      this.hazards.lightning(0, 0); this.blast(0, 0, 5, 13);
      this.silver = new Bone(this, true); this.silver.spawn(0, 0, 9); this.bones.push(this.silver);
      const s = this.shadowDog, o = this.dogs[0]; s.reset(-o.p.x || 3, -o.p.z); s.set('chase'); this.dogs.push(s);
      this.vfx.burst(P.PUFF, 20, s.p.x, 1.5, s.p.z, 8, { s0: 1.8, color: 0x6a45c0 }); this.vfx.pop('x2', 0, 5, 0, { size: 7, fill: '#d8f8ff', burst: '#6a1fff', d: 1.4 });
    } else this.vfx.shake(0.3);
  }
  // 测试台：跳到下一阶段
  skipPhase() { if (this.playing && this.phase < 2) this.time = CFG.phases[this.phase + 1]; else if (this.playing) this.time = CFG.duration; }

  update(dt) {
    this.t += dt; this.flash = Math.max(0, this.flash - dt * 2.2);
    if (!this.over && !this.playing) {
      this.count -= dt; const c = Math.ceil(this.count - 0.6);
      if (c !== this.lastCount && c >= 0 && c <= 3) {
        this.lastCount = c;
        if (c) { this.vfx.pop(String(c), 0, 4, 0, { size: 9, burst: '', d: 0.9 }); sfx('beep'); }
        else { this.vfx.pop('FETCH!', 0, 5, 0, { size: 11, d: 1.2, wobble: 0.08 }); sfx('go'); this.bones.push(new Bone(this)); }
      }
      if (this.count <= 0) this.playing = true;
    }
    if (this.playing) {
      this.time += dt; this.overtime = Math.max(0, this.time - CFG.duration);
      if (this.phase < 2 && this.time >= CFG.phases[this.phase + 1]) this.setPhase(this.phase + 1);
    }
    // 骨头与警戒圈
    const alarm = [false, false];
    for (const b of this.bones) {
      b.update(dt);
      const s = b.p.z < 0 ? 0 : 1, inZ = !b.meteor && Math.hypot(b.p.x, b.p.z - SIGN[s] * CFG.hl) < CFG.zoneR;
      const z = inZ ? s : -1; if (z !== b.zone) { b.zone = z; b.zoneT = 0; } b.zoneT += dt;
      if (inZ && this.playing) alarm[s] = true;
      if (!this.playing) continue;
      if (inZ && this.energy[s] >= 100 && b.zoneT > 0.45) this.fist(s, b);
      const biting = this.dogs.some((d) => d.state === 'maul' && d.bone === b);
      if (b.stall > (biting ? CFG.stallTimeBiting : CFG.stallTime)) { this.hazards.geyser(b); this.stats.geysers++; }
    }
    this.alarm = alarm;
    // 恶犬认领骨头
    if (this.bones.length === 2 && this.dogs.length === 2) {
      const [a, b] = this.dogs; if (a.state === 'chase' || !a.bone) a.bone = this.bones[0]; if (b.state === 'chase' || !b.bone) b.bone = this.bones[1];
    } else this.dogs[0].bone = this.bones[0] || null;
    this.rankKickers();
    // 随机更新顺序，避免固定一方抢先触球（逐帧交替会与触球冷却的帧数同相，仍有偏向）
    const flip = Math.random() < 0.5, K = this.kickers; for (let i = 0; i < K.length; i++) K[flip ? i : K.length - 1 - i].update(dt);
    this.separate();
    for (const d of this.dogs) d.update(dt);
    this.hazards.update(dt, this.phase, this.playing);
    this.gates.forEach((g) => g.update(dt, this.t));
    this.arena.update(dt, alarm, this.phase);
    tickBoots(this.t);
    if (this.over && (this.endT += dt) > CFG.restartDelay) this.start();
  }
  fist(team, b) {
    this.energy[team] = 0; this.stats.fists++;
    const { x, z } = b.p, S = SIGN[team]; this.gates[team].punch(x, z);
    b.launch(clamp(-x * 1.2, -6, 6) + rand(-3, 3), 9, -S * 20); b.cd = 0.5; b.lastTeam = team;
    this.vfx.pop('POW!', x, 4, z - S * 1.5, { size: 7.5, fill: '#fff04a', burst: TEAM[team].css, d: 1.1 });
    this.vfx.burst(P.STAR, 16, x, 1.2, z, 12, { s0: 0.9, color: TEAM[team].light }); this.vfx.ring(x, z, 6, TEAM[team].color); this.vfx.shake(0.6); this.vfx.stop(0.07); sfx('punch');
    for (const d of this.dogs) if (d.bone === b) d.savedBy = null;
  }
}
