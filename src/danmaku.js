// 弹幕源。真实接入时另写一个带 start(emit)/stop() 的类替换 SimulatedSource 即可，游戏侧无需改动。
import { makeUser } from './users.js';
import { pick, rand } from './config.js';

const CHAT = ['LETS GOOO', '😂😂😂', 'the dog lmaooo', 'KEKW', 'nooo our gate', 'im crying', 'who let the dogs out', 'BONK', '哈哈哈哈', 'more more', 'top gate is cooked', 'save it!!', 'jajaja', 'first time here', 'W bone', 'this is chaos'];
const KICK = ['k', 'K', 'kick', 'KICK!', 'kick', 'go', 'GOOO', '🦶', '🔥', '踢', '666'];

export class SimulatedSource {
  constructor() { this.pool = Array.from({ length: 90 }, () => ({ u: makeUser(), team: -1, w: rand(0.3, 1.6) })); this.rate = 6; this.bias = 0.5; this.on = true; this.acc = 0; }
  start(emit) { this.emit = emit; for (let i = 0; i < 14; i++) this.joinOne(i % 2); }
  stop() { this.on = false; }
  joinOne(team) {
    const free = this.pool.filter((p) => p.team < 0); const p = free.length ? pick(free) : null; if (!p) return;
    p.team = team ?? (Math.random() < this.bias ? 0 : 1);
    this.emit({ type: 'comment', user: p.u, text: pick(p.team ? ['2', '2', 'blue', '🔵', 'BLUE'] : ['1', '1', 'red', '🔴', 'RED']) });
  }
  one(team) {
    const joined = this.pool.filter((p) => p.team >= 0 && (team === undefined || p.team === team));
    if (!joined.length || (team === undefined && Math.random() < 0.09)) return this.joinOne(team);
    // 阵营热度由 bias 决定
    const side = team ?? (Math.random() < this.bias ? 0 : 1), l = joined.filter((p) => p.team === side); if (!l.length) return this.joinOne(side);
    const a = pick(l), b = pick(l), p = a.w > b.w ? a : b, r = Math.random();
    if (r < 0.42) this.emit({ type: 'comment', user: p.u, text: pick(KICK) });
    else if (r < 0.58) this.emit({ type: 'comment', user: p.u, text: pick(CHAT) });
    else if (r < 0.965) this.emit({ type: 'like', user: p.u, count: (rand(3, 15)) | 0 });
    else this.emit({ type: 'gift', user: p.u, gift: pick(['rose', 'rose', 'rose', 'boot', 'glove']), count: 1 });
  }
  storm(team, n = 18) { this.queue = [...(this.queue || []), ...Array(n).fill(team)]; }
  update(dt) {
    if (this.queue?.length) { this.qt = (this.qt || 0) - dt; if (this.qt <= 0) { this.qt = 0.07; this.one(this.queue.shift()); } }
    if (!this.on) return;
    this.acc += dt * this.rate * rand(0.5, 1.5); while (this.acc >= 1) { this.acc--; this.one(); }
  }
}
