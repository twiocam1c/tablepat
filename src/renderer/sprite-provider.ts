import type { ActionName } from '../shared/types.js';

/**
 * 一段动作的帧集合（解码后可直接绘制）。
 * 每帧是已就绪的位图源 + 在源上的裁剪矩形。
 */
export interface ActionFrames {
  /** 帧位图来源（程序化皮肤是逐帧 canvas，PNG 皮肤是同一张大图） */
  source: CanvasImageSource;
  /** 每帧在 source 上的裁剪矩形 */
  rects: Array<{ sx: number; sy: number; sw: number; sh: number }>;
  /** 单帧逻辑宽（用于绘制目标尺寸推导） */
  frameWidth: number;
  frameHeight: number;
  fps: number;
  loop: boolean;
}

/**
 * 精灵提供器 —— 渲染进程消费皮肤的统一接口。
 * 内置程序化皮肤与外部 PNG 皮肤都实现它，使两者可互换。
 */
export interface SpriteProvider {
  /** 皮肤 id */
  readonly id: string;
  /** 单帧像素尺寸（所有动作一致） */
  readonly frameWidth: number;
  readonly frameHeight: number;
  /**
   * 取某动作的帧集合。
   * 动作缺失时实现方应回退到 'idle'，保证永不返回 null。
   */
  getAction(action: ActionName): ActionFrames;
  /** 该皮肤是否提供了某动作（用于状态机决定是否触发可选动作） */
  hasAction(action: ActionName): boolean;
}
