// 建模小工具：把多个基础几何体合并成一个带顶点色的网格，卡通着色 + 反向外壳描边
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

export const sphere = (r = 1, w = 18, h = 14) => new THREE.SphereGeometry(r, w, h);
export const cyl = (a, b, h, n = 14) => new THREE.CylinderGeometry(a, b, h, n);
export const cone = (r, h, n = 10) => new THREE.ConeGeometry(r, h, n);
export const torus = (r, t, arc = Math.PI * 2) => new THREE.TorusGeometry(r, t, 8, 22, arc);
export const rbox = (x, y, z, r = 0.12) => new RoundedBoxGeometry(x, y, z, 2, Math.min(r, x / 2.01, y / 2.01, z / 2.01));

export class Parts {
  list = [];
  add(geo, color, p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1]) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    if (typeof s === 'number') s = [s, s, s];
    g.applyMatrix4(new THREE.Matrix4().compose(
      new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), new THREE.Vector3(...s)));
    const c = new THREE.Color(color), n = g.attributes.position.count, a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(a, 3));
    g.deleteAttribute('uv');
    this.list.push(g);
    return this;
  }
  build() { return mergeGeometries(this.list); }
}

const ramp = new THREE.DataTexture(new Uint8Array([95, 165, 225, 255]), 4, 1, THREE.RedFormat);
ramp.minFilter = ramp.magFilter = THREE.NearestFilter;
ramp.needsUpdate = true;

export const toon = (o = {}) => new THREE.MeshToonMaterial({ gradientMap: ramp, vertexColors: true, ...o });
export const toonMat = toon();

const outlineMats = new Map();
function outlineMat(w) {
  if (!outlineMats.has(w)) {
    const m = new THREE.MeshBasicMaterial({ color: 0x140a1c, side: THREE.BackSide });
    m.onBeforeCompile = (s) => {
      s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', `vec3 transformed = position + normalize(normal) * ${w.toFixed(3)};`);
    };
    m.customProgramCacheKey = () => 'outline' + w;
    outlineMats.set(w, m);
  }
  return outlineMats.get(w);
}

export function toonMesh(geo, { mat = toonMat, outline = 0.05, cast = true } = {}) {
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = cast;
  if (outline) {
    m.outline = new THREE.Mesh(geo, outlineMat(outline));
    m.add(m.outline);
  }
  return m;
}

// 弹簧线圈，沿 +z 从 0 延伸到 1，用 scale.z 拉伸
export function coil(r = 0.4, turns = 5, tube = 0.08) {
  class C extends THREE.Curve {
    getPoint(t, o = new THREE.Vector3()) {
      const a = t * turns * Math.PI * 2;
      return o.set(Math.cos(a) * r, Math.sin(a) * r, t);
    }
  }
  return new THREE.TubeGeometry(new C(), turns * 12, tube, 6);
}

export function canvasTex(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
