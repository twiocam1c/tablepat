import type { IPetState, PetContext } from './i-pet-state.js';

/** 舔毛状态: 坐着舔爪洗脸，循环若干次后回到 idle */
export class GroomState implements IPetState {
  readonly name = 'groom';
  private timer = 0;
  private duration = 0;

  enter(ctx: PetContext): void {
    this.timer = 0;
    this.duration = 2.5 + Math.random() * 2.5;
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
    return 'groom';
  }
}
