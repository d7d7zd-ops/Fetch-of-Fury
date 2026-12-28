// 三头地狱恶犬 Chomper：只认骨头。追猎 → 蓄力 → 飞扑 → 狂啃 / 撞门压扁
import * as THREE from 'three';
import { Parts, sphere, cyl, cone, torus, rbox, toon, toonMesh } from './kit.js';
import { CFG, SIGN, rand, clamp, damp, angDiff } from './config.js';
import { P } from './vfx.js';
import { sfx } from './audio.js';

const smooth = (k) => k * k * (3 - 2 * k);

function buildHead(kind, C) {
  const g = new THREE.Group(), u = new Parts(), j = new Parts();
  u.add(sphere(0.92, 22, 16), C.skin, [0, 0, 0], [0, 0, 0], [1.08, 0.92, 0.95]);
  u.add(sphere(0.62), C.muzzle, [0, -0.12, 0.72], [0, 0, 0], [1.25, 0.62, 0.95]);
  u.add(sphere(0.2, 10, 8), 0x1b0d24, [0, 0.16, 1.28], [0, 0, 0], [1.3, 0.8, 0.8]);
  for (const s of [-1, 1]) {
    u.add(cone(0.32, 0.75, 8), C.skin, [s * 0.68, 0.78, -0.25], [-0.2, 0, -s * 0.55]).add(cone(0.17, 0.5, 8), 0xff8aa8, [s * 0.67, 0.8, -0.12], [-0.2, 0, -s * 0.55]);
    u.add(cone(0.11, 0.42, 6), 0xffffff, [s * 0.52, -0.38, 0.98], [Math.PI, 0, 0]);
    u.add(cone(0.08, 0.26, 6), 0xffffff, [s * 0.22, -0.36, 1.16], [Math.PI, 0, 0]);
    const derp = kind === 'derp', r = derp ? (s > 0 ? 0.36 : 0.24) : kind === 'angry' ? 0.27 : 0.3;
    u.add(sphere(r, 14, 10), C.eye, [s * 0.38, 0.42, 0.68], [0, 0, 0], [1, 1.05, 0.7]);
    const pd = derp ? [s * 0.38 + s * 0.13, 0.42 + (s > 0 ? 0.16 : -0.08)] : [s * 0.36, 0.44];
    u.add(sphere(derp ? 0.09 : 0.11, 8, 6), C.pupil, [pd[0], pd[1], 0.68 + r * 0.68]);
    if (kind === 'angry') u.add(rbox(0.62, 0.17, 0.24, 0.07), 0x1b0d24, [s * 0.4, 0.72, 0.75], [0, 0, s * 0.5]);
    if (kind === 'happy') u.add(rbox(0.42, 0.11, 0.2, 0.05), 0x1b0d24, [s * 0.4, 0.82, 0.62], [0, 0, -s * 0.3]);
  }
  j.add(sphere(0.55), C.muzzle, [0, -0.1, 0.55], [0, 0, 0], [1.2, 0.42, 1]).add(sphere(0.42), 0xb3243f, [0, -0.02, 0.6], [0, 0, 0], [1.15, 0.35, 0.95]);
  for (const s of [-1, 1]) j.add(cone(0.1, 0.38, 6), 0xffffff, [s * 0.42, 0.16, 0.9]);
  const jaw = toonMesh(j.build(), { mat: C.mat, outline: 0.055 }); jaw.position.set(0, -0.28, 0.1);
  g.add(toonMesh(u.build(), { mat: C.mat, outline: 0.07 }), jaw);
  g.userData.jaw = jaw;
  if (kind === 'happy') {
    const t = toonMesh(new Parts().add(rbox(0.42, 0.12, 1.15, 0.06), 0xff6f91, [0, 0, 0.55]).add(sphere(0.22, 10, 8), 0xff6f91, [0, 0, 1.12], [0, 0, 0], [1, 0.4, 1]).build(), { mat: C.mat, outline: 0.04 });
    t.position.set(0.18, -0.3, 0.85); g.add(t); g.userData.tongue = t;
  }
  return g;
}

