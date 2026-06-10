import type { IPetState, PetContext } from './i-pet-state.js';

const SLEEP_AFTER_IDLE = 15; // 15秒无互动后进入睡眠

/**
 * 闲置状态: 呼吸动画。
 * 随机切到走路 / 坐下 / 舔毛 / 伸懒腰；长时间无互动则睡觉。
 */
export class IdleState implements IPetState {
  readonly name = 'idle';
  private timer = 0;
  private idleDuration: number;

  constructor() {
    this.idleDuration = 2 + Math.random() * 3;
  }

  enter(_ctx: PetContext): void {
    this.timer = 0;
    this.idleDuration = 2 + Math.random() * 3;
  }

  update(ctx: PetContext, dt: number): string | null {
    this.timer += dt;

    // 长时间无任何互动 → 睡觉
    const timeSinceInteraction = performance.now() - ctx.lastInteractionTime;
    if (timeSinceInteraction >= SLEEP_AFTER_IDLE * 1000) {
      return 'sleep';
    }

    if (this.timer >= this.idleDuration) {
      this.timer = 0;
      // 加权随机挑选下一个行为
      const r = Math.random();
      if (r < 0.45) return 'walk';
      if (r < 0.65) return 'sit';
      if (r < 0.80) return 'stretch';
      if (r < 0.92) return 'groom';
      // 其余概率继续闲置
    }

    return null;
  }

  exit(_ctx: PetContext): void {
    this.timer = 0;
  }

  getAnimationName(): string {
    return 'idle';
  }
}
