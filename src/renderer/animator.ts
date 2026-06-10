import type { ActionFrames } from './sprite-provider.js';

/** 帧动画播放器 —— 消费 SpriteProvider 产出的 ActionFrames */
export class Animator {
  private action: ActionFrames | null = null;
  private currentFrame = 0;
  private frameTimer = 0;
  private finished = false;

  /** 切换动作（同一引用不重置） */
  play(action: ActionFrames): void {
    if (this.action !== action) {
      this.action = action;
      this.currentFrame = 0;
      this.frameTimer = 0;
      this.finished = false;
    }
  }

  update(dt: number): void {
    if (!this.action) return;

    const frameCount = this.action.rects.length;
    if (frameCount <= 1) return;

    this.frameTimer += dt;
    const interval = 1 / this.action.fps;

    while (this.frameTimer >= interval) {
      this.frameTimer -= interval;

      if (this.currentFrame + 1 >= frameCount) {
        if (this.action.loop) {
          this.currentFrame = 0;
        } else {
          this.currentFrame = frameCount - 1;
          this.finished = true;
        }
      } else {
        this.currentFrame += 1;
      }
    }
  }

  /** 非循环动作是否已播放到最后一帧 */
  isFinished(): boolean {
    return this.finished;
  }

  /** 当前帧的绘制信息（来源位图 + 裁剪矩形） */
  getCurrentDraw(): { source: CanvasImageSource; sx: number; sy: number; sw: number; sh: number } | null {
    if (!this.action || this.action.rects.length === 0) return null;
    const r = this.action.rects[this.currentFrame];
    return { source: this.action.source, sx: r.sx, sy: r.sy, sw: r.sw, sh: r.sh };
  }

  getFrameSize(): { width: number; height: number } | null {
    if (!this.action) return null;
    return { width: this.action.frameWidth, height: this.action.frameHeight };
  }
}
