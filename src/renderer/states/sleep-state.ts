import type { IPetState, PetContext } from './i-pet-state.js';

const SLEEP_MIN_DURATION = 5; // 最少睡 5 秒

/**
 * 睡眠状态: 长时间无操作后进入
 * 宠物趴在原地睡觉, 点击可唤醒
 */
export class SleepState implements IPetState {
  readonly name = 'sleep';
  private timer = 0;
  private sleepDuration: number;

  constructor() {
    this.sleepDuration = SLEEP_MIN_DURATION + Math.random() * 10;
  }

  enter(ctx: PetContext): void {
    this.timer = 0;
    this.sleepDuration = SLEEP_MIN_DURATION + Math.random() * 10;
    ctx.velocity.x = 0;
    ctx.velocity.y = 0;
    // 宠物面朝随机方向
    ctx.facingRight = Math.random() < 0.5;
  }

  update(_ctx: PetContext, dt: number): string | null {
    this.timer += dt;

    // 睡眠至少持续一段时间, 之后可以自然醒来
    if (this.timer >= this.sleepDuration) {
      // 30% 概率自然醒来
      if (Math.random() < 0.3) {
        return 'idle';
      }
    }

    return null;
  }

  exit(_ctx: PetContext): void {
    this.timer = 0;
  }

  getAnimationName(): string {
    return 'sleep';
  }
}
