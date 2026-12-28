// 模拟观众：昵称 + 程序绘制的头像（接 API 后把 draw 换成头像图片即可）
import { canvasTex } from './kit.js';
import { TEAM, pick, rand } from './config.js';

const A = ['mika', 'leo', 'nana', 'joao', 'yuki', 'omar', 'zoe', 'pablo', 'linh', 'ivan', 'aisha', 'tomas', 'sofi', 'kenji', 'ruby', 'dado', 'emre', 'lola', 'finn', 'mei', 'raj', 'nico', 'hana', 'theo', 'bea', 'kofi', 'juno', 'max', 'tala', 'gus'];
const B = ['', '_plays', '.exe', '99', '_xo', '777', 'live', '_gg', '.wav', 'zilla', '_tv', '2k', 'boom', '_kicks', 'san', '.eats'];
const SKIN = ['#ffdbb5', '#f2bd8a', '#d99a62', '#a86a3d', '#74452a', '#ffe6cf'], HAIR = ['#2b1a12', '#5a321a', '#d9962e', '#c23b22', '#3b3f8f', '#e85aa8', '#25a38a', '#eee3cf'], BG = ['#ffb52e', '#7a4dff', '#ff6f91', '#19b89a', '#3d7bff', '#ff7a2e', '#b14ddb', '#8fbf2f'];

function face(f) {
  return (g, w) => { // 以 w×w 画布绘制
    g.save(); g.scale(w / 100, w / 100);
    g.fillStyle = f.bg; g.fillRect(0, 0, 100, 100);
    g.fillStyle = f.hair;
    if (f.style > 1) { g.beginPath(); g.ellipse(50, 58, 34, 38, 0, 0, 7); g.fill(); }
    g.fillStyle = f.skin; g.beginPath(); g.ellipse(50, 58, 26, 28, 0, 0, 7); g.fill();
    g.beginPath(); g.ellipse(50, 104, 34, 20, 0, 0, 7); g.fillStyle = f.shirt; g.fill();
    g.fillStyle = f.hair; g.beginPath();
    if (f.style % 3 === 0) { g.ellipse(50, 38, 29, 17, 0, Math.PI, 0); g.ellipse(50, 38, 29, 7, 0, 0, Math.PI); }
    else if (f.style % 3 === 1) { for (let i = 0; i < 6; i++) { g.moveTo(22 + i * 10, 42); g.lineTo(24 + i * 10, 14 + (i % 2) * 8); g.lineTo(36 + i * 9, 42); } }
    else { g.ellipse(42, 36, 24, 14, -0.3, 0, 7); g.ellipse(66, 38, 14, 12, 0.4, 0, 7); }
    g.fill();
    g.fillStyle = '#1b0d24'; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(50 + s * 10, 57, 3.6, f.eye, 0, 0, 7); g.fill(); }
    if (f.glass) { g.strokeStyle = '#1b0d24'; g.lineWidth = 3; for (const s of [-1, 1]) { g.beginPath(); g.arc(50 + s * 10, 57, 8.5, 0, 7); g.stroke(); } }
    g.beginPath(); g.arc(50, 68, 8, 0.1, Math.PI - 0.1); g.closePath(); g.fillStyle = '#8f1b32'; g.fill();
    g.restore();
  };
}

let uid = 0;
export function makeUser(name) {
  const f = { bg: pick(BG), skin: pick(SKIN), hair: pick(HAIR), shirt: pick(BG), style: (rand(6)) | 0, eye: pick([3, 5, 6]), glass: Math.random() < 0.25 };
  const draw = face(f); let tex, url;
  return {
    id: 'u' + uid++, nickname: name || pick(A) + pick(B) + (Math.random() < 0.3 ? (rand(90) | 0) : ''),
    texture(team) { // 头顶圆形头像牌，外圈为阵营色
      if (!tex) tex = canvasTex(128, 128, (g) => {
        g.beginPath(); g.arc(64, 64, 62, 0, 7); g.fillStyle = '#1b0d24'; g.fill();
        g.beginPath(); g.arc(64, 64, 58, 0, 7); g.fillStyle = name ? '#ffd21f' : TEAM[team].css; g.fill();
        g.beginPath(); g.arc(64, 64, 47, 0, 7); g.clip(); g.translate(17, 17); draw(g, 94);
      });
      return tex;
    },
    avatarURL() { if (!url) { const c = document.createElement('canvas'); c.width = c.height = 72; draw(c.getContext('2d'), 72); url = c.toDataURL(); } return url; },
  };
}
