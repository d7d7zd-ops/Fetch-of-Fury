// 球场小豆丁：2 头身橡皮骑士，巨大右脚战靴
import * as THREE from 'three';
import { Parts, sphere as ball, cyl, cone, torus, rbox, toon, toonMesh } from './kit.js';
import { CFG, SIGN, TEAM, rand, clamp, damp, angDiff } from './config.js';
import { P } from './vfx.js';
import { sfx } from './audio.js';

const sphere = (r, w = 13, h = 9) => ball(r, w, h); // 同屏 30+ 人，降低面数
let bodies, boots, bootMats;
function assets() {
  if (bodies) return;
  bodies = TEAM.map((T) => {
    const p = new Parts();
    p.add(sphere(0.5), T.color, [0, 0.72, 0], [0, 0, 0], [1, 1, 0.92]);
    p.add(torus(0.46, 0.09), T.trim, [0, 0.62, 0], [Math.PI / 2, 0, 0]);
    p.add(sphere(0.46), 0xffd9b8, [0, 1.36, 0.06]);
    p.add(new THREE.SphereGeometry(0.53, 18, 10, 0, 6.283, 0, 1.45), T.color, [0, 1.42, -0.02], [-0.25, 0, 0]);
    p.add(torus(0.5, 0.075), T.trim, [0, 1.46, 0], [Math.PI / 2 - 0.25, 0, 0]);
    p.add(cone(0.15, 0.5), T.light, [0, 2.05, -0.15], [-0.4, 0, 0]);
    for (const s of [-1, 1]) {
      p.add(sphere(0.13, 10, 8), 0xffffff, [s * 0.17, 1.42, 0.45], [0, 0, 0], [1, 1.25, 0.6]);
      p.add(sphere(0.07, 8, 6), 0x1b0d24, [s * 0.16, 1.43, 0.53]);
      p.add(sphere(0.17, 10, 8), 0xffffff, [s * 0.56, 0.86, 0.08]);
    }
    p.add(sphere(0.17, 10, 8), 0x3a2230, [-0.24, 0.13, 0.08], [0, 0, 0], [1, 0.75, 1.4]);
    return p.build();
  });
  const boot = (c, trim, sole, extra) => {
    const p = new Parts();
    p.add(cyl(0.25, 0.28, 0.5), c, [0, 0.42, -0.12]).add(sphere(0.36), c, [0, 0.24, 0.26], [0, 0, 0], [0.95, 0.8, 1.35]);
    p.add(rbox(0.62, 0.13, 1.1, 0.06), sole, [0, 0.03, 0.18]).add(torus(0.27, 0.08), trim, [0, 0.66, -0.12], [Math.PI / 2, 0, 0]);
    extra?.(p); return p.build();
  };
  const studs = (c) => (p) => { for (const s of [-1, 1]) for (let i = 0; i < 3; i++) p.add(sphere(0.07, 6, 5), c, [s * 0.33, 0.24, 0.02 + i * 0.24]); p.add(cone(0.12, 0.3), c, [0, 0.28, 0.82], [Math.PI / 2, 0, 0]); };
  const jets = (c) => (p) => { for (const s of [-1, 1]) p.add(cyl(0.11, 0.16, 0.4), c, [s * 0.32, 0.34, -0.38], [-1.2, 0, 0]).add(cone(0.1, 0.45), c, [s * 0.34, 0.6, -0.3], [-0.9, 0, s * -0.5]); };
  boots = [
    boot(0x9a6238, 0xc99a62, 0x4a2a18),
    boot(0xc98a3a, 0xf4cf7a, 0x5a3a1a, studs(0xfff0b8)),
    boot(0xffc21a, 0xff5a1a, 0xc22a10, jets(0xff6a1a)),
    boot(0xffffff, 0xffffff, 0x7a2bff, (p) => { studs(0xffffff)(p); jets(0xffffff)(p); }),
  ];
  const m = toon(); bootMats = [m, m, toon({ emissive: 0xff7a00, emissiveIntensity: 0.35 }), toon({ emissive: 0xff00ff, emissiveIntensity: 0.8 })];
}
export function tickBoots(t) { if (bootMats) { bootMats[3].color.setHSL((t * 0.6) % 1, 0.9, 0.7); bootMats[3].emissive.setHSL((t * 0.6) % 1, 1, 0.45); } }

