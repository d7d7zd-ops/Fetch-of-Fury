# Fetch of Fury · 踢骨喂恶犬

竖屏 9:16 的 TikTok 弹幕互动小游戏原型，用 three.js 实现。当前版本**不接任何直播 API**，弹幕、点赞、礼物全部由内置模拟器产生。玩法与美术方案见 [docs/design.md](docs/design.md)。

## 运行

```bash
npm install
```

```bash
npm run dev
```

`npm run build` 会产出单文件 `dist/index.html`，双击即可打开，也可作为 OBS / LIVE Studio 的浏览器源。地址加 `?clean=1`（或按 `H`）只保留直播画面。

## 观众指令

| 输入 | 效果 |
| --- | --- |
| `1` / `red` / 🔴 | 加入红队（上） |
| `2` / `blue` / 🔵 | 加入蓝队（下） |
| `kick` / `k` / `go` / `踢` / `666` / 🦶 | 冲刺重踢（每人 3 秒冷却） |
| 点赞、任意弹幕 | 给己方弹簧拳充能，充满后骨头进圈自动出拳 |
| 玫瑰 / 战靴 / 拳套 | 重踢 / 战靴升一阶 / 能量 +50 |

键盘：`1` `2` 站队，`K` 踢，`L` 点赞，`M` 静音，`H` 隐藏控制台。

## 接入真实弹幕

游戏只认三种事件，见 `src/commands.js`：

```js
{ type: 'comment', user, text }
{ type: 'like', user, count }
{ type: 'gift', user, gift: 'rose' | 'boot' | 'glove', count }
```

写一个带 `start(emit)`、`update(dt)` 的类，在 `src/main.js` 里替换 `SimulatedSource`。`user` 需提供稳定的 `id`、`nickname`、`texture(team)` 和 `avatarURL()`，可参考 `src/users.js`，把头像绘制换成图片即可。

## 代码结构

| 文件 | 职责 |
| --- | --- |
| `config.js` | 全部可调数值 |
| `game.js` | 规则、阶段、胜负、弹幕事件入口 |
| `bone.js` `dog.js` `kicker.js` `gate.js` `hazards.js` | 骨头、恶犬、小人、城门与拳套、机关 |
| `arena.js` `vfx.js` `kit.js` `audio.js` | 场地、特效、建模工具、合成音效 |
| `danmaku.js` `users.js` `commands.js` | 模拟弹幕源、模拟观众、指令解析 |
| `hud.js` | 屏内 HUD 与控制台 |

## 方案未写明、由实现补充的规则

- 3 分钟未破门进入加时，撕咬伤害持续攀升直到分出胜负。
- 单次啃门超过 1.2 秒，骨头冷却回纯金，否则后半局会一直停在四阶。
- 恶犬起跳时，自动小人会吓呆片刻；观众发 `kick` 触发的重踢不受影响，极限救球主要靠弹幕。
- 每队同屏最多 16 人；满员后新观众顶替沉默最久的人，或作为场外应援为全队充能。
- 蓝门向外倾倒，因为固定俯视机位看不到下方城门的正面。
