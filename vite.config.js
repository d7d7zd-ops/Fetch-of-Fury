import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

// 打成单个 HTML：可直接双击打开，也可作为 OBS / TikTok LIVE Studio 的本地浏览器源
export default defineConfig({ base: './', plugins: [viteSingleFile()], build: { chunkSizeWarningLimit: 2000 } });
