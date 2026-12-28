// 城门：四阶破损、果冻受击、破门爆裂、弹簧拳套、门后水晶
import * as THREE from 'three';
import { Parts, sphere, cyl, cone, torus, rbox, coil, toon, toonMesh } from './kit.js';
import { CFG, SIGN, TEAM, rand } from './config.js';
import { P } from './vfx.js';
import { sfx } from './audio.js';

const W = 6.4, H = 4.5;

export class Gate {
  constructor(scene, vfx, team) {
    this.vfx = vfx; this.team = team; this.s = SIGN[team];
    const T = TEAM[team];
    this.root = new THREE.Group();
    this.root.position.z = this.s * (CFG.hl + 0.25);
    this.root.rotation.y = team ? Math.PI : 0; // 正面永远朝向场内
    // 固定俯视机位看不到下方城门的正面，因此把门面向外倾倒，让上下两扇门在画面里同等大小
    this.tilt = new THREE.Group();
    this.tilt.rotation.x = team ? -1.02 : -0.12;
    this.root.add(this.tilt);
    scene.add(this.root);

    const f = new Parts();
    f.add(rbox(1.5, H + 0.9, 1.4, 0.2), T.dark, [-W / 2 - 0.75, (H + 0.9) / 2, -0.4]);
    f.add(rbox(1.5, H + 0.9, 1.4, 0.2), T.dark, [W / 2 + 0.75, (H + 0.9) / 2, -0.4]);
    f.add(rbox(W + 3, 1.2, 1.5, 0.2), T.dark, [0, H + 0.6, -0.4]);
    f.add(rbox(W + 3.3, 0.3, 1.7, 0.1), T.trim, [0, H + 0.08, -0.35]);
    for (let i = 0; i < 6; i++) f.add(rbox(1, 0.8, 1.3, 0.15), i % 2 ? T.color : T.dark, [-3.9 + i * 1.56, H + 1.5, -0.4]);
    for (const k of [-1, 1]) {
      for (let i = 0; i < 4; i++) f.add(sphere(0.16, 8, 6), T.trim, [k * (W / 2 + 0.75), 0.7 + i * 1.15, 0.36]);
      f.add(cyl(1.25, 1.4, H + 1, 12), T.color, [k * (W / 2 + 2.5), (H + 1) / 2, -0.9]);
      f.add(cyl(1.5, 1.3, 0.6, 12), T.trim, [k * (W / 2 + 2.5), H + 1.1, -0.9]);
      f.add(cone(1.6, 2.2, 12), T.dark, [k * (W / 2 + 2.5), H + 2.4, -0.9]);
      f.add(sphere(0.25, 8, 6), T.trim, [k * (W / 2 + 2.5), H + 3.6, -0.9]);
      f.add(rbox(0.5, 1.1, 0.2, 0.1), 0xffe9a0, [k * (W / 2 + 2.5), 3, 0.38]);
    }
    // 门楣骨头徽记
    for (const k of [-1, 1]) for (const j of [-1, 1]) f.add(sphere(0.24, 10, 8), 0xfff1d0, [k * 0.6, H + 0.7 + j * 0.17, 0.42]);
    f.add(cyl(0.17, 0.17, 1.2, 8), 0xfff1d0, [0, H + 0.7, 0.42], [0, 0, Math.PI / 2]);
    this.tilt.add(toonMesh(f.build(), { outline: 0.07 }));

    // 门洞与水晶
    const hole = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshBasicMaterial({ color: 0x0b0510 }));
    hole.position.set(0, H / 2, -0.75); this.tilt.add(hole);
    this.crystal = toonMesh(new Parts().add(new THREE.OctahedronGeometry(1), T.light, [0, 0, 0], [0, 0, 0], [0.8, 1.35, 0.5]).build(),
      { mat: toon({ emissive: T.color, emissiveIntensity: 0.8 }), outline: 0.06 });
    this.crystal.position.set(0, H / 2, -0.35); this.tilt.add(this.crystal);