export class Dog {
  constructor(game, shadow = false) {
    this.game = game; this.vfx = game.vfx; this.shadow = shadow;
    const C = shadow
      ? { skin: 0x1d1030, belly: 0x2a1746, muzzle: 0x35205a, eye: 0x6ffcff, pupil: 0x0a2a3a, collar: 0x5ad8ff, spike: 0xd8f8ff, mat: toon({ emissive: 0x3a12a0, emissiveIntensity: 0.55, transparent: true, opacity: 0.9 }) }
      : { skin: 0x7b3bc6, belly: 0x9c5ce0, muzzle: 0xb183e6, eye: 0xfff27a, pupil: 0xb3101f, collar: 0xffc21a, spike: 0xfff2c0, mat: toon({ emissive: 0x3a1060, emissiveIntensity: 0.35 }) };
    const root = this.group = new THREE.Group(); this.inner = new THREE.Group(); root.add(this.inner);
    const b = new Parts();
    b.add(sphere(1.25, 24, 16), C.skin, [0, 1.35, 0.1], [0, 0, 0], [1.25, 0.92, 1]).add(sphere(0.95), C.skin, [0, 1.25, -1], [0, 0, 0], [1.1, 0.9, 1]);
    b.add(sphere(0.9), C.belly, [0, 1.8, 0.15], [0, 0, 0], [1, 0.62, 0.9]);
    b.add(torus(1.22, 0.26), C.collar, [0, 1.55, 0.72], [0.25, 0, 0], [1.12, 0.85, 1]);
    for (let i = 0; i < 9; i++) { const a = (i / 8) * Math.PI; b.add(cone(0.17, 0.62, 8), C.spike, [Math.cos(a) * 1.55, 1.6 + Math.sin(a) * 1.12, 0.55], [0, 0, a - Math.PI / 2]); }
    this.body = toonMesh(b.build(), { mat: C.mat, outline: 0.075 }); this.inner.add(this.body);
    const lg = new Parts().add(cyl(0.36, 0.42, 0.95), C.skin, [0, -0.35, 0]).add(sphere(0.48), C.muzzle, [0, -0.8, 0.14], [0, 0, 0], [1, 0.55, 1.2]);
    for (const k of [-1, 0, 1]) lg.add(cone(0.09, 0.26, 6), 0xffffff, [k * 0.24, -0.85, 0.7], [Math.PI / 2, 0, 0]);
    const lgg = lg.build();
    this.legs = [[-1, 0.75], [1, 0.75], [-0.85, -1.15], [0.85, -1.15]].map(([x, z], i) => { const m = toonMesh(lgg, { mat: C.mat, outline: 0.06 }); m.position.set(x, 1, z); m.userData.ph = (i === 0 || i === 3 ? 0 : Math.PI); this.inner.add(m); return m; });
    this.tail = toonMesh(new Parts().add(cone(0.24, 1.2, 10), C.skin, [0, 0.55, 0]).add(cone(0.3, 0.5, 6), C.collar, [0, 1.2, 0]).build(), { mat: C.mat }); this.tail.position.set(0, 1.7, -1.7); this.inner.add(this.tail);
    const neckG = new Parts().add(cyl(0.5, 0.62, 1, 12), C.skin, [0, 0, 0.5], [Math.PI / 2, 0, 0]).build();
    this.heads = [['happy', -1.28, 1.95, 1.05, -0.38], ['angry', 0, 2.5, 1.35, 0], ['derp', 1.28, 1.95, 1.05, 0.38]].map(([k, x, y, z, yaw], i) => {
      const h = buildHead(k, C), neck = toonMesh(neckG, { mat: C.mat, outline: 0.06 });
      neck.position.set(x * 0.6, 1.75, 0.3); this.inner.add(neck, h);
      return { h, neck, x, y, z, yaw, i, base: i === 1 ? 1.08 : 0.92 };
    });
    // 眩晕小黄鸟
    this.birds = new THREE.Group();
    const bg = new Parts().add(sphere(0.3), 0xffd21f).add(cone(0.12, 0.3, 6), 0xff7a1a, [0, 0, 0.36], [Math.PI / 2, 0, 0]).add(sphere(0.07, 6, 5), 0x1b0d24, [0.13, 0.1, 0.24]).add(sphere(0.07, 6, 5), 0x1b0d24, [-0.13, 0.1, 0.24]).add(sphere(0.2, 8, 6), 0xffb800, [0.3, 0.05, -0.05], [0, 0, 0.4], [1.2, 0.3, 0.8]).add(sphere(0.2, 8, 6), 0xffb800, [-0.3, 0.05, -0.05], [0, 0, -0.4], [1.2, 0.3, 0.8]).build();
    for (let i = 0; i < 3; i++) { const m = toonMesh(bg, { outline: 0.04, cast: false }); const a = i * 2.094; m.position.set(Math.cos(a) * 1.7, 0, Math.sin(a) * 1.7); m.rotation.y = -a; this.birds.add(m); }
    this.birds.visible = false; root.add(this.birds);
    // 打架烟云
    this.cloud = new THREE.Group();
    const cg = new THREE.SphereGeometry(1, 14, 10); cg.setAttribute('color', new THREE.BufferAttribute(new Float32Array(cg.attributes.position.count * 3).fill(1), 3));
    const cm = toon({ color: shadow ? 0xb9a8e8 : 0xf2e9dc });
    for (let i = 0; i < 11; i++) { const m = toonMesh(cg, { mat: cm, outline: 0.09, cast: false }); m.userData = { a: rand(6.28), r: rand(1.5, 2.6), y: rand(0.7, 3), s: rand(0.85, 1.4), w: rand(3, 7) }; this.cloud.add(m); }
    this.cloud.visible = false; game.scene.add(this.cloud);
    // 皇冠
    const cr = new Parts().add(cyl(0.95, 0.85, 0.6, 14), 0xffcc1a); for (let i = 0; i < 7; i++) { const a = i * 0.8976; cr.add(cone(0.27, 0.75, 6), 0xffcc1a, [Math.cos(a) * 0.82, 0.55, Math.sin(a) * 0.82]).add(sphere(0.14, 8, 6), i % 2 ? 0xff2e4c : 0x00c8ff, [Math.cos(a) * 0.82, 0.98, Math.sin(a) * 0.82]); }
    this.crown = toonMesh(cr.build(), { mat: toon({ emissive: 0xffa000, emissiveIntensity: 0.4 }), outline: 0.06 }); this.crown.visible = false;
    this.crown.position.set(0, -0.35, 1.55); this.crown.rotation.x = 0.5; this.heads[1].h.add(this.crown);
    game.scene.add(root);
    this.p = new THREE.Vector3(); this.v = new THREE.Vector3(); this.reset(0, 0);
  }
  dispose() { this.game.scene.remove(this.group, this.cloud); }
  reset(x, z) {
    this.p.set(x, 0, z); this.v.set(0, 0, 0); this.y = 0; this.rot = 0; this.set('idle'); this.t = rand(5); this.neck = 1; this.gape = 0.2; this.pitch = 0;
    this.scale = new THREE.Vector3(1, 1, 1); this.batCd = 1; this.skidCd = 0; this.crown.visible = false; this.group.visible = true; this.cloud.visible = false; this.birds.visible = false;
  }
  set(s) { this.state = s; this.st = 0; }

