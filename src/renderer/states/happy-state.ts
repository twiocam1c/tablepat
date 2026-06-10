import type { IPetState, PetContext } from './i-pet-state.js';

/**
 * 开心状态: 被点击（非拖拽）时触发，跳动并冒爱心。
 * 播放一次后回到 idle。
 */
export class HappyState implements IPetState {
  readonly name = 'happy';
  private timer = 0;
  private readonly duration = 1.0;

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
    return 'happy';
  }
}
