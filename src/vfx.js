// 粒子（单次 draw call）、木屑碎块、地面冲击环、漫画拟声词、震屏与定格帧
import * as THREE from 'three';
import { canvasTex, rbox, toon } from './kit.js';
import { rand } from './config.js';

export const P = { GLOW: 0, STAR: 1, PUFF: 2, BITE: 3, SPARK: 4, DROP: 5, FLAME: 6, NOTE: 7 };
const MAX = 1100, CHUNKS = 160;

function drawAtlas(g) {
  const cell = (i, f) => { g.save(); g.translate((i % 4) * 128 + 64, ((i / 4) | 0) * 128 + 64); f(); g.restore(); };
  const star = (n, R, r) => {
    g.beginPath();
    for (let i = 0; i < n * 2; i++) { const a = (i * Math.PI) / n - Math.PI / 2, q = i % 2 ? r : R; g.lineTo(Math.cos(a) * q, Math.sin(a) * q); }
    g.closePath();
  };
  cell(0, () => { const q = g.createRadialGradient(0, 0, 0, 0, 0, 60); q.addColorStop(0, '#fff'); q.addColorStop(0.35, 'rgba(255,255,255,.5)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(-64, -64, 128, 128); });
  g.lineJoin = 'round'; g.strokeStyle = '#2a1733'; g.lineWidth = 7;
  cell(1, () => { star(5, 52, 24); g.fillStyle = '#fff'; g.fill(); g.stroke(); });
  cell(2, () => {
    const b = [[0, 0, 34], [-24, -12, 24], [22, -16, 25], [24, 14, 24], [-20, 18, 25], [2, -26, 24], [2, 26, 24]];
    b.forEach(([x, y, r]) => { g.beginPath(); g.arc(x, y, r + 5, 0, 7); g.fillStyle = '#5a4a66'; g.fill(); });
    b.forEach(([x, y, r]) => { g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = '#d9cfe2'; g.fill(); });
    b.forEach(([x, y, r]) => { g.beginPath(); g.arc(x - 3, y - 5, r - 6, 0, 7); g.fillStyle = '#fff'; g.fill(); });
  });
  cell(3, () => { // 两排牙印
    g.fillStyle = '#fff'; g.lineWidth = 5;
    for (const s of [-1, 1]) for (let i = -2; i <= 2; i++) {
      g.beginPath(); const x = i * 20, y = s * (34 - Math.abs(i) * 7);
      g.moveTo(x - 10, y); g.lineTo(x + 10, y); g.lineTo(x, y - s * 24); g.closePath(); g.stroke(); g.fill();
    }
  });
  cell(4, () => { star(4, 60, 9); g.fillStyle = '#fff'; g.fill(); });
  cell(5, () => { g.beginPath(); g.moveTo(0, -46); g.quadraticCurveTo(36, 8, 24, 28); g.arc(0, 24, 26, 0.2, Math.PI - 0.2); g.quadraticCurveTo(-36, 8, 0, -46); g.fillStyle = 'rgba(255,255,255,.85)'; g.fill(); });
  cell(6, () => { g.beginPath(); g.moveTo(0, -56); g.bezierCurveTo(14, -24, 42, -10, 36, 22); g.bezierCurveTo(30, 54, -30, 54, -36, 22); g.bezierCurveTo(-40, -4, -14, -14, 0, -56); g.fillStyle = '#fff'; g.fill(); });
  cell(7, () => { g.beginPath(); g.arc(0, 0, 46, 0, 7); g.strokeStyle = '#fff'; g.lineWidth = 12; g.stroke(); });
}

const vert = `
attribute vec3 iPos; attribute vec4 iCol; attribute vec4 iMisc;
varying vec2 vUv; varying vec4 vCol; varying float vAdd;
void main(){
  float c=cos(iMisc.y), s=sin(iMisc.y);
  vec4 mv = viewMatrix*vec4(iPos,1.);
  mv.xy += mat2(c,s,-s,c)*position.xy*iMisc.x;
  gl_Position = projectionMatrix*mv;
  float t=iMisc.z;
  vUv = (vec2(mod(t,4.), 1.-floor(t/4.)) + position.xy*.48+.5)*vec2(.25,.5);
  vCol=iCol; vAdd=iMisc.w;
}`;
const frag = `
uniform sampler2D map; varying vec2 vUv; varying vec4 vCol; varying float vAdd;
void main(){
  vec4 t=texture2D(map,vUv); float a=t.a*vCol.a; if(a<.01) discard;
  gl_FragColor=vec4(t.rgb*vCol.rgb,1.);
  #include <colorspace_fragment>
  gl_FragColor=vec4(gl_FragColor.rgb*a, a*(1.-vAdd));
}`;

const V = new THREE.Vector3(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), E = new THREE.Euler(), C = new THREE.Color();

export class VFX {
  constructor(scene) {
    this.scene = scene;
    this.trauma = 0; this.hitstop = 0; this.t = 0;
    // 粒子
    const quad = new THREE.PlaneGeometry(1, 1), g = this.geo = new THREE.InstancedBufferGeometry();
    g.index = quad.index; g.setAttribute('position', quad.attributes.position);
    const at = (n, k) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(MAX * k), k); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); return a; };
    this.aPos = at('iPos', 3); this.aCol = at('iCol', 4); this.aMisc = at('iMisc', 4);
    const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      vertexShader: vert, fragmentShader: frag, uniforms: { map: { value: canvasTex(512, 256, drawAtlas) } },
      transparent: true, depthWrite: false, blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    }));
    mesh.frustumCulled = false; mesh.renderOrder = 5;
    scene.add(mesh);
    this.parts = [];
    // 碎块
    this.chunkMesh = new THREE.InstancedMesh(rbox(1, 0.35, 0.3, 0.05), toon({ vertexColors: false }), CHUNKS);
    this.chunkMesh.frustumCulled = false; this.chunkMesh.castShadow = true;
    this.chunkMesh.setColorAt(0, C.set(0xffffff));
    scene.add(this.chunkMesh);
    this.chunks = [];
    // 地面环
    this.rings = Array.from({ length: 10 }, () => {
      const m = new THREE.Mesh(new THREE.RingGeometry(0.8, 1, 40).rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
      m.visible = false; m.position.y = 0.12; scene.add(m);
      return { m, t: 1, d: 1, r: 1 };
    });
    // 拟声词
    this.words = new Map();
    this.pops = Array.from({ length: 10 }, () => {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthTest: false, depthWrite: false }));
      s.visible = false; s.renderOrder = 20; scene.add(s);
      return { s, t: 9, d: 1 };
    });
  }

  emit(type, x, y, z, o = {}) {
    if (this.parts.length >= MAX) this.parts.shift();
    this.parts.push({ type, x, y, z, vx: 0, vy: 0, vz: 0, g: 0, drag: 0, s0: 0.6, s1: 0, life: 0.6, t: 0, rot: 0, spin: 0, a: 1, add: 0, ...o, c: new THREE.Color(o.color ?? 0xffffff) });
  }
  burst(type, n, x, y, z, sp, o = {}) {
    for (let i = 0; i < n; i++) {
      const a = rand(6.283), v = sp * rand(0.45, 1);
      this.emit(type, x, y, z, { vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: rand(0.2, 1) * sp * (o.up ?? 0.7), drag: 2.5, rot: rand(6.28), spin: rand(-5, 5), ...o, life: (o.life ?? 0.6) * rand(0.7, 1.2) });
    }
  }
  ring(x, z, r, color = 0xffffff, d = 0.45) {
    const q = this.rings.reduce((a, b) => (b.t / b.d > a.t / a.d ? b : a));
    q.t = 0; q.d = d; q.r = r; q.m.position.set(x, 0.12, z); q.m.material.color.set(color); q.m.visible = true;
  }
  splinter(n, x, y, z, sp, colors = [0x8a4b22, 0x6b3517, 0xffc04a], dirZ = 0) {
    for (let i = 0; i < n; i++) {
      if (this.chunks.length >= CHUNKS) this.chunks.shift();
      const a = rand(6.28);
      this.chunks.push({ x: x + rand(-1, 1), y: y + rand(1), z, vx: Math.cos(a) * sp * rand(0.3, 1), vy: sp * rand(0.5, 1.3), vz: Math.sin(a) * sp * 0.6 + dirZ * sp * rand(0.3, 1), rx: rand(6), ry: rand(6), sp: rand(-12, 12), s: rand(0.35, 1), t: 0, life: rand(1, 1.8), c: new THREE.Color(colors[(Math.random() * colors.length) | 0]) });
    }
  }
  shake(v) { this.trauma = Math.min(1, this.trauma + v); }
  stop(s) { this.hitstop = Math.max(this.hitstop, s); }

  wordTex(text, fill, burst) {
    const key = text + fill + burst;
    if (!this.words.has(key)) this.words.set(key, canvasTex(512, 320, (g, w, h) => {
      g.translate(w / 2, h / 2);
      const n = 15;
      const shape = (k) => { g.beginPath(); for (let i = 0; i < n * 2; i++) { const a = (i * Math.PI) / n, r = (i % 2 ? 0.7 : 0.98 - (i % 3) * 0.04) * k; g.lineTo(Math.cos(a) * r * w * 0.49, Math.sin(a) * r * h * 0.49); } g.closePath(); };
      if (burst) { shape(1); g.fillStyle = '#1b0d24'; g.fill(); shape(0.9); g.fillStyle = burst; g.fill(); shape(0.72); g.fillStyle = 'rgba(255,255,255,.28)'; g.fill(); }
      g.rotate(-0.1); g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
      let size = 150; do { size -= 6; g.font = `${size}px "Luckiest Guy", Impact, sans-serif`; } while (g.measureText(text).width > w * 0.72);
      g.lineWidth = 26; g.strokeStyle = '#1b0d24'; g.strokeText(text, 5, 14); g.strokeText(text, 0, 6);
      g.lineWidth = 9; g.strokeStyle = '#fff'; g.strokeText(text, 0, 6);
      g.fillStyle = fill; g.fillText(text, 0, 6);
    }));
    return this.words.get(key);
  }
  pop(text, x, y, z, { size = 5, fill = '#ffd21f', burst = '#ff3d57', d = 0.9, wobble = 0 } = {}) {
    const p = this.pops.reduce((a, b) => (b.t / b.d > a.t / a.d ? b : a));
    p.t = 0; p.d = d; p.size = size; p.wobble = wobble; p.y = y;
    p.s.material.map = this.wordTex(text, fill, burst); p.s.material.needsUpdate = true;
    p.s.position.set(Math.max(-6.5, Math.min(6.5, x)), y, z); p.s.visible = true;
  }

  update(dt, real) {
    this.t += dt;
    this.trauma = Math.max(0, this.trauma - real * 1.7);
    let n = 0;
    const live = [];
    for (const p of this.parts) {
      p.t += dt;
      if (p.t >= p.life) continue;
      const k = p.t / p.life, d = Math.exp(-p.drag * dt);
      p.vy -= p.g * dt; p.vx *= d; p.vy *= d; p.vz *= d;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.rot += p.spin * dt;
      if (p.y < 0.1 && p.g) { p.y = 0.1; p.vy *= -0.4; }
      this.aPos.setXYZ(n, p.x, p.y, p.z);
      this.aCol.setXYZW(n, p.c.r, p.c.g, p.c.b, p.a * Math.min(1, (1 - k) * 2.2));
      this.aMisc.setXYZW(n, p.s0 + (p.s1 - p.s0) * k, p.rot, p.type, p.add);
      n++; live.push(p);
    }
    this.parts = live;
    this.geo.instanceCount = n;
    this.aPos.needsUpdate = this.aCol.needsUpdate = this.aMisc.needsUpdate = true;

    this.chunks = this.chunks.filter((c) => (c.t += dt) < c.life);
    this.chunks.forEach((c, i) => {
      c.vy -= 24 * dt; c.x += c.vx * dt; c.y += c.vy * dt; c.z += c.vz * dt; c.rx += c.sp * dt; c.ry += c.sp * 0.6 * dt;
      if (c.y < 0.15 && Math.abs(c.x) < 10.5 && Math.abs(c.z) < 16) { c.y = 0.15; c.vy *= -0.45; c.vx *= 0.7; c.vz *= 0.7; c.sp *= 0.6; }
      const s = c.s * Math.min(1, (c.life - c.t) * 4);
      this.chunkMesh.setMatrixAt(i, M.compose(V.set(c.x, c.y, c.z), Q.setFromEuler(E.set(c.rx, c.ry, 0)), S.set(s, s, s)));
      this.chunkMesh.setColorAt(i, c.c);
    });
    this.chunkMesh.count = this.chunks.length;
    this.chunkMesh.instanceMatrix.needsUpdate = this.chunkMesh.instanceColor.needsUpdate = true;

    for (const r of this.rings) if (r.m.visible) {
      const k = Math.min(1, (r.t += dt) / r.d), s = r.r * (1 - (1 - k) ** 3);
      r.m.scale.set(s, 1, s); r.m.material.opacity = 1 - k; r.m.visible = k < 1;
    }
    for (const p of this.pops) if (p.s.visible) {
      const k = (p.t += real) / p.d;
      const e = p.t < 0.35 ? 1 + Math.sin(p.t * 22) * Math.exp(-p.t * 9) * 0.7 - Math.exp(-p.t * 28) : 1;
      const s = p.size * e;
      p.s.scale.set(s, s * 0.625, 1); p.s.position.y = p.y + k * 0.8;
      p.s.material.rotation = p.wobble * Math.sin(p.t * 16) * (1 - k);
      p.s.material.opacity = Math.min(1, (1 - k) * 4);
      if (k >= 1) p.s.visible = false;
    }
  }
}
