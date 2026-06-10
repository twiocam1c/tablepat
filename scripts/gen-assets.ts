/**
 * 离线资源生成器：
 *   - assets/icon.png            应用图标（256×256 白粉猫）
 *   - assets/skins/<id>/sheet.png + manifest.json   示例外部皮肤
 *
 * 复用 src/renderer/pixel-art.ts 的绘制逻辑，保证示例皮肤与内置一致。
 * 通过 esbuild 打包为 .mjs 后用 node 运行（见 scripts/gen-assets.mjs）。
 */
import * as fs from 'node:fs';
import * as path from 'node:path';
import { encodePNG } from './png-encoder.mjs';
import {
  FRAME_SIZE,
  ACTION_TIMING,
  generateActionGrids,
  gridToRGBA,
  buildFrameGrid,
  PALETTE,
} from '../src/renderer/pixel-art.js';
import { ALL_ACTIONS } from '../src/shared/types.js';

const ROOT = path.resolve(import.meta.dirname, '..');

/** 把单帧网格 RGBA 写入大 sheet 的 (col,row) 格位 */
function blit(sheet: Uint8ClampedArray, sheetW: number, frameRGBA: Uint8ClampedArray, col: number, row: number): void {
  const fx = col * FRAME_SIZE;
  const fy = row * FRAME_SIZE;
  for (let y = 0; y < FRAME_SIZE; y++) {
    for (let x = 0; x < FRAME_SIZE; x++) {
      const src = (y * FRAME_SIZE + x) * 4;
      const dst = ((fy + y) * sheetW + (fx + x)) * 4;
      sheet[dst] = frameRGBA[src];
      sheet[dst + 1] = frameRGBA[src + 1];
      sheet[dst + 2] = frameRGBA[src + 2];
      sheet[dst + 3] = frameRGBA[src + 3];
    }
  }
}

/** 生成示例皮肤：与内置白粉猫同像素，但作为外部 PNG 皮肤存在（证明可换肤） */
function genExampleSkin(): void {
  const actions = ALL_ACTIONS;
  const maxFrames = Math.max(...actions.map((a) => ACTION_TIMING[a].frames));
  const sheetW = maxFrames * FRAME_SIZE;
  const sheetH = actions.length * FRAME_SIZE;
  const sheet = new Uint8ClampedArray(sheetW * sheetH * 4);

  const manifestActions: Record<string, unknown> = {};

  actions.forEach((action, row) => {
    const grids = generateActionGrids(action);
    grids.forEach((grid, col) => {
      blit(sheet, sheetW, gridToRGBA(grid), col, row);
    });
    const t = ACTION_TIMING[action];
    manifestActions[action] = { row, frames: t.frames, fps: t.fps, loop: t.loop };
  });

  const skinDir = path.join(ROOT, 'assets', 'skins', 'classic-cat');
  fs.mkdirSync(skinDir, { recursive: true });

  fs.writeFileSync(path.join(skinDir, 'sheet.png'), encodePNG(sheet, sheetW, sheetH));

  const manifest = {
    formatVersion: 1,
    id: 'classic-cat',
    name: '经典白粉猫（示例外部皮肤）',
    author: 'TablePat',
    sheet: 'sheet.png',
    frameWidth: FRAME_SIZE,
    frameHeight: FRAME_SIZE,
    actions: manifestActions,
  };
  fs.writeFileSync(path.join(skinDir, 'manifest.json'), JSON.stringify(manifest, null, 2));
  console.log(`[gen] example skin → ${skinDir} (${sheetW}×${sheetH})`);
}

/** 生成应用图标：取一帧 idle，放大到 256×256（最近邻） */
function genIcon(): void {
  const grid = buildFrameGrid({ pose: 'sit', breath: 0, blush: true });
  const src = gridToRGBA(grid);

  const ICON = 256;
  const scale = ICON / FRAME_SIZE;
  const out = new Uint8ClampedArray(ICON * ICON * 4);

  for (let y = 0; y < ICON; y++) {
    for (let x = 0; x < ICON; x++) {
      const sx = Math.floor(x / scale);
      const sy = Math.floor(y / scale);
      const s = (sy * FRAME_SIZE + sx) * 4;
      const d = (y * ICON + x) * 4;
      out[d] = src[s]; out[d + 1] = src[s + 1]; out[d + 2] = src[s + 2]; out[d + 3] = src[s + 3];
    }
  }

  const assetsDir = path.join(ROOT, 'assets');
  fs.mkdirSync(assetsDir, { recursive: true });
  fs.writeFileSync(path.join(assetsDir, 'icon.png'), encodePNG(out, ICON, ICON));
  console.log(`[gen] icon → assets/icon.png (256×256)`);
  void PALETTE;
}

genIcon();
genExampleSkin();
console.log('[gen] done.');
