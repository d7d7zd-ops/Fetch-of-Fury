// 全部可调数值集中在这里
export const RED = 0, BLUE = 1;
export const SIGN = [-1, 1]; // 红方在上 (z<0)，蓝方在下 (z>0)

export const CFG = {
  hw: 9,            // 场地半宽
  hl: 15,           // 场地半长
  zoneR: 5.4,       // 警戒圈半径
  gravity: 26,

  maxPerTeam: 16,   // 每队同屏小人上限，超出的观众为全队充能
  idleReplace: 25,  // 小人主人沉默多少秒后可被新观众顶替

  phases: [0, 60, 120], // 三阶段开始时间（秒）
  duration: 180,        // 倒计时；归零后进入加时，撕咬伤害持续攀升直到破门
  restartDelay: 13,

  gateHP: 100,
  biteDPS: 5,
  biteHeatMul: 0.35,    // 骨头每升一阶，撕咬伤害 +35%
  overtimeRamp: 0.05,   // 加时每秒伤害增幅

  bone: { friction: 0.8, maxSpeed: 17, heatSpeed: 3, kicksPerHeat: 10, cd: 0.42, zoneFriction: 2.2, wallBoost: 1.15 },
  coolAfterBite: 1.2,   // 单次撕咬超过该秒数后，骨头冷却回纯金（否则会一直停在满阶）
  fright: [0.6, 2.8],   // 恶犬扑来时自动小人吓呆的秒数；弹幕触发的冲刺重踢不受影响

  kick: { power: 11, tierPower: 1.3, heatPower: 1.7, superPower: 7, spread: 0.55, cooldown: 2, superCooldown: 3 },
  bootTiers: [0, 5, 12, 22], // 战靴进阶所需踢中次数

  dog: { speed: 7.4, heatSpeed: 0.7, leapRange: 9.5, wind: 0.26, leap: 0.55, stun: 2.4 },

  tntEvery: [11, 17],
  stallTime: 2, stallTimeBiting: 3.6,

  energy: { comment: 0.5, like: 0.06, kick: 0.3 }, // 弹簧拳能量，满 100
};

export const HEAT = [
  { color: 0xffd700, glow: 0xffe89a, trail: 0xffe27a },
  { color: 0xff6a1a, glow: 0xff9a4a, trail: 0xff8a3a },
  { color: 0xb23cff, glow: 0xd08aff, trail: 0xb95cff },
  { color: 0xff2030, glow: 0xff8a8a, trail: 0xff4a5a },
];
export const TEAM = [
  { name: 'red', color: 0xff2e4c, dark: 0x8f1230, light: 0xff8c9b, trim: 0xffc04a, css: '#ff2e4c' },
  { name: 'blue', color: 0x00c8ff, dark: 0x0a5f9a, light: 0x9aebff, trim: 0xd5e4f2, css: '#00c8ff' },
];

export const rand = (a = 1, b) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a));
export const pick = (a) => a[(Math.random() * a.length) | 0];
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
export const angDiff = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