    // 门板
    this.door = new THREE.Group(); this.tilt.add(this.door);
    this.planks = [];
    const n = 6, pw = W / n;
    for (let i = 0; i < n; i++) {
      const m = toonMesh(new Parts().add(rbox(pw - 0.05, H, 0.45, 0.1), i % 2 ? 0xa4622f : 0x8a4d22).add(rbox(0.07, H * 0.7, 0.1, 0.02), 0x5d2f14, [0.12, rand(-0.4, 0.4), 0.2]).build(), { outline: 0.04 });
      m.position.set(-W / 2 + (i + 0.5) * pw, H / 2, 0); this.door.add(m); this.planks.push(m);
    }
    this.bands = [];
    for (const y of [1, 3.5]) {
      const b = new Parts().add(rbox(W, 0.5, 0.2, 0.08), team ? 0xaebccd : 0x6d5a78);
      for (let i = 0; i < n; i++) b.add(sphere(0.15, 8, 6), T.trim, [-W / 2 + (i + 0.5) * pw, 0, 0.13]);
      const m = toonMesh(b.build(), { outline: 0.04 }); m.position.set(0, y, 0.3); this.door.add(m); this.bands.push(m);
    }
    const k = new Parts();
    k.add(torus(0.62, 0.13), T.trim, [0, -0.25, 0.15]).add(sphere(0.4), T.color, [0, 0.3, 0.1], [0, 0, 0], [1.2, 1, 0.6]);
    this.knocker = toonMesh(k.build()); this.knocker.position.set(0, 2.35, 0.3); this.door.add(this.knocker);

    // 爪痕与裂洞边缘
    const claw = (sx) => {
      const p = new Parts();
      for (let i = 0; i < 3; i++) p.add(sphere(1, 8, 6), 0x2a0f12, [i * 0.42 - 0.42, i * 0.12, 0.26], [0, 0, 0.35 * sx], [0.11, 1.1 - Math.abs(i - 1) * 0.25, 0.06]);
      return toonMesh(p.build(), { outline: 0, cast: false });
    };
    this.claws = [[-1.9, 2.5, 1], [1.8, 2, -1], [0.3, 3, 1]].map(([x, y, s]) => { const c = claw(s); c.position.set(x, y, 0.12); this.door.add(c); return c; });

