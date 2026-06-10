import type { ActionName } from '../shared/types.js';
import { ALL_ACTIONS, REQUIRED_ACTION } from '../shared/types.js';
import type { SpriteProvider, ActionFrames } from './sprite-provider.js';
import {
  FRAME_SIZE,
  ACTION_TIMING,
  generateActionGrids,
  gridToRGBA,
} from './pixel-art.js';

/**
 * 内置程序化皮肤：用代码绘制「白粉小猫」。
 * 与外部 PNG 皮肤实现同一 SpriteProvider 接口，因此两者完全互换。
 */
export class BuiltinSkinProvider implements SpriteProvider {
  readonly id = 'builtin-whitepink';
  readonly frameWidth = FRAME_SIZE;
  readonly frameHeight = FRAME_SIZE;

  private cache = new Map<ActionName, ActionFrames>();

  hasAction(action: ActionName): boolean {
    return ACTION_TIMING[action] !== undefined;
  }

  getAction(action: ActionName): ActionFrames {
    const resolved = this.hasAction(action) ? action : REQUIRED_ACTION;
    const cached = this.cache.get(resolved);
    if (cached) return cached;

    const built = this.build(resolved);
    this.cache.set(resolved, built);
    return built;
  }

  /** 预生成全部动作（启动时调用，避免首帧卡顿） */
  preloadAll(): void {
    for (const a of ALL_ACTIONS) this.getAction(a);
  }

  private build(action: ActionName): ActionFrames {
    const grids = generateActionGrids(action);
    const timing = ACTION_TIMING[action];

    // 每帧栅格化到独立的小 canvas（最近邻放大由绘制阶段处理）
    const source = document.createElement('canvas');
    source.width = FRAME_SIZE * grids.length;
    source.height = FRAME_SIZE;
    const sctx = source.getContext('2d')!;

    const rects = grids.map((grid, i) => {
      const rgba = gridToRGBA(grid);
      const imgData = new ImageData(rgba, FRAME_SIZE, FRAME_SIZE);
      sctx.putImageData(imgData, i * FRAME_SIZE, 0);
      return { sx: i * FRAME_SIZE, sy: 0, sw: FRAME_SIZE, sh: FRAME_SIZE };
    });

    return {
      source,
      rects,
      frameWidth: FRAME_SIZE,
      frameHeight: FRAME_SIZE,
      fps: timing.fps,
      loop: timing.loop,
    };
  }
}
