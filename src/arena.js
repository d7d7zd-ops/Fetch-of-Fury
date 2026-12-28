// 悬浮在熔岩深渊上的弹珠球场：地面、果冻弹簧边墙、警戒圈、火盆
import * as THREE from 'three';
import { Parts, sphere, cyl, cone, torus, rbox, coil, toon, toonMesh, canvasTex } from './kit.js';
import { CFG, SIGN, TEAM, rand } from './config.js';
import { P } from './vfx.js';

const SEG = 8;

export class Arena {
  constructor(scene, vfx) {
    this.scene = scene; this.vfx = vfx; this.t = 0;
    this.lava = new THREE.ShaderMaterial({
      uniforms: { t: { value: 0 }, heat: { value: 0 } },
      vertexShader: 'varying vec2 p; void main(){ p=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `varying vec2 p; uniform float t, heat;
        vec2 h(vec2 q){ q=vec2(dot(q,vec2(127.1,311.7)),dot(q,vec2(269.5,183.3))); return fract(sin(q)*43758.5453); }
        void main(){ vec2 q=p*.16+vec2(t*.02,t*.05); vec2 i=floor(q),f=fract(q); float a=9.,b=9.;
          for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y); vec2 o=.5+.42*sin(t*.5+6.28*h(i+g)); float d=length(g+o-f); if(d<a){b=a;a=d;}else if(d<b)b=d; }
          float e=1.-smoothstep(.02,.2,b-a);
          vec3 c=mix(vec3(.028,.008,.03),mix(vec3(1.,.16,.01),vec3(.75,.05,1.),heat),e*.75);
          c+=pow(e,5.)*vec3(.8,.4,.05);
          gl_FragColor=vec4(c,1.); 
          #include <colorspace_fragment>
        }`,
    });
    const lava = new THREE.Mesh(new THREE.PlaneGeometry(130, 130).rotateX(-Math.PI / 2), this.lava);
    // PlaneGeometry 已旋转，改用 xz 作为纹理坐标
    this.lava.vertexShader = this.lava.vertexShader.replace('position.xy', 'position.xz');
    lava.position.y = -9;
    scene.add(lava);

    this.buildFloor();
    this.buildWalls();
    this.buildZones();
    this.buildBraziers();
  }

  buildFloor() {
    const W = 1024, H = 1720;
    const tex = canvasTex(W, H, (g) => {
      g.fillStyle = '#3f3550'; g.fillRect(0, 0, W, H);
      const s = 128;
      for (let y = 0; y < H / s; y++) for (let x = -1; x < W / s + 1; x++) {
        const l = 24 + Math.random() * 5;
        g.fillStyle = `hsl(${262 + Math.random() * 10} 20% ${l}%)`;
        g.beginPath(); g.roundRect(x * s + (y % 2) * 64 + 3, y * s + 3, s - 6, s - 6, 12); g.fill();
      }
      // 中线与中圈爪印徽记
      g.strokeStyle = g.fillStyle = 'rgba(214,190,240,.34)'; g.lineWidth = 10;
      g.beginPath(); g.moveTo(0, H / 2); g.lineTo(W / 2 - 190, H / 2); g.moveTo(W / 2 + 190, H / 2); g.lineTo(W, H / 2); g.stroke();
      g.beginPath(); g.arc(W / 2, H / 2, 190, 0, 7); g.stroke();
      const paw = (x, y, rx, ry, r = 0) => { g.beginPath(); g.ellipse(W / 2 + x, H / 2 + y, rx, ry, r, 0, 7); g.fill(); };
      paw(0, 48, 74, 56); paw(-92, -14, 28, 40, -0.5); paw(92, -14, 28, 40, 0.5); paw(-36, -74, 28, 42, -0.12); paw(36, -74, 28, 42, 0.12);
      // 阵营底色：只在两端轻轻染色
      for (const [y0, y1, c] of [[0, H * 0.36, '255,46,76'], [H, H * 0.64, '0,200,255']]) {
        const q = g.createLinearGradient(0, y0, 0, y1); q.addColorStop(0, `rgba(${c},.3)`); q.addColorStop(1, `rgba(${c},0)`);
        g.fillStyle = q; g.fillRect(0, Math.min(y0, y1), W, H * 0.36);
      }
    });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(CFG.hw * 2 + 1, CFG.hl * 2 + 2).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ map: tex }));
    floor.receiveShadow = true;
    this.scene.add(floor);

    const b = new Parts();
    b.add(rbox(25, 3, 41, 1), 0x2a2036, [0, -1.75, 0]);
    for (let i = 0; i < 26; i++) { // 悬浮岩底
      const a = (i / 26) * 6.28;
      b.add(new THREE.DodecahedronGeometry(rand(2, 3.6)), i % 2 ? 0x33273f : 0x241b30, [Math.cos(a) * 10.5, rand(-6, -3.5), Math.sin(a) * 18.5], [rand(3), rand(3), 0]);
    }
    for (const s of [-1, 1]) for (let i = 0; i < 6; i++) // 巨兽肋骨从平台两侧弯出
      b.add(torus(3.4, 0.42, 2.1), 0xe8dcc3, [s * 11.6, -3.2, -13 + i * 5.2], [0, s > 0 ? 0 : Math.PI, 0]);
    const base = toonMesh(b.build(), { outline: 0, cast: false });
    base.receiveShadow = true;
    this.scene.add(base);
  }

  buildWalls() {
    const L = (CFG.hl * 2) / SEG;
    this.segs = [];
    const glow = toon({ emissive: 0xffffff, emissiveIntensity: 0 });
    const spring = coil(0.34, 4, 0.1);
    for (const s of [-1, 1]) for (let i = 0; i < SEG; i++) {
      const z = -CFG.hl + (i + 0.5) * L, c = (i + (s > 0)) % 2 ? 0xff4fd0 : 0x27e6d8;
      const p = new Parts();
      p.add(rbox(0.8, 1.25, L - 0.35, 0.35), c, [0, 0.68, 0]);
      p.add(rbox(0.2, 0.22, L - 1, 0.1), 0xffffff, [-s * 0.36, 0.95, 0]);
      for (const k of [-1, 0, 1]) p.add(new THREE.OctahedronGeometry(0.34), 0xe9fbff, [0, 1.38, k * 0.95], [0, k, 0], [0.8, 1.7 - Math.abs(k) * 0.5, 0.8]);
      const pad = toonMesh(p.build(), { mat: glow.clone(), outline: 0.05 });
      const sp = new Parts();
      for (const k of [-0.9, 0.9]) sp.add(spring, 0xc9d3e6, [0, 0.65, k], [0, s * Math.PI / 2, 0]);
      const spr = toonMesh(sp.build(), { outline: 0, cast: false });
      const x = s * (CFG.hw + 0.4);
      pad.position.set(x, 0, z); spr.position.set(x + s * 0.2, 0, z);
      this.scene.add(pad, spr);
      this.segs.push({ s, x, z, pad, spr, q: 0, v: 0, flash: 0 });
    }
    const r = new Parts();
    for (const s of [-1, 1]) r.add(rbox(0.7, 1.5, CFG.hl * 2 + 1, 0.2), 0x4d3f63, [s * (CFG.hw + 1.7), 0.5, 0]);
    this.scene.add(toonMesh(r.build(), { outline: 0.06, cast: false }));
  }

  hitWall(side, z, power) {
    const L = (CFG.hl * 2) / SEG, i = Math.max(0, Math.min(SEG - 1, Math.floor((z + CFG.hl) / L)));
    const g = this.segs[(side > 0 ? SEG : 0) + i];
    g.v += Math.min(22, power * 1.1); g.flash = 1;
  }

  buildZones() {
    this.zones = SIGN.map((s, team) => {
      const p = new Parts(), n = 13, a0 = s > 0 ? Math.PI : 0;
      for (let i = 0; i < n; i++) {
        const a = a0 + ((i + 0.22) / n) * Math.PI;
        p.add(new THREE.RingGeometry(CFG.zoneR - 0.16, CFG.zoneR + 0.16, 5, 1, 0, (Math.PI / n) * 0.62), 0xffffff, [0, 0, 0], [0, 0, a]);
      }
      const mk = (geo, o) => { const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: TEAM[team].color, transparent: true, opacity: o, depthWrite: false, side: THREE.DoubleSide })); m.rotation.x = -Math.PI / 2; m.position.set(0, 0.05, s * CFG.hl); this.scene.add(m); return m; };
      // 圆弧朝场内：红方朝 +z，蓝方朝 -z
      const line = mk(p.build(), 0.6), fill = mk(new THREE.CircleGeometry(CFG.zoneR, 40, a0, Math.PI), 0.1);
      line.rotation.z = fill.rotation.z = Math.PI; line.position.y = 0.07;
      return { line, fill, alarm: 0, base: new THREE.Color(TEAM[team].color) };
    });
  }

  buildBraziers() {
    this.fires = [];
    const p = new Parts();
    SIGN.forEach((s) => [-1, 1].forEach((k) => {
      const x = k * 6, z = s * (CFG.hl - 0.4);
      p.add(cyl(0.28, 0.5, 1.1), 0x5b4a72, [x, 0.55, z]);
      p.add(cyl(0.75, 0.4, 0.55), 0x3a2d4a, [x, 1.3, z]);
      p.add(torus(0.72, 0.1), 0xffc04a, [x, 1.55, z], [Math.PI / 2, 0, 0]);
      for (const h of [-1, 1]) p.add(cone(0.16, 0.8), 0xe8dcc3, [x + h * 0.8, 1.6, z], [0, 0, -h * 0.5]); // 兽角
      for (const h of [-1, 1]) p.add(sphere(0.12, 8, 6), 0xffe14a, [x + h * 0.2, 1.3, z - s * 0.62]);
      this.fires.push([x, 1.7, z, s]);
    }));
    this.scene.add(toonMesh(p.build()));
  }

  update(dt, zoneAlarm, phase) {
    this.t += dt;
    this.lava.uniforms.t.value = this.t;
    const h = this.lava.uniforms.heat; h.value += ((phase === 2 ? 1 : 0) - h.value) * dt;
    for (const g of this.segs) {
      g.v += (-g.q * 420 - g.v * 9) * dt; g.q += g.v * dt; g.flash = Math.max(0, g.flash - dt * 2.5);
      g.pad.position.x = g.x + g.s * g.q;
      g.pad.scale.set(1 - g.q * 0.45, 1 + g.q * 0.35, 1 + g.q * 0.1);
      g.spr.scale.x = Math.max(0.3, 1 - g.q * 0.6); g.spr.position.x = g.pad.position.x + g.s * 0.2;
      g.pad.material.emissiveIntensity = g.flash * 0.7;
    }
    this.zones.forEach((z, i) => {
      z.alarm += ((zoneAlarm[i] ? 1 : 0) - z.alarm) * Math.min(1, dt * 12);
      const f = 0.5 + 0.5 * Math.sin(this.t * 26), b = 0.5 + 0.5 * Math.sin(this.t * 2.2);
      z.line.material.opacity = 0.4 + b * 0.2 + z.alarm * 0.5;
      z.line.material.color.copy(z.base).lerp(WHITE, z.alarm * f);
      z.fill.material.opacity = 0.07 + b * 0.04 + z.alarm * (0.15 + f * 0.25);
      z.line.scale.setScalar(1 + z.alarm * f * 0.025);
    });
    for (const [x, y, z, s] of this.fires) if (Math.random() < dt * 16)
      this.vfx.emit(P.FLAME, x + rand(-0.3, 0.3), y, z, { vy: rand(1.6, 3), s0: rand(0.9, 1.3), s1: 0.1, life: 0.55, add: 0.7, color: s < 0 ? 0xff6a2a : 0x2fb8ff });
    if (Math.random() < dt * 5) this.vfx.emit(P.GLOW, rand(-16, 16), -7, rand(-22, 22), { vy: rand(2, 4), s0: 0.5, s1: 0.1, life: 3, add: 1, color: 0xff7a2a });
  }
}
const WHITE = new THREE.Color(0xffffff);
