import type { IPetState, PetContext } from './i-pet-state.js';

/** 坐下状态: 原地坐一会儿，尾巴轻摆，之后回到 idle */
export class SitState implements IPetState {
  readonly name = 'sit';
  private timer = 0;
  private duration = 0;

  enter(ctx: PetContext): void {
    this.timer = 0;
    this.duration = 3 + Math.random() * 4;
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
    return 'sit';
  }
}