export class Kicker {
  constructor(game, player) {
    assets();
    this.game = game; this.player = player; this.team = player.team; this.s = SIGN[this.team];
    this.p = new THREE.Vector3(rand(-6, 6), 0, this.s * rand(6, 13)); this.v = new THREE.Vector3();
    this.y = 9; this.vy = 0; this.rot = this.s > 0 ? Math.PI : 0; this.spin = 0; this.tilt = 0;
    this.state = 'run'; this.cd = rand(1); this.t = rand(10); this.dash = 0; this.superCd = 0; this.slide = 0; this.think = 0;
    this.speed = rand(5, 6); this.ox = rand(-1, 1); this.oz = rand(-1, 1); this.rank = 9;
    const g = this.group = new THREE.Group(); this.inner = new THREE.Group(); this.inner.position.y = 0.8; g.add(this.inner);
    this.body = toonMesh(bodies[this.team], { outline: 0.045 }); this.body.position.y = -0.8;
    this.boot = toonMesh(boots[0], { outline: 0.045 }); this.boot.position.set(0.32, -0.8, 0.05);
    this.inner.add(this.body, this.boot);
    this.tag = new THREE.Sprite(new THREE.SpriteMaterial({ map: player.texture(), depthWrite: false })); this.tag.renderOrder = 8;
    this.tag.scale.setScalar(1.25); g.add(this.tag);
    g.scale.setScalar(1.12);
    this.bootTier = -1; this.setBoot();
    game.scene.add(g);
  }
  dispose() { this.game.scene.remove(this.group); this.tag.material.dispose(); }
  setBoot() {
    const T = CFG.bootTiers; let i = 0; while (i < 3 && this.player.kicks >= T[i + 1]) i++;
    i = Math.max(i, this.player.minTier);
    if (i === this.bootTier) return;
    if (this.bootTier >= 0) { this.vfxUp = 1; this.game.vfx.burst(P.STAR, 9, this.p.x, 1.2, this.p.z, 6, { s0: 0.7, color: [0, 0xffc97a, 0xffd21f, 0xff6af4][i] }); }
    this.bootTier = i;
    this.boot.geometry = this.boot.outline.geometry = boots[i]; this.boot.material = bootMats[i];
    this.bootScale = 1.05 + i * 0.24;
  }
  // 弹幕触发：冲刺重踢
  superKick() { if (this.superCd > 0) return; this.superCd = CFG.kick.superCooldown; this.dash = 2.6; this.cd = 0; this.game.vfx.ring(this.p.x, this.p.z, 2.4, TEAM[this.team].color); }
  bowl(vx, vy, vz) {
    this.state = 'tumble'; this.v.set(vx, 0, vz); this.vy = vy; this.spin = rand(9, 15) * (Math.random() < 0.5 ? -1 : 1); this.down = 0.7; this.slide = 0;
    this.game.vfx.burst(P.STAR, 4, this.p.x, 1.4, this.p.z, 5, { s0: 0.55, color: 0xffd21f }); sfx('bowl', 0.08);
  }

  update(dt) {
    const { game, p, v } = this; this.t += dt; this.cd -= dt; this.dash -= dt; this.slide -= dt; this.superCd -= dt;
    this.vy -= CFG.gravity * dt; this.y += this.vy * dt;
    const air = this.y > 0.02;
    if (this.y <= 0) { this.y = 0; if (this.state === 'tumble' && this.vy < -6) { this.vy *= -0.35; } else this.vy = 0; }
    if (this.state === 'tumble') {
      if (!air) { const f = Math.exp(-4 * dt); v.multiplyScalar(f); this.spin *= f; this.down -= dt; }
      this.tilt += this.spin * dt;
      if (this.down <= 0) { this.state = 'run'; this.tilt = ((this.tilt % 6.283) + 9.42) % 6.283 - 3.14; }
    } else if (game.over) this.celebrate(dt);
    else if (game.playing) this.play(dt); else { v.multiplyScalar(Math.exp(-6 * dt)); }

    p.x += v.x * dt; p.z += v.z * dt;
    const W = CFG.hw - 0.4, L = CFG.hl - 0.5;
    if (Math.abs(p.x) > W) { p.x = Math.sign(p.x) * W; if (this.state === 'tumble') { v.x *= -0.8; game.arena.hitWall(Math.sign(p.x), p.z, 5); } }
    p.z = clamp(p.z, -L, L);
    this.animate(dt, air);
  }

