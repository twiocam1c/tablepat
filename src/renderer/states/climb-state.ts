import type { IPetState, PetContext } from './i-pet-state.js';

const CLIMB_SPEED = 40; // 像素/秒 (攀爬比行走慢)

/**
 * 攀爬状态: 宠物在屏幕边缘或窗口顶部攀爬移动
 * 此状态由 WalkState 在检测到边缘时触发
 */
export class ClimbState implements IPetState {
  readonly name = 'climb';
  private timer = 0;
  private readonly climbDuration: number;
  private climbDirection: 'up' | 'down' | 'left' | 'right' = 'up';

  constructor() {
    this.climbDuration = 1.5 + Math.random() * 1.5; // 1.5~3秒
  }

  enter(ctx: PetContext): void {
    this.timer = 0;

    // 根据当前位置决定攀爬方向
    const margin = 32;
    const petWidth = ctx.displayWidth;
    if (ctx.position.x <= margin) {
      this.climbDirection = Math.random() < 0.7 ? 'up' : 'down';
    } else if (ctx.position.x >= ctx.screenWidth - margin - petWidth) {
      this.climbDirection = Math.random() < 0.7 ? 'up' : 'down';
    } else {
      this.climbDirection = Math.random() < 0.5 ? 'up' : 'down';
    }

    ctx.velocity.x = 0;
    ctx.velocity.y = 0;
  }

  update(ctx: PetContext, dt: number): string | null {
    this.timer += dt;

    // 沿 Y 轴移动
    const margin = 32;
    switch (this.climbDirection) {
      case 'up':
        ctx.velocity.y = -CLIMB_SPEED;
        break;
      case 'down':
        ctx.velocity.y = CLIMB_SPEED;
        break;
      case 'left':
        ctx.velocity.x = -CLIMB_SPEED;
        break;
      case 'right':
        ctx.velocity.x = CLIMB_SPEED;
        break;
    }

    ctx.position.x += ctx.velocity.x * dt;
    ctx.position.y += ctx.velocity.y * dt;

    // 边界限制
    const minY = margin;
    const maxY = ctx.screenHeight - ctx.displayHeight - margin;
    if (ctx.position.y <= minY) {
      ctx.position.y = minY;
      this.climbDirection = 'down';
    } else if (ctx.position.y >= maxY) {
      ctx.position.y = maxY;
      this.climbDirection = 'up';
    }

    if (ctx.position.x <= margin) {
      ctx.position.x = margin;
      this.climbDirection = Math.random() < 0.5 ? 'up' : 'down';
    } else if (ctx.position.x >= ctx.screenWidth - margin - ctx.displayWidth) {
      ctx.position.x = ctx.screenWidth - margin - ctx.displayWidth;
      this.climbDirection = Math.random() < 0.5 ? 'up' : 'down';
    }

    // 时间到
    if (this.timer >= this.climbDuration) {
      return 'idle';
    }

    return null;
  }

  exit(ctx: PetContext): void {
    ctx.velocity.x = 0;
    ctx.velocity.y = 0;
  }

  getAnimationName(): string {
    return 'walk'; // 复用走路动画
  }
}
