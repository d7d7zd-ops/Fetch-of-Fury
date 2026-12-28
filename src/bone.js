// 黄金肉骨头：弹道、边墙折射、过热变色、轮廓光与拖尾
import * as THREE from 'three';
import { Parts, sphere, cyl, toon, toonMesh, canvasTex } from './kit.js';
import { CFG, HEAT, clamp, rand } from './config.js';
import { P } from './vfx.js';
import { sfx } from './audio.js';

const R = 0.62;
let geo;
function boneGeo() {
  if (geo) return geo;
  const p = new Parts();
  p.add(cyl(0.32, 0.32, 1.9, 14), 0xffffff, [0, 0, 0], [0, 0, Math.PI / 2]);
  for (const x of [-1, 1]) for (const z of [-1, 1]) p.add(sphere(0.47, 16, 12), 0xffffff, [x * 1.05, 0, z * 0.34]);
  return (geo = p.build());
}
const rimMat = () => new THREE.ShaderMaterial({
  uniforms: { c: { value: new THREE.Color(1, 1, 1) } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  vertexShader: 'varying vec3 n,v; void main(){ vec4 m=modelViewMatrix*vec4(position+normal*.07,1.); n=normalMatrix*normal; v=-m.xyz; gl_Position=projectionMatrix*m; }',
  fragmentShader: 'varying vec3 n,v; uniform vec3 c; void main(){ float f=pow(1.-abs(dot(normalize(n),normalize(v))),1.8); gl_FragColor=vec4(c,f*1.1); }',
});
const TRAIL = 22;

export class Bone {
  constructor(game, silver = false) {
    this.game = game; this.vfx = game.vfx; this.silver = silver;
    this.p = new THREE.Vector3(); this.v = new THREE.Vector3();
    this.mat = toon({ vertexColors: false, color: 0xffd700, emissive: 0xffa000, emissiveIntensity: 0.35 });
    this.mesh = toonMesh(boneGeo(), { mat: this.mat, outline: 0.07 });
    this.rim = new THREE.Mesh(boneGeo(), rimMat()); this.mesh.add(this.rim);
    this.group = new THREE.Group(); this.group.add(this.mesh);
    // 落点圈
    this.mark = new THREE.Mesh(new THREE.RingGeometry(0.85, 1.05, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    // 流光尾迹
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(TRAIL * 6), 3));
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(TRAIL * 6), 3));
    const idx = []; for (let i = 0; i < TRAIL - 1; i++) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    g.setIndex(idx);
    this.trail = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
    this.trail.frustumCulled = false; this.hist = [];
    // 永远画在最上层的指示箭头：人堆里也能一眼找到骨头
    arrowTex ||= canvasTex(128, 128, (g) => { g.lineJoin = 'round'; g.beginPath(); g.moveTo(16, 24); g.lineTo(64, 48); g.lineTo(112, 24); g.lineTo(64, 110); g.closePath(); g.lineWidth = 16; g.strokeStyle = '#1b0d24'; g.stroke(); g.fillStyle = '#fff'; g.fill(); });
    this.arrow = new THREE.Sprite(new THREE.SpriteMaterial({ map: arrowTex, depthTest: false, depthWrite: false })); this.arrow.renderOrder = 15; this.arrow.scale.setScalar(1.5);
    this.halo = new THREE.Mesh(new THREE.CircleGeometry(1, 28).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: haloTex ||= canvasTex(128, 128, (g) => { const q = g.createRadialGradient(64, 64, 0, 64, 64, 64); q.addColorStop(0, '#fff'); q.addColorStop(1, '#000'); g.fillStyle = q; g.fillRect(0, 0, 128, 128); }), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); this.halo.scale.setScalar(3.2);
    this.at = 0;
    game.scene.add(this.group, this.mark, this.trail, this.arrow, this.halo);
    this.spawn(0, 0, 14);
  }
  dispose() { this.game.scene.remove(this.group, this.mark, this.trail, this.arrow, this.halo); }

  spawn(x, z, y = 12) {
    this.p.set(x, y, z); this.v.set(rand(-2, 2), 0, rand(-1.5, 1.5));
    this.kicks = 0; this.cd = 0.3; this.lastTeam = -1; this.lastKicker = null; this.meteor = null;
    this.anchor = this.p.clone(); this.stall = 0; this.zoneT = 0; this.zone = -1; this.squash = 0; this.hist.length = 0;
  }
  get tier() { return Math.min(3, (this.kicks / CFG.bone.kicksPerHeat) | 0); }
  get maxSpeed() { return CFG.bone.maxSpeed + this.tier * CFG.bone.heatSpeed; }

  launch(vx, vy, vz) { this.v.set(vx, vy, vz); this.squash = 1; }
  // TNT 流星弹道：无视碰撞直落目标点
  meteorTo(x, z, T = 0.85) {
    this.launch((x - this.p.x) / T, (CFG.gravity * T) / 2, (z - this.p.z) / T);
    this.meteor = T;
  }
  addKick() {
    const o = this.tier; this.kicks++;
    if (this.tier > o) {
      const c = HEAT[this.tier].glow;
      this.vfx.ring(this.p.x, this.p.z, 5, c); this.vfx.burst(P.FLAME, 14, this.p.x, this.p.y, this.p.z, 8, { s0: 1.2, color: c, add: 0.7 });
    }
  }
  cool() { this.kicks = 0; }

  update(dt) {
    const { p, v, vfx } = this, h = HEAT[this.tier];
    this.cd -= dt;
    v.y -= CFG.gravity * dt;
    const grounded = p.y <= R + 0.05;
    if (!this.meteor) {
      const f = Math.exp(-(grounded ? (this.zone >= 0 ? CFG.bone.zoneFriction : CFG.bone.friction) : 0.12) * dt); v.x *= f; v.z *= f;
      const sp = Math.hypot(v.x, v.z), mx = this.maxSpeed; if (sp > mx) { v.x *= mx / sp; v.z *= mx / sp; }
    }
    p.addScaledVector(v, dt);
    if (p.y < R) {
      p.y = R;
      if (v.y < -5) { vfx.burst(P.PUFF, 5, p.x, 0.2, p.z, 3, { s0: 0.6, s1: 0.1, life: 0.35, up: 0.2 }); this.squash = 0.6; }
      v.y = v.y < -3 ? -v.y * 0.42 : 0;
    }
    if (this.meteor) {
      this.meteor -= dt;
      vfx.emit(P.FLAME, p.x, p.y, p.z, { s0: 2, s1: 0.3, life: 0.5, add: 0.7, color: 0xff4a1a, rot: rand(6) });
      if (this.meteor <= 0) { this.meteor = null; v.multiplyScalar(0.12); vfx.shake(0.5); vfx.ring(p.x, p.z, 5, 0xff7a3a); sfx('boom'); }
    } else {
      const W = CFG.hw - 0.75, L = CFG.hl - 0.7;
      if (Math.abs(p.x) > W) {
        const s = Math.sign(p.x), hit = Math.abs(v.x); p.x = s * W;
        v.x = -s * Math.max(4, hit * CFG.bone.wallBoost); v.z *= 1.06;
        this.game.arena.hitWall(s, p.z, hit + 4);
        if (hit > 5) {
          sfx('boing', 0.1); this.squash = 1;
          vfx.burst(P.SPARK, 7, p.x + s * 0.5, p.y, p.z, 8, { s0: 0.9, add: 1, color: 0x6af4ff, life: 0.4 });
          if (hit > 9) vfx.pop('BOING!', p.x - s * 1.5, 3, p.z, { size: 4, fill: '#7dfff2', burst: '#7a2bff', d: 0.7 });
        }
      }
      if (Math.abs(p.z) > L) {
        const s = Math.sign(p.z), hit = Math.abs(v.z); p.z = s * L; v.z = -s * hit * 0.25;
        if (hit > 5 && Math.abs(p.x) < 3.4) this.game.gates[s < 0 ? 0 : 1].hit(3);
      }
    }
    // 卡死检测
    if (p.distanceTo(this.anchor) > 2.2) { this.anchor.copy(p); this.stall = 0; } else this.stall += dt;

    // 表现
    const sp = Math.hypot(v.x, v.z);
    this.group.position.copy(p);
    this.group.rotation.y += (sp * 0.55 + 0.6) * dt;
    this.mesh.rotation.x = p.y > R + 0.3 ? this.mesh.rotation.x + 9 * dt : this.mesh.rotation.x * Math.exp(-10 * dt);
    this.squash = Math.max(0, this.squash - dt * 5);
    const q = Math.sin(this.squash * Math.PI) * 0.35; this.mesh.scale.set(1.28 + q, 1.28 - q, 1.28 + q);
    this.at += dt; this.arrow.position.set(p.x, p.y + 3.1 + Math.abs(Math.sin(this.at * 5)) * 0.5, p.z);
    this.halo.position.set(p.x, 0.08, p.z); this.halo.material.color.set(this.silver ? 0x9ae8ff : h.glow).multiplyScalar(0.75);
    const c = this.silver ? (this.tier ? h.color : 0xe8f4ff) : h.color;
    this.mat.color.set(c); this.mat.emissive.set(c).multiplyScalar(this.silver ? 0.7 : 0.55);
    this.rim.material.uniforms.c.value.set(0xffffff).lerp(tmp.set(h.glow), this.tier ? 0.3 : 0);
    this.mark.position.set(p.x, 0.09, p.z); this.mark.scale.setScalar(1 + p.y * 0.14);
    this.arrow.material.color.set(this.silver ? 0xbdf0ff : h.color); this.mark.material.color.set(this.silver ? 0x9ae8ff : h.glow); this.mark.material.opacity = 0.75;
    if (sp > 6 && Math.random() < dt * 30) vfx.emit(P.SPARK, p.x + rand(-0.4, 0.4), p.y, p.z + rand(-0.4, 0.4), { s0: 0.7, life: 0.5, add: 1, color: h.trail, rot: rand(3) });
    if (this.tier >= 1 && Math.random() < dt * (6 + this.tier * 8)) vfx.emit(this.tier === 1 ? P.PUFF : P.FLAME, p.x + rand(-0.8, 0.8), p.y + 0.4, p.z, { vy: 2.5, s0: 0.8, s1: 0.2, life: 0.5, a: 0.75, add: this.tier === 1 ? 0 : 0.7, color: this.tier === 1 ? 0xffc9a0 : h.glow });
    if ((this.tier === 3 || this.silver) && Math.random() < dt * 14) vfx.emit(P.SPARK, p.x + rand(-1.2, 1.2), p.y + rand(1), p.z + rand(-1, 1), { s0: 1.6, life: 0.14, add: 1, color: 0xd8f6ff, rot: rand(3) });

    this.hist.unshift([p.x, p.y, p.z]); if (this.hist.length > TRAIL) this.hist.pop();
    const pa = this.trail.geometry.attributes.position, ca = this.trail.geometry.attributes.color;
    tmp.set(this.silver ? 0xaeeaff : h.trail);
    for (let i = 0; i < TRAIL; i++) {
      const a = this.hist[Math.min(i, this.hist.length - 1)], b = this.hist[Math.min(i + 1, this.hist.length - 1)], w = 0.6 * (1 - i / TRAIL);
      let dx = a[0] - b[0], dz = a[2] - b[2]; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
      pa.setXYZ(i * 2, a[0] - dz * w, a[1], a[2] + dx * w); pa.setXYZ(i * 2 + 1, a[0] + dz * w, a[1], a[2] - dx * w);
      const k = (1 - i / TRAIL) ** 2 * clamp(sp / 14, 0, 0.8); ca.setXYZ(i * 2, tmp.r * k, tmp.g * k, tmp.b * k); ca.setXYZ(i * 2 + 1, tmp.r * k, tmp.g * k, tmp.b * k);
    }
    pa.needsUpdate = ca.needsUpdate = true;
  }
}
let arrowTex, haloTex;
const tmp = new THREE.Color();
