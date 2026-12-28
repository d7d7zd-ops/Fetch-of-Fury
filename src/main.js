import * as THREE from 'three';
import '@fontsource/luckiest-guy/latin-400.css';
import './style.css';
import { CFG } from './config.js';
import { VFX } from './vfx.js';
import { Game } from './game.js';
import { SimulatedSource } from './danmaku.js';
import { makeUser } from './users.js';
import { HUD } from './hud.js';

const stage = document.querySelector('#stage'), canvas = document.querySelector('#gl');
const q = new URLSearchParams(location.search);
if (q.has('clean')) document.body.classList.add('clean'); // OBS 采集：?clean=1 只留 9:16 画面

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
const scene = new THREE.Scene(); scene.background = new THREE.Color(0x0d0612);
const camera = new THREE.PerspectiveCamera(35, 9 / 16, 1, 200);

const hemi = new THREE.HemisphereLight(0xe9dcff, 0x6a4a80, 1.5), sun = new THREE.DirectionalLight(0xfff0dc, 2.4), hemi0 = new THREE.Color(0xe9dcff), hemi2 = new THREE.Color(0xa98cff);
sun.position.set(-9, 26, 8); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.04;
Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 24, bottom: -24, near: 1, far: 70 });
scene.add(hemi, sun);

// 固定 62° 俯视 / FOV 35°，自动求距离让整座球场落在 HUD 安全区内
const PITCH = THREE.MathUtils.degToRad(62), camPos = new THREE.Vector3(), camTgt = new THREE.Vector3();
const FIT = [[-10.9, 0.5, 15], [10.9, 0.5, 15], [-10.9, 0.5, -15], [10.9, 0.5, -15], [0, 5.4, -16.5], [0, 3, 21]].map((a) => new THREE.Vector3(...a));
function fit() {
  const w = stage.clientWidth, h = stage.clientHeight; if (!w || !h) return;
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.setSize(w, h, false);
  camera.aspect = w / h; camera.updateProjectionMatrix();
  const top = 0.85, bot = -0.72, v = new THREE.Vector3(); let lo = 20, hi = 140, tz = 0;
  for (let i = 0; i < 26; i++) {
    const d = (lo + hi) / 2; let ok = true;
    for (let j = 0; j < 6; j++) {
      camTgt.set(0, 0, tz); camera.position.set(0, Math.sin(PITCH) * d, tz + Math.cos(PITCH) * d); camera.lookAt(camTgt); camera.updateMatrixWorld();
      let y0 = 9, y1 = -9, x = 0; for (const p of FIT) { v.copy(p).project(camera); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y); x = Math.max(x, Math.abs(v.x)); }
      const off = (y0 + y1) / 2 - (top + bot) / 2; tz -= off * d * 0.36; ok = y1 - y0 <= top - bot && x <= 1;
    }
    if (ok) hi = d; else lo = d;
  }
  camPos.copy(camera.position);
}
addEventListener('resize', fit); new ResizeObserver(fit).observe(stage);

const vfx = new VFX(scene), game = new Game(scene, vfx), source = new SimulatedSource(), me = makeUser('你'); me.me = true;
const hud = new HUD(game, source, me);

const STEP = 1 / 60; let acc = 0, last = performance.now(), punch = 0;
function advance(real) { // real 秒 → 定格帧 / 慢动作 / 固定步长
  let dt = real;
  if (vfx.hitstop > 0) { vfx.hitstop -= real; dt = 0; }
  if (game.slowmo > 0) { game.slowmo -= real; dt *= 0.3; }
  source.update(real); acc += dt;
  let n = 0; while (acc >= STEP && n++ < 5) { game.update(STEP); acc -= STEP; } if (n > 5) acc = 0;
  vfx.update(dt, real);
}
function draw(real) {
  hud.update(real);
  const s = vfx.trauma ** 2, t = performance.now() / 1000;
  punch += ((game.slowmo > 0 ? 1 : 0) - punch) * Math.min(1, real * 6);
  camera.position.copy(camPos); camera.lookAt(camTgt);
  if (punch > 0.01) { const z = (1 - game.winner * 2) * 9; camera.position.lerp(P.set(0, camPos.y * 0.62, camPos.z * 0.62 + z * 0.6), punch); }
  camera.position.x += Math.sin(t * 71) * s * 0.9; camera.position.z += Math.cos(t * 83) * s * 0.9; camera.rotation.z += Math.sin(t * 57) * s * 0.02;
  hemi.intensity = 1.5 + game.flash * 3; hemi.color.lerpColors(hemi0, hemi2, game.phase === 2 ? 1 : 0); sun.intensity = game.phase === 2 ? 2 : 2.4;
  renderer.render(scene, camera);
}
const P = new THREE.Vector3();
function frame(now) { const real = Math.min(0.08, (now - last) / 1000); last = now; if (!window.__pause) { advance(real); draw(real); } requestAnimationFrame(frame); }

window.__fof = { game, source, vfx, me, advance, draw, CFG, renderer }; // 调试与平衡测试入口
document.fonts.load('80px "Luckiest Guy"').catch(() => {}).finally(() => { fit(); source.start((e) => game.handle(e)); last = performance.now(); requestAnimationFrame(frame); });