  play(dt) {
    const { game, p, v } = this;
    const b = this.bone = game.boneFor(this);
    const dx = b.p.x - p.x, dz = b.p.z - p.z, d = Math.hypot(dx, dz);
    if (this.slide > 0) { v.multiplyScalar(Math.exp(-3 * dt)); return; }
    // 踢球
    if (d < 1.75 && b.p.y < 1.9 && b.cd <= 0 && this.cd <= 0 && !b.meteor) return this.doKick(b, dx, dz);
    // 跑位：离球最近的几名直接抢点，其余保持扇形站位等第二落点
    const home = this.s * b.p.z, chase = this.dash > 0 || this.rank < 5;
    let tx, tz;
    if (chase) { const lead = clamp(d / 9, 0, 0.5); tx = b.p.x + b.v.x * lead + this.ox * 0.4; tz = b.p.z + b.v.z * lead + this.s * 0.7; }
    else if (this.rank % 3 === 0) { tx = this.ox * 5.5 + b.p.x * 0.2; tz = this.s * (CFG.hl - 4.2 + this.oz * 1.5); } // 守门
    else { tx = b.p.x * 0.6 + this.ox * 6; tz = b.p.z + this.s * (3 + (this.oz + 1) * 2) * (home > 8 ? 0.5 : 1); }
    let ax = tx - p.x, az = tz - p.z; const l = Math.hypot(ax, az), sp = this.dash > 0 ? 13 : this.speed * (chase ? 1.12 : 0.9) * clamp(l / 1.2, 0, 1);
    ax /= l || 1; az /= l || 1;
    v.x = damp(v.x, ax * sp, 7, dt); v.z = damp(v.z, az * sp, 7, dt);
    if (this.dash > 0 && Math.random() < dt * 40) game.vfx.emit(P.PUFF, p.x, 0.4, p.z, { s0: 0.9, s1: 0.2, life: 0.35, color: TEAM[this.team].light, a: 0.8 });
  }

  doKick(b, dx, dz) {
    const { game, p, v, s } = this, K = CFG.kick, vfx = game.vfx, sup = this.dash > 0;
    const own = s * b.p.z > CFG.hl - CFG.zoneR - 1;
    let spread = sup ? 0.28 : K.spread * (own ? 1.35 : 1);
    // 目标：对方大门；贴墙时自然形成折线
    let a = Math.atan2(rand(-3, 3) - b.p.x, -s * CFG.hl - b.p.z);
    a += (rand() + rand() - 1) * spread * 1.6;
    if (own) a = Math.atan2(Math.sin(a) * 1.4, Math.cos(a)); // 解围球更偏向两翼
    const pw = K.power + this.bootTier * K.tierPower + b.tier * K.heatPower + (sup ? K.superPower : 0) + rand(-1.5, 1.5);
    const lift = Math.random() < 0.45 || sup ? rand(4, 7) + this.bootTier * 0.9 : rand(0.5, 2);
    const saving = game.dogs.find((q) => q.bone === b && (q.state === 'wind' || q.state === 'leap') && q.side === this.team);
    b.launch(Math.sin(a) * pw, lift, Math.cos(a) * pw);
    b.cd = CFG.bone.cd; b.lastTeam = this.team; b.lastKicker = this; b.addKick();
    if (saving) saving.savedBy = this;
    this.player.kicks++; this.player.score++; this.setBoot(); game.addEnergy(this.team, CFG.energy.kick);
    this.cd = K.cooldown * rand(0.8, 1.2); this.slide = 0.34; this.dash = 0; this.rot = Math.atan2(dx, dz);
    v.set(Math.sin(this.rot) * 7, 0, Math.cos(this.rot) * 7);
    const heavy = sup || this.bootTier >= 3;
    sfx(heavy ? 'super' : 'kick');
    vfx.emit(P.SPARK, b.p.x, b.p.y + 0.3, b.p.z, { s0: heavy ? 5 : 2.6, s1: 0.4, life: 0.22, add: 1, rot: rand(1) });
    vfx.burst(P.STAR, heavy ? 10 : 4, b.p.x, b.p.y, b.p.z, heavy ? 11 : 6, { s0: 0.6, life: 0.4, color: TEAM[this.team].light });
    if (heavy) { vfx.stop(0.04); vfx.shake(0.22 + b.tier * 0.05); vfx.ring(b.p.x, b.p.z, 3.6, TEAM[this.team].color); }
    else if (b.tier === 3) vfx.shake(0.14);
    if (sup || (heavy && Math.random() < 0.3)) vfx.pop(Math.random() < 0.5 ? 'POW!' : 'KICK!', b.p.x, 3.2, b.p.z, { size: 4.6, burst: TEAM[this.team].css, d: 0.7 });
  }

