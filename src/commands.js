// 统一弹幕事件 → 游戏指令。真实 API 只要产出同样结构的事件即可：
//   { type:'comment', user, text } | { type:'like', user, count } | { type:'gift', user, gift, count }
// user: { id, nickname, texture(team) }，见 users.js
import { CFG, RED, BLUE } from './config.js';

const RX_RED = /^(1|red|r|🔴|❤️|红|上)$/i, RX_BLUE = /^(2|blue|b|🔵|💙|蓝|下)$/i;
const RX_KICK = /(^|\s)(k|kick|go+|666|踢|冲)(\s|!|$)|🦶|⚽|🔥/i;

export const GIFTS = {
  rose: { name: '玫瑰', effect: '立刻冲刺重踢', kick: true, energy: 3 },
  boot: { name: '战靴', effect: '战靴升一阶 + 重踢', kick: true, tier: 1, energy: 6 },
  glove: { name: '拳套', effect: '全队能量 +50', energy: 50 },
};

export function parseEvent(ev) {
  if (ev.type === 'like') return { energy: CFG.energy.like * (ev.count || 1) };
  if (ev.type === 'gift') { const g = GIFTS[ev.gift] || GIFTS.rose, n = ev.count || 1; return { kick: g.kick, tier: g.tier && g.tier * n, energy: g.energy * n }; }
  const t = ev.text.trim();
  if (RX_RED.test(t)) return { join: RED, energy: CFG.energy.comment };
  if (RX_BLUE.test(t)) return { join: BLUE, energy: CFG.energy.comment };
  return { kick: RX_KICK.test(t), energy: CFG.energy.comment };
}