    this.buildFist(T);
    this.reset();
  }

  buildFist(T) {
    this.fist = new THREE.Group(); this.fist.visible = false;
    this.fistSpring = toonMesh(new Parts().add(coil(0.42, 7, 0.09), 0xe5ecf7).build(), { outline: 0.03 });
    const g = new Parts();
    g.add(sphere(1.05), T.color, [0, 0, 0.9], [0, 0, 0], [1.1, 0.95, 1]);
    for (let i = 0; i < 4; i++) g.add(sphere(0.36, 10, 8), T.light, [-0.72 + i * 0.48, 0.15, 1.7]);
    g.add(sphere(0.4, 10, 8), T.color, [0.95, 0.3, 1.05], [0, 0, 0], [0.8, 0.8, 1.4]);
    g.add(cyl(0.7, 0.8, 0.5), 0xffffff, [0, 0, -0.05], [Math.PI / 2, 0, 0]);
    this.glove = toonMesh(g.build(), { outline: 0.07 });
    this.fist.add(this.fistSpring, this.glove);
    this.root.add(this.fist);
    this.fist.position.set(0, 0.9, 0.2);
    this.fistT = 0;
  }
  // 朝世界坐标 (x,z) 出拳
  punch(x, z) {
    const dz = Math.max(0.5, Math.abs(z - this.root.position.z)); // 转到 root 局部坐标
    this.fist.rotation.y = Math.atan2(this.team ? -x : x, dz);
    this.fistLen = Math.hypot(x, dz); this.fistT = 0.75; this.fist.visible = true;
  }

  reset() {
    this.hp = CFG.gateHP; this.stage = 0; this.broken = false; this.q = 0; this.v = 0; this.shakeT = 0;
    this.door.visible = true; this.planks.forEach((p) => { p.visible = true; p.rotation.z = 0; });
    this.claws.forEach((c) => (c.visible = false)); this.bands.forEach((b) => (b.rotation.z = 0)); this.bands[0].position.y = 1;
    this.knocker.visible = true; this.knocker.rotation.z = 0; this.crystal.visible = true;
  }
  hit(v = 5) { this.v += v; this.shakeT = 0.25; }
  world(x, y, z) { return this.tilt.localToWorld(new THREE.Vector3(x, y, z)); }

  damage(d) {
    if (this.broken) return false;
    this.hp = Math.max(0, this.hp - d);
    const r = this.hp / CFG.gateHP, st = r > 0.7 ? 0 : r > 0.35 ? 1 : 2;
    if (st > this.stage) {
      this.stage = st;
      const c = this.world(0, 2, 0.6);
      this.vfx.splinter(16, c.x, c.y, c.z, 8, undefined, -this.s); this.vfx.shake(0.4); sfx('crash');
      this.claws.forEach((q, i) => (q.visible = i < st + 1));
      if (st === 1) { this.bands[1].rotation.z = 0.12; this.knocker.rotation.z = 0.6; }
      if (st === 2) { this.planks[2].visible = this.planks[3].visible = false; this.planks[1].rotation.z = 0.06; this.planks[4].rotation.z = -0.07; this.bands[0].rotation.z = -0.13; this.bands[0].position.y = 0.6; this.knocker.visible = false; this.claws[2].visible = false; }
    }
    if (this.hp <= 0) { this.shatter(); return true; }
    return false;
  }
  shatter() {
    this.broken = true; this.door.visible = false; this.crystal.visible = false;
    const c = this.world(0, 2, 0.5);
    this.vfx.splinter(70, c.x, c.y, c.z, 15, undefined, -this.s);
    this.vfx.burst(P.PUFF, 34, c.x, c.y, c.z, 12, { s0: 2.4, s1: 0.4, life: 1 });
    this.vfx.burst(P.STAR, 30, c.x, c.y, c.z, 16, { s0: 1.1, s1: 0.1, life: 1.1, color: 0xffd21f });
    this.vfx.ring(0, this.s * (CFG.hl - 1), 13, TEAM[this.team].color, 0.8);
    this.vfx.shake(1); sfx('crash');
  }

  update(dt, t) {
    this.v += (-this.q * 300 - this.v * 8) * dt; this.q += this.v * dt;
    this.shakeT = Math.max(0, this.shakeT - dt);
    const j = this.shakeT > 0 ? rand(-0.06, 0.06) : this.stage === 2 ? Math.sin(t * 34) * 0.02 : 0;
    this.door.position.set(j, 0, -this.q * 0.7);
    this.door.scale.set(1 - this.q * 0.05, 1 + this.q * 0.06, Math.max(0.4, 1 + this.q * 0.5));
    this.crystal.rotation.y = t * 1.4; this.crystal.position.y = H / 2 + Math.sin(t * 2) * 0.15;
    if (this.stage === 2 && !this.broken && Math.random() < dt * 9) { const c = this.world(rand(-1.2, 1.2), 3, 0.4); this.vfx.emit(P.PUFF, c.x, c.y, c.z, { vy: 2.4, s0: 0.6, s1: 1.9, life: 1.1, a: 0.5, color: 0x8a7a94 }); }
    if (this.fistT > 0) {
      this.fistT -= dt;
      const k = 0.75 - this.fistT, e = k < 0.12 ? k / 0.12 : k < 0.4 ? 1 + Math.sin(k * 60) * 0.05 : Math.max(0.01, 1 - (k - 0.4) / 0.35);
      const L = Math.max(0.1, this.fistLen * e);
      this.fistSpring.scale.z = L; this.glove.position.z = L - 0.8; this.glove.scale.setScalar(1 + (k < 0.3 ? 0.25 : 0));
      if (this.fistT <= 0) this.fist.visible = false;
    }
  }
}