  celebrate(dt) {
    const { v, game } = this, win = game.winner === this.team; v.multiplyScalar(Math.exp(-5 * dt));
    if (win) { if (this.y <= 0) this.vy = rand(6, 10); this.rot += dt * 6; } else this.tilt = damp(this.tilt, 1.45, 5, dt);
  }

  animate(dt, air) {
    const sp = Math.hypot(this.v.x, this.v.z), run = this.state === 'run' && !this.game.over;
    if (run && this.slide <= 0) {
      if (sp > 1) this.rot += angDiff(this.rot, Math.atan2(this.v.x, this.v.z)) * Math.min(1, dt * 12);
      this.tilt = damp(this.tilt, sp * 0.035, 10, dt);
    } else if (this.slide > 0) this.tilt = damp(this.tilt, -0.85, 25, dt);
    const ph = this.t * 13, bob = run && !air ? Math.abs(Math.sin(ph)) * clamp(sp / 6, 0, 1) : 0;
    this.group.position.set(this.p.x, this.y + bob * 0.28, this.p.z);
    this.inner.rotation.set(this.tilt, 0, 0); this.group.rotation.y = this.rot;
    const sq = run ? Math.sin(ph * 2) * 0.05 * clamp(sp / 6, 0, 1) : 0; this.body.scale.set(1 - sq, 1 + sq, 1 - sq);
    const k = this.slide > 0 ? Math.sin((this.slide / 0.34) * Math.PI) : 0;
    this.boot.position.z = 0.05 + (run && this.slide <= 0 ? Math.sin(ph) * 0.4 * clamp(sp / 5, 0, 1) : 0) + k * 0.8;
    this.boot.position.y = -0.8 + k * 0.45; this.boot.rotation.x = -k * 0.9;
    this.vfxUp = Math.max(0, (this.vfxUp || 0) - dt * 2);
    this.boot.scale.setScalar(this.bootScale * (1 + k * 0.45 + this.vfxUp * 0.5));
    // 挡住骨头的头像牌自动变淡
    const near = this.game.bones.some((b) => Math.abs(b.p.x - this.p.x) < 1.5 && b.p.z - this.p.z < 0.6 && b.p.z - this.p.z > -3);
    this.tag.material.opacity = damp(this.tag.material.opacity, near ? 0.3 : 1, 14, dt);
    this.tag.position.y = 3 + (this.state === 'tumble' ? 0.2 : 0);
    if (this.bootTier === 2 && sp > 3 && Math.random() < dt * 9) this.game.vfx.emit(P.FLAME, this.p.x, 0.4, this.p.z, { s0: 0.7, life: 0.3, add: 0.6, color: 0xff7a2a });
    if (this.bootTier === 3 && Math.random() < dt * 9) this.game.vfx.emit(P.SPARK, this.p.x + rand(-0.5, 0.5), rand(0.2, 1), this.p.z + rand(-0.5, 0.5), { s0: 1, life: 0.15, add: 1, color: 0xc8f4ff, rot: rand(3) });
  }
}
