import type { IPetState, PetContext } from './i-pet-state.js';

/**
 * 伸懒腰状态: 播放一次伸展动画（非循环）后回到 idle。
 * 时长按动画帧数 / 帧率估算（6 帧 @ 7fps ≈ 0.86s），留少量余量。
 */
export class StretchState implements IPetState {
  readonly name = 'stretch';
  private timer = 0;
  private readonly duration = 1.1;

  enter(ctx: PetContext): void {
    this.timer = 0;
    ctx.velocity.x = 0;
    ctx.velocity.y = 0;
  }

  update(_ctx: PetContext, dt: number): string | null {
    this.timer += dt;
    if (this.timer >= this.duration) return 'idle';
    return null;
  }

  exit(_ctx: PetContext): void {
    this.timer = 0;
  }

  getAnimationName(): string {
    return 'stretch';
  }
}
