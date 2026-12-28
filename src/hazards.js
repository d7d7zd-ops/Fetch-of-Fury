// 场地机关：TNT 桶、旋转风车与移动挡柱、防死锁间歇泉、第三阶段闪电
import * as THREE from 'three';
import { Parts, sphere, cyl, torus, rbox, toon, toonMesh, canvasTex } from './kit.js';
import { CFG, SIGN, rand, pick } from './config.js';
import { P } from './vfx.js';
import { sfx } from './audio.js';

export class Hazards {
  constructor(game) {
    this.game = game; this.vfx = game.vfx; this.t = 0;
    // TNT
    const b = new Parts();
    b.add(cyl(0.95, 0.95, 2, 16), 0xe8202c).add(cyl(1.03, 1.03, 0.24, 16), 0x3a2230, [0, 0.75, 0]).add(cyl(1.03, 1.03, 0.24, 16), 0x3a2230, [0, -0.75, 0]);
    b.add(cyl(1, 1, 0.75, 16), 0xfff0d0);
    b.add(cyl(0.06, 0.06, 0.6, 6), 0xd8c49a, [0, 1.25, 0], [0, 0, 0.3]);
    const label = new THREE.Mesh(new THREE.CylinderGeometry(1.02, 1.02, 0.8, 20, 1, true), new THREE.MeshLambertMaterial({ map: canvasTex(512, 96, (g) => { g.fillStyle = '#fff0d0'; g.fillRect(0, 0, 512, 96); g.fillStyle = '#1b0d24'; g.textBaseline = 'middle'; g.font = '68px "Luckiest Guy", Impact'; g.textAlign = 'center'; for (let i = 0; i < 4; i++) g.fillText('TNT', 64 + i * 128, 53); }) }));
    this.tnt = new THREE.Group(); const tm = toonMesh(b.build(), { outline: 0.06 }); tm.rotation.z = Math.PI / 2; tm.add(label); this.tntRoll = new THREE.Group(); this.tntRoll.add(tm);
    this.tnt.add(this.tntRoll);
    this.tnt.visible = false; game.scene.add(this.tnt);
    // 挡柱
    this.posts = [-1, 1].map((s) => {
      const p = new Parts();
      for (let i = 0; i < 5; i++) p.add(cyl(0.95, 0.95, 0.42, 20), i % 2 ? 0xffffff : 0xff2f3f, [0, 0.21 + i * 0.42, 0]);
      p.add(torus(1, 0.17), 0xffd21f, [0, 0.9, 0], [Math.PI / 2, 0, 0]).add(sphere(0.8), 0xffd21f, [0, 2.1, 0], [0, 0, 0], [1, 0.5, 1]);
      const m = toonMesh(p.build(), { mat: toon({ emissive: 0xffffff, emissiveIntensity: 0 }), outline: 0.06 }); game.scene.add(m);
      return { m, s, x: 0, z: s * 5, flash: 0 };
    });
    // 风车
    const w = new Parts();
    w.add(cyl(0.7, 0.9, 1.6, 14), 0x6a5a80, [0, 0.8, 0]).add(sphere(0.7), 0xffd21f, [0, 1.6, 0], [0, 0, 0], [1, 0.6, 1]);
    this.arm = 3.3;
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) w.add(rbox(0.72, 0.6, 0.5, 0.1), i % 2 ? 0xffffff : 0xff2f3f, [s * (0.95 + i * 0.7), 0.85, 0]);
    this.mill = toonMesh(w.build(), { outline: 0.06 }); game.scene.add(this.mill);
    // 地面齿轮盖板
    const gear = new Parts(); gear.add(cyl(1.35, 1.35, 0.1, 20), 0x6d5f80);
    for (let i = 0; i < 10; i++) { const a = i * 0.628; gear.add(rbox(0.4, 0.1, 0.4, 0.04), 0x6d5f80, [Math.cos(a) * 1.4, 0, Math.sin(a) * 1.4], [0, -a, 0]); }
    this.gear = toonMesh(gear.build(), { outline: 0, cast: false }); game.scene.add(this.gear);
    // 闪电
    this.bolt = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: 0xe6fbff, side: THREE.DoubleSide, fog: false }));
    this.bolt.visible = false; game.scene.add(this.bolt);
    this.reset();
  }
  reset() { this.rise = 0; this.up = false; this.tntOn = false; this.tnt.visible = false; this.tntT = 7; this.boltT = 0; this.bolt.visible = false; this.place(); }
  place() { const y = -3.2 * (1 - this.rise); this.posts.forEach((q) => (q.m.position.y = y)); this.mill.position.y = y; this.mill.visible = this.gear.visible = this.rise > 0.01; this.posts.forEach((q) => (q.m.visible = this.rise > 0.01)); }

  spawnTNT() {
    const s = pick([-1, 1]);
    this.tntOn = true; this.tnt.visible = true; this.tntLife = 15;
    this.tnt.position.set(s * 7.6, 6, rand(-2.5, 2.5)); this.tv = new THREE.Vector3(-s * rand(2.4, 3.4), 0, rand(-0.6, 0.6));
  }
  explode(bone) {
    const t = this.tnt.position; this.tntOn = false; this.tnt.visible = false; this.tntT = rand(...CFG.tntEvery); this.game.stats.tnt++;
    const vfx = this.vfx;
    vfx.pop('KABOOM!', t.x, 4, t.z, { size: 8.5, fill: '#fff04a', burst: '#ff5a1a', d: 1.2, wobble: 0.12 });
    vfx.burst(P.PUFF, 26, t.x, 1, t.z, 11, { s0: 2.6, s1: 0.5, life: 0.9, color: 0xffb070 });
    vfx.burst(P.FLAME, 30, t.x, 1, t.z, 14, { s0: 2, s1: 0.2, life: 0.7, add: 0.6, color: 0xff7a2a });
    for (let i = 0; i < 12; i++) vfx.emit(P.PUFF, t.x + rand(-0.6, 0.6), 1, t.z, { vy: rand(4, 9), drag: 1.5, s0: 1, s1: 3, life: 1.1, color: 0xff9a5a });
    vfx.ring(t.x, t.z, 9, 0xffa040, 0.6); vfx.shake(0.9); vfx.stop(0.08); sfx('boom');
    this.game.blast(t.x, t.z, 4.5, 11);
    const team = bone.lastTeam >= 0 ? bone.lastTeam : pick([0, 1]);
    bone.meteorTo(rand(-2, 2), SIGN[1 - team] * (CFG.hl - 2.6));
  }
  geyser(bone) {
    const { x, z } = bone.p, vfx = this.vfx;
    for (let i = 0; i < 26; i++) vfx.emit(i % 3 ? P.PUFF : P.FLAME, x + rand(-0.8, 0.8), 0.2, z + rand(-0.8, 0.8), { vy: rand(8, 20), drag: 1.6, s0: 0.9, s1: 2.2, life: rand(0.5, 1), a: 0.85, add: i % 3 ? 0 : 0.6, color: i % 3 ? 0xffe0c8 : 0xff6a1a });
    vfx.ring(x, z, 4.5, 0xff8a3a); vfx.shake(0.35); sfx('steam');
    this.game.blast(x, z, 3.4, 12);
    bone.launch(rand(-5, 5) - x * 0.35, 15, -z * 0.55 + rand(-2, 2)); bone.stall = 0; bone.anchor.copy(bone.p);
  }
  lightning(x, z) {
    const pts = [], n = 9; let ox = 0;
    for (let i = 0; i <= n; i++) { const y = 22 * (1 - i / n); ox = i === n ? 0 : ox + rand(-1.4, 1.4); const w = 0.15 + 0.3 * (1 - i / n); pts.push(x + ox - w, y, z, x + ox + w, y, z); }
    const g = new THREE.BufferGeometry(), idx = []; for (let i = 0; i < n; i++) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)); g.setIndex(idx);
    this.bolt.geometry.dispose(); this.bolt.geometry = g; this.boltT = 0.35;
    this.game.flash = 1; this.vfx.shake(0.8); this.vfx.ring(x, z, 8, 0xbff2ff, 0.6); sfx('zap');
    this.vfx.burst(P.SPARK, 24, x, 0.6, z, 14, { s0: 1.3, add: 1, color: 0xbff2ff, life: 0.6 });
  }

  // 圆柱推开实体，返回是否碰到
  pushOut(p, r) {
    if (this.rise < 0.6) return null;
    for (const q of this.posts) {
      const dx = p.x - q.x, dz = p.z - q.z, d = Math.hypot(dx, dz), R = 1.05 + r;
      if (d < R) { const nx = dx / (d || 1), nz = dz / (d || 1); p.x = q.x + nx * R; p.z = q.z + nz * R; return { q, nx, nz }; }
    }
    return null;
  }

  update(dt, phase, playing) {
    this.t += dt;
    const g = this.game, vfx = this.vfx;
    // TNT（仅第一阶段）
    if (phase === 0 && playing && !this.tntOn && (this.tntT -= dt) <= 0) this.spawnTNT();
    if (this.tntOn) {
      const p = this.tnt.position; this.tv.y -= CFG.gravity * dt; p.addScaledVector(this.tv, dt);
      if (p.y < 0.98) { p.y = 0.98; this.tv.y *= -0.35; }
      if (Math.abs(p.x) > CFG.hw - 1.1) { p.x = Math.sign(p.x) * (CFG.hw - 1.1); this.tv.x *= -1; g.arena.hitWall(Math.sign(p.x), p.z, 5); }
      if (Math.abs(p.z) > 5) this.tv.z = -Math.sign(p.z) * Math.abs(this.tv.z);
      this.tnt.rotation.y = Math.atan2(this.tv.x, this.tv.z); this.tntRoll.rotation.x += Math.hypot(this.tv.x, this.tv.z) * dt;
      this.tnt.scale.setScalar(1 + Math.sin(this.t * 9) * 0.05);
      if (Math.random() < dt * 40) vfx.emit(P.SPARK, p.x + Math.cos(this.tnt.rotation.y) * 1.3, p.y + 0.3, p.z - Math.sin(this.tnt.rotation.y) * 1.3, { s0: 0.9, life: 0.2, add: 1, color: 0xffe24a, rot: rand(3), vy: 2 });
      for (const b of g.bones) if (!b.meteor && b.p.distanceTo(p) < 1.9) { this.explode(b); break; }
      if (this.tntOn && (this.tntLife -= dt) <= 0) { this.tntOn = false; this.tnt.visible = false; this.tntT = rand(...CFG.tntEvery); vfx.burst(P.PUFF, 8, p.x, 1, p.z, 4, { s0: 1.2 }); }
    }
    // 弹珠迷阵（仅第二阶段）
    const want = phase === 1;
    if (want !== this.up) { this.up = want; sfx('gear'); vfx.shake(0.4); }
    this.rise += ((want ? 1 : 0) - this.rise) * Math.min(1, dt * 4); if (!want && this.rise < 0.02) this.rise = 0;
    for (const q of this.posts) { q.x = Math.sin(this.t * 0.95 + (q.s > 0 ? 0 : Math.PI)) * 5.6; q.m.position.x = q.x; q.m.position.z = q.z; q.flash = Math.max(0, q.flash - dt * 4); q.m.material.emissiveIntensity = q.flash * 0.6; const s = 1 + q.flash * 0.18; q.m.scale.set(s, 1, s); }
    const om = 1.9; this.mill.rotation.y += om * dt; this.gear.rotation.y -= dt; this.place();
    if (this.rise > 0.6) {
      for (const b of g.bones) if (!b.meteor && b.p.y < 2.4) {
        const c = this.pushOut(b.p, 0.6);
        if (c) {
          const vn = b.v.x * c.nx + b.v.z * c.nz; if (vn < 0) { b.v.x -= 2 * vn * c.nx; b.v.z -= 2 * vn * c.nz; }
          b.v.x = b.v.x * 1.1 + c.nx * 4; b.v.z = b.v.z * 1.1 + c.nz * 4; c.q.flash = 1; b.squash = 1; sfx('boing', 0.1);
          if (vn < -8) vfx.pop('BOING!', c.q.x, 4, c.q.z, { size: 4, fill: '#7dfff2', burst: '#7a2bff', d: 0.7 });
          vfx.burst(P.STAR, 5, b.p.x, 1.2, b.p.z, 7, { s0: 0.6, color: 0xffd21f, life: 0.4 });
        }
        this.bladeHit(b.p, 0.6, (nx, nz, sp) => {
          const vn = b.v.x * nx + b.v.z * nz; const add = Math.max(0, sp * 1.3 + 3 - vn); b.v.x += nx * add; b.v.z += nz * add; if (add > 6) { b.v.y = 4; sfx('boing', 0.15); b.squash = 1; }
        });
      }
      for (const k of g.kickers) if (k.y < 1.2) {
        this.pushOut(k.p, 0.45);
        if (k.state !== 'tumble') this.bladeHit(k.p, 0.4, (nx, nz, sp) => k.bowl(nx * (4 + sp), 6, nz * (4 + sp)));
      }
      for (const d of g.dogs) if (d.y < 1) this.pushOut(d.p, 1);
    }
    this.boltT -= dt; this.bolt.visible = this.boltT > 0 && Math.sin(this.boltT * 70) > -0.5;
  }
  bladeHit(p, r, cb) {
    const a = -this.mill.rotation.y, dx = Math.cos(a), dz = Math.sin(a);
    const al = p.x * dx + p.z * dz, d = Math.hypot(p.x, p.z);
    if (d < 0.95 + r) { const nx = p.x / (d || 1), nz = p.z / (d || 1); p.x = nx * (0.95 + r); p.z = nz * (0.95 + r); cb(nx, nz, 1); return; }
    if (Math.abs(al) > this.arm + r) return;
    const nx0 = -dz, nz0 = dx, pr = p.x * nx0 + p.z * nz0;
    if (Math.abs(pr) > 0.3 + r) return;
    const s = Math.sign(pr) || 1, push = s * (0.3 + r) - pr; p.x += nx0 * push; p.z += nz0 * push;
    // rotation.y 正向旋转时，xz 平面角度递减；叶片速度沿 -sign(al)*n0
    cb(nx0 * s, nz0 * s, Math.max(0, -Math.sign(al) * s) * Math.abs(al) * 1.9);
  }
}