  update(dt) {
    const { game, p, v, vfx } = this, b = this.bone; this.t += dt; this.st += dt; this.batCd -= dt; this.skidCd -= dt;
    const heat = b ? b.tier : 0, gz = (side) => SIGN[side] * (CFG.hl - 1.5);
    let sx = 1, sy = 1, sz = 1, pitch = 0, gape = 0.25, neck = 1, hop = 0;
    this.birds.visible = this.cloud.visible = false;
    const face = (tx, tz, k) => { this.rot += clamp(angDiff(this.rot, Math.atan2(tx - p.x, tz - p.z)), -k * dt, k * dt); };

    if (this.state === 'idle') { v.multiplyScalar(Math.exp(-5 * dt)); if (game.playing) this.set('chase'); else { hop = Math.abs(Math.sin(this.t * 6)) * 0.15; gape = 0.4 + Math.sin(this.t * 9) * 0.3; } }
    if (this.state === 'chase' && b) {
      const dx = b.p.x - p.x, dz = b.p.z - p.z, d = Math.hypot(dx, dz), want = Math.atan2(dx, dz), sp = Math.hypot(v.x, v.z);
      if (b.zone >= 0 && !b.meteor && Math.hypot(p.x, p.z - gz(b.zone)) < CFG.dog.leapRange) { this.side = b.zone; this.set('wind'); sfx('growl', 0.3); this.savedBy = null; game.scare(b.zone, b); }
      else if (Math.abs(angDiff(this.rot, want)) > 1.9 && sp > 4.5 && this.skidCd <= 0) { this.set('skid'); this.skidCd = 1.6; }
      else {
        this.rot += clamp(angDiff(this.rot, want), -7 * dt, 7 * dt);
        const s = CFG.dog.speed + heat * CFG.dog.heatSpeed + (game.overtime > 0 ? 1 : 0);
        v.x = damp(v.x, Math.sin(this.rot) * s, 5, dt); v.z = damp(v.z, Math.cos(this.rot) * s, 5, dt);
        gape = d < 5 ? 0.9 : 0.45; hop = Math.abs(Math.sin(this.t * 13)) * 0.35; sy = 1 + Math.sin(this.t * 26) * 0.05; sz = 1 + (1 - sy);
        // 追上骨头却叼不住：一甩头把骨头拱飞
        if (d < 2.3 && b.p.y < 2.2 && this.batCd <= 0 && b.zone < 0 && !b.meteor) {
          const a = rand(6.283); b.launch(Math.sin(a) * 12, 7, Math.cos(a) * 6); b.cd = 0.3; this.batCd = 1.8; sfx('chomp');
          vfx.burst(P.STAR, 6, b.p.x, 1.4, b.p.z, 7, { s0: 0.7, color: 0xd9a8ff });
        }
        if (Math.random() < dt * 10) vfx.emit(P.PUFF, p.x - Math.sin(this.rot) * 1.6, 0.2, p.z - Math.cos(this.rot) * 1.6, { vy: 1, s0: 0.8, s1: 0.2, life: 0.4, a: 0.7 });
      }
    } else if (this.state === 'skid') { // 急刹：身体还在滑，脖子先拽过去
      const k = this.st / 0.42; v.multiplyScalar(Math.exp(-3.5 * dt)); neck = 1 + Math.sin(k * Math.PI) * 1; pitch = 0.18; gape = 1;
      if (b) face(b.p.x, b.p.z, k > 0.45 ? 14 : 1);
      for (let i = 0; i < 2; i++) vfx.emit(P.SPARK, p.x + rand(-1, 1), 0.2, p.z + rand(-1, 1), { vx: v.x * 0.6 + rand(-2, 2), vz: v.z * 0.6 + rand(-2, 2), vy: rand(1, 5), g: 12, s0: 0.7, life: 0.4, add: 1, color: 0xffa83a });
      if (k >= 1) { this.set('chase'); v.set(Math.sin(this.rot) * 5, 0, Math.cos(this.rot) * 5); }
    } else if (this.state === 'wind') {
      const k = this.st / CFG.dog.wind; v.multiplyScalar(Math.exp(-9 * dt)); face(0, gz(this.side) + SIGN[this.side] * 3, 14);
      sy = 1 - Math.sin(Math.min(1, k) * 1.57) * 0.35; sx = sz = 1.18; gape = 1;
      if (k >= 1) { this.set('leap'); this.from = p.clone(); const o = game.dogs.length > 1 ? (this.shadow ? 1.5 : -1.5) : 0; this.to = new THREE.Vector3(o, 0, gz(this.side)); this.rot = Math.atan2(this.to.x - p.x, SIGN[this.side] * 99); vfx.ring(p.x, p.z, 3, 0xd9a8ff); }
    } else if (this.state === 'leap') {
      const k = Math.min(1, this.st / CFG.dog.leap); p.lerpVectors(this.from, this.to, k); v.set(0, 0, SIGN[this.side] * 10);
      this.y = 4 * 3 * k * (1 - k); sz = 1.35; sy = 0.86; sx = 0.92; pitch = (k - 0.5) * 0.9; gape = 1.15;
      if (k >= 1) {
        this.y = 0;
        if (b && b.zone === this.side) { this.set('maul'); vfx.shake(0.45); vfx.ring(p.x, p.z, 5, 0xffffff); game.blast(p.x, p.z, 4.8, 9); b.cd = Math.max(b.cd, 1); }
        else this.bonk();
      }
    } else if (this.state === 'maul') {
      const gate = game.gates[this.side]; v.set(0, 0, 0); this.rot = (this.side ? 0 : Math.PI) + Math.sin(this.t * 31) * 0.5;
      this.y = Math.abs(Math.sin(this.t * 17)) * 0.9; pitch = Math.sin(this.t * 23) * 0.3; gape = Math.sin(this.t * 38) > 0 ? 1.1 : 0; neck = 1.15; p.x = this.to.x + Math.sin(this.t * 12) * 0.5;
      this.cloud.visible = true; this.cloud.position.set(this.to.x, 0, this.to.z);
      this.cloud.children.forEach((m) => { const u = m.userData, a = u.a + this.t * u.w; m.position.set(Math.cos(a) * u.r * 1.25, u.y + Math.sin(a * 1.7) * 0.5, Math.sin(a) * u.r * 0.7); m.scale.setScalar(u.s * (0.85 + 0.25 * Math.sin(a * 3)) * Math.min(1, this.st * 6)); });
      if (Math.random() < dt * 15) {
        const w = gate.world(this.to.x + rand(-2.2, 2.2), rand(0.8, 4), 1); gate.hit(4 + heat); sfx('chomp', 0.09);
        vfx.emit(P.BITE, w.x, w.y, w.z, { s0: 1.2, s1: 2, life: 0.32, rot: rand(-0.6, 0.6) }); vfx.splinter(2, w.x, w.y, w.z, 8, undefined, -SIGN[this.side]);
        if (Math.random() < 0.4) vfx.emit(P.STAR, w.x, w.y, w.z, { vx: rand(-6, 6), vy: 6, vz: -SIGN[this.side] * 5, g: 12, s0: 0.9, life: 0.7, color: 0xffd21f, spin: 8 });
        vfx.shake(0.06 + heat * 0.03);
      }
      game.bite(this.side, dt, heat);
      if (this.state === 'maul' && (!b || b.zone !== this.side)) { if (this.st > CFG.coolAfterBite && b) b.cool(); this.set('chase'); this.y = 0; this.batCd = 0.8; v.set(0, 0, -SIGN[this.side] * 4); }
    } else if (this.state === 'bonk') { // 三张脸拍成大饼 → 缓缓滑落 → 小鸟转圈
      const k = this.st, S = SIGN[this.side]; v.set(0, 0, 0); this.rot = S > 0 ? 0 : Math.PI; p.z = S * (CFG.hl - 0.5) - S * smooth(clamp((k - 0.9) / 0.5, 0, 1)) * 1.2;
      const flat = 1 - smooth(clamp((k - 0.75) / 0.5, 0, 1)); sz = 1 - 0.78 * flat; sx = 1 + 0.42 * flat; sy = 1 + 0.3 * flat; this.y = 1.7 * (1 - smooth(clamp((k - 0.15) / 0.75, 0, 1)));
      pitch = -0.35 * flat; gape = 0.9; this.birds.visible = k > 0.4; this.birds.position.y = 4.4; this.birds.rotation.y = this.t * 5;
      if (k >= CFG.dog.stun) this.set(game.playing ? 'chase' : 'idle');
    } else if (this.state === 'win1') { // 冲进门洞
      const S = SIGN[this.side], tz = S * (CFG.hl + 1.6), k = Math.min(1, this.st / 0.8); p.lerpVectors(this.from, V.set(0, 0, tz), smooth(k)); this.y = Math.sin(k * Math.PI) * 2.5; this.rot = S > 0 ? 0 : Math.PI; sz = 1.25;
      const q = 1 - smooth(clamp((k - 0.65) / 0.35, 0, 1)); sx *= q; sy *= q; sz *= Math.max(q, 0.001); if (k >= 1) { this.set('win2'); this.group.visible = false; }
    } else if (this.state === 'win2') { // 叼着皇冠跳回来
      const S = SIGN[this.side], k = clamp((this.st - 0.45) / 0.7, 0, 1); this.group.visible = k > 0; this.crown.visible = true;
      p.lerpVectors(V.set(0, 0, S * (CFG.hl + 1)), V2.set(0, 0, S * (CFG.hl - 5.5)), k); this.y = Math.sin(k * Math.PI) * 3.5; this.rot = 0; const q = Math.max(0.001, smooth(Math.min(1, k * 2))) * (1 + k * 0.35); sx = sy = sz = q;
      if (k >= 1) { hop = Math.abs(Math.sin(this.t * 7)) * 0.5; if (!this.landed) { this.landed = true; vfx.ring(p.x, p.z, 6, 0xffd21f); vfx.shake(0.4); } if (Math.random() < dt * 20) vfx.emit(P.STAR, p.x + rand(-3, 3), 6, p.z + rand(-2, 2), { vy: -1, g: 3, s0: 0.8, life: 1, color: 0xffd21f, spin: 4 }); this.rot = Math.sin(this.t * 7) * 0.35; }
      gape = 0.75;
    } else if (this.state === 'gone') { this.group.visible = false; }

    if (this.state === 'chase' || this.state === 'skid') {
      p.x += v.x * dt; p.z += v.z * dt;
      p.x = clamp(p.x, -CFG.hw + 1.4, CFG.hw - 1.4); p.z = clamp(p.z, -CFG.hl + 1.6, CFG.hl - 1.6);
      this.y = hop; this.plow();
    } else if (this.state === 'idle') this.y = hop;

    // 姿态平滑
    const k = Math.min(1, dt * 22); this.scale.x += (sx - this.scale.x) * k; this.scale.y += (sy - this.scale.y) * k; this.scale.z += (sz - this.scale.z) * k;
    this.pitch = damp(this.pitch, pitch, 18, dt); this.gape = damp(this.gape, gape, 24, dt); this.neck = damp(this.neck, neck, 20, dt);
    this.group.position.set(p.x, this.y + (this.state === 'win2' ? hop : 0), p.z); this.group.rotation.y = this.rot;
    this.inner.scale.copy(this.scale); this.inner.rotation.x = this.pitch;
    const run = this.state === 'chase' ? 1 : this.state === 'leap' ? 0.6 : 0;
    this.legs.forEach((l) => (l.rotation.x = this.state === 'leap' ? (l.position.z > 0 ? -1.2 : 1.2) : Math.sin(this.t * 17 + l.userData.ph) * 0.9 * run));
    this.tail.rotation.set(-0.7, 0, Math.sin(this.t * 16) * 0.6);
    const look = b && (this.state === 'chase' || this.state === 'skid') ? clamp(angDiff(this.rot, Math.atan2(b.p.x - p.x, b.p.z - p.z)), -0.9, 0.9) : 0;
    for (const o of this.heads) {
      const w = Math.sin(this.t * (9 + o.i * 2.3) + o.i * 2), st = (this.neck - 1) * 1.9;
      o.h.position.set(o.x + Math.sin(look) * st, o.y + w * 0.1, o.z + Math.cos(look) * st);
      // 俯视机位下头要微微上仰才看得到表情
      o.h.rotation.set(-0.42 + w * 0.07 + (o.i === 1 ? 0 : Math.sin(this.t * 11 + o.i) * 0.06), o.yaw + look * (o.i === 1 ? 1 : 0.6), (o.i - 1) * -0.12 + w * 0.08 + (o.i === 2 ? 0.2 : 0));
      if (run && o.i === 2) o.h.position.x -= Math.max(0, Math.sin(this.t * 7)) * 0.3; // 铁憨憨磕碰旁边的头
      o.h.scale.setScalar(o.base); o.h.userData.jaw.rotation.x = this.gape * (0.55 + 0.12 * w);
      const dx = o.h.position.x - o.neck.position.x, dy = o.h.position.y - o.neck.position.y, dz = o.h.position.z - o.neck.position.z;
      o.neck.quaternion.setFromUnitVectors(Z, V.set(dx, dy, dz).normalize()); o.neck.scale.z = Math.hypot(dx, dy, dz);
      const tg = o.h.userData.tongue; if (tg) tg.rotation.set(0.35 + Math.sin(this.t * 14) * 0.45, Math.sin(this.t * 11) * 0.6, 0);
    }
    if (run && Math.random() < dt * 14) { const a = this.rot - 0.7; vfx.emit(P.DROP, p.x + Math.sin(a) * 2, 2, p.z + Math.cos(a) * 2, { vx: -v.x * 0.3 + rand(-2, 2), vy: rand(1, 4), vz: -v.z * 0.3 + rand(-2, 2), g: 14, s0: 0.45, s1: 0.2, life: 0.6, color: 0xc9f2ff, a: 0.9 }); }
    if (this.shadow && this.group.visible && Math.random() < dt * 18) vfx.emit(P.PUFF, p.x + rand(-1, 1), this.y + rand(0.5, 2), p.z + rand(-1, 1), { vy: 1.5, s0: 1, s1: 0.2, life: 0.6, a: 0.45, color: 0x5a35b0 });
  }

