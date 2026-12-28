// 屏内 HUD（以图形和数字为主）+ 主播控制台
import { CFG } from './config.js';
import { GIFTS } from './commands.js';
import { audio, setMuted, unlockAudio } from './audio.js';

const $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)];
const GIFT_ICON = { rose: '#i-rose', boot: '#i-boot', glove: '#i-fist' };
const icon = (id) => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), u = document.createElementNS('http://www.w3.org/2000/svg', 'use'); u.setAttribute('href', id); s.append(u); return s; };
const el = (t, c, txt) => { const e = document.createElement(t); if (c) e.className = c; if (txt !== undefined) e.textContent = txt; return e; };

export class HUD {
  constructor(game, source, me) {
    this.game = game; this.source = source; this.me = me; this.shown = [100, 100];
    this.bars = [0, 1].map((t) => ({ root: $(`#bar${t}`), hp: $(`#bar${t} .hp i`), lag: $(`#bar${t} .hp b`), en: $(`#bar${t} .en i`), n: $(`#bar${t} .count`) }));
    this.clock = $('#clock'); this.pips = $$('#pips i');
    game.on('chat', (ev, pl) => this.chat(ev, pl));
    game.on('over', (w, mvp) => this.over(w, mvp));
    game.on('start', () => $('#end').classList.remove('on'));
    this.bind();
  }
  bind() {
    const { game, source, me } = this, send = (e) => game.handle({ user: me, ...e });
    const act = {
      red: () => this.meJoin('1'), blue: () => this.meJoin('2'), kick: () => send({ type: 'comment', text: 'kick' }), like: () => send({ type: 'like', count: 5 }),
      rose: () => send({ type: 'gift', gift: 'rose', count: 1 }), boot: () => send({ type: 'gift', gift: 'boot', count: 1 }), glove: () => send({ type: 'gift', gift: 'glove', count: 1 }),
      stormRed: () => source.storm(0), stormBlue: () => source.storm(1),
      tnt: () => { if (game.playing && !game.hazards.tntOn) game.hazards.spawnTNT(); },
      phase: () => game.skipPhase(), geyser: () => game.playing && game.bones[0] && game.hazards.geyser(game.bones[0]),
      fists: () => { if (game.playing) game.addEnergy(0, 100), game.addEnergy(1, 100); }, restart: () => game.start(),
      panel: () => $('#panel').classList.toggle('open'),
      mute: () => { unlockAudio(); setMuted(!audio.muted); this.syncMute(); },
    };
    document.addEventListener('click', (e) => { const b = e.target.closest('[data-act]'); if (b) { act[b.dataset.act](); if (b.dataset.act !== 'mute') unlockAudio(); } });
    addEventListener('keydown', (e) => {
      if (e.target.matches('input[type=text]') || e.repeat || e.ctrlKey || e.metaKey) return;
      const k = { 1: 'red', 2: 'blue', k: 'kick', l: 'like', m: 'mute' }[e.key.toLowerCase()];
      if (k) { act[k](); } else if (e.key.toLowerCase() === 'h') document.body.classList.toggle('clean'); else return;
      unlockAudio(); dispatchEvent(new Event('resize'));
    });
    $('#say').addEventListener('submit', (e) => { e.preventDefault(); const i = $('#text'), t = i.value.trim(); if (t) { send({ type: 'comment', text: t }); i.value = ''; } });
    $('#rate').addEventListener('input', (e) => { source.rate = +e.target.value; $('#rateV').textContent = `${source.rate} 条/秒`; });
    $('#bias').addEventListener('input', (e) => { source.bias = 1 - e.target.value / 100; $('#biasV').textContent = `${Math.round(source.bias * 100)} : ${e.target.value}`; });
    $('#auto').addEventListener('change', (e) => (source.on = e.target.checked));
    this.syncMute();
  }
  // 自己换队：先离场再加入
  meJoin(t) { const p = this.game.players.get(this.me.id); if (p && p.team !== +t - 1) this.game.leave(p); this.game.handle({ type: 'comment', user: this.me, text: t }); }
  syncMute() { const b = $('[data-act=mute]'); b.setAttribute('aria-pressed', audio.muted); b.replaceChildren(icon(audio.muted ? '#i-mute' : '#i-sound')); }

  chat(ev, pl) {
    for (const [box, max] of [[$('#feed'), 2], [$('#log'), 40]]) {
      if (ev.type === 'like' && (box.id === 'feed' || Math.random() < 0.6) && ev.user !== this.me) continue;
      const r = el('div', 'msg' + (pl ? ` t${pl.team}` : '') + (ev.type === 'gift' ? ' gift' : '')), im = el('img'); im.src = ev.user.avatarURL(); im.alt = '';
      r.append(im, el('b', '', ev.user.nickname));
      if (ev.type === 'comment') r.append(el('span', '', ev.text));
      else if (ev.type === 'like') r.append(icon('#i-heart'), el('span', '', '×' + ev.count));
      else r.append(icon(GIFT_ICON[ev.gift]), el('span', '', '×' + ev.count));
      r.title = ev.type === 'gift' ? GIFTS[ev.gift].effect : '';
      box.append(r); while (box.children.length > max) box.firstChild.remove();
      if (box.id === 'log') box.scrollTop = 1e6;
    }
  }
  over(w, mvp) {
    const e = $('#end'); e.className = `on w${w}`;
    const top = $('#mvp'); top.replaceChildren();
    [1, 0, 2].forEach((i) => { const p = mvp[i]; if (!p) return; const d = el('div', `p${i}`), im = el('img'); im.src = p.user.avatarURL(); im.alt = ''; const s = el('span'); s.append(icon('#i-boot'), document.createTextNode(p.kicks)); if (p.saves) s.append(icon('#i-shield'), document.createTextNode(p.saves)); d.append(im, el('b', '', p.user.nickname), s); top.append(d); });
  }
  update(dt) {
    const g = this.game;
    this.bars.forEach((b, t) => {
      const hp = g.gates[t].hp / CFG.gateHP * 100; this.shown[t] += (hp - this.shown[t]) * Math.min(1, dt * 3);
      b.hp.style.width = hp + '%'; b.lag.style.width = this.shown[t] + '%'; b.en.style.width = g.energy[t] + '%';
      b.root.classList.toggle('full', g.energy[t] >= 100); b.root.classList.toggle('alarm', !!g.alarm?.[t]); b.root.classList.toggle('low', hp < 35);
      const n = String(g.kickers.filter((k) => k.team === t).length); if (b.n.textContent !== n) b.n.textContent = n;
    });
    const left = Math.max(0, Math.ceil(CFG.duration - g.time)), s = g.overtime > 0 ? `+${Math.floor(g.overtime)}` : `${(left / 60) | 0}:${String(left % 60).padStart(2, '0')}`;
    if (this.clock.textContent !== s) this.clock.textContent = s;
    this.clock.classList.toggle('hot', g.overtime > 0);
    this.pips.forEach((p, i) => p.classList.toggle('on', i <= g.phase));
  }
}