  // 像保龄球一样撞飞沿途小人
  plow() {
    const sp = Math.hypot(this.v.x, this.v.z); if (sp < 3) return;
    for (const k of this.game.kickers) {
      if (k.state === 'tumble' || k.y > 1.5) continue;
      const dx = k.p.x - this.p.x, dz = k.p.z - this.p.z, d = Math.hypot(dx, dz);
      if (d < 1.75) k.bowl((dx / (d || 1)) * 7 + this.v.x * 0.7, rand(8, 12), (dz / (d || 1)) * 7 + this.v.z * 0.7);
    }
  }
  bonk() {
    const { vfx, game } = this, S = SIGN[this.side]; this.set('bonk'); this.scale.set(1.42, 1.3, 0.2); this.y = 1.7;
    game.gates[this.side].hit(9); sfx('bonk'); vfx.shake(0.65); vfx.stop(0.12);
    vfx.pop('BONK!', this.p.x, 5, S * (CFG.hl - 3), { size: 7.5, fill: '#fff04a', burst: '#7a2bff', d: 1.3, wobble: 0.22 });
    vfx.burst(P.STAR, 18, this.p.x, 2.5, S * (CFG.hl - 0.8), 11, { s0: 0.95, life: 0.9, color: 0xffd21f }); vfx.ring(this.p.x, S * (CFG.hl - 1), 5, 0xffe27a);
    if (this.savedBy) { const u = this.savedBy; u.player.saves++; u.player.score += 3; vfx.ring(u.p.x, u.p.z, 3, 0xffd21f, 0.7); vfx.burst(P.STAR, 8, u.p.x, 2.5, u.p.z, 5, { s0: 0.8, color: 0xffd21f }); }
    game.stats.bonks++;
  }
  victory(side) { this.side = side; this.from = this.p.clone(); this.landed = false; this.set('win1'); }
}
const V = new THREE.Vector3(), V2 = new THREE.Vector3(), Z = new THREE.Vector3(0, 0, 1);
