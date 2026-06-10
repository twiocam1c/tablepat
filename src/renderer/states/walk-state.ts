import type { IPetState, PetContext } from './i-pet-state.js';
import type { WindowSense } from '../window-sense.js';

const WALK_SPEED = 60;

/** 行走状态: 沿随机方向移动, 边界反弹或触发攀爬 */
export class WalkState implements IPetState {
  readonly name = 'walk';
  private timer = 0;
  private readonly walkDuration: number;
  private direction: number = 1;
  private windowSense: WindowSense | null = null;

  constructor() {
    this.walkDuration = 2 + Math.random() * 2;
  }

  /** 注入窗口感知器 (由 index.ts 设置) */
  setWindowSense(ws: WindowSense): void {
    this.windowSense = ws;
  }

  enter(ctx: PetContext): void {
    this.timer = 0;
    this.direction = Math.random() < 0.5 ? 1 : -1;
    ctx.facingRight = this.direction > 0;
    ctx.velocity.x = WALK_SPEED * this.direction;

    // 确保宠物在地面上 (行走从地面开始)
    if (!ctx.isGrounded && !ctx.isDragging) {
      const groundY = this.windowSense?.getGroundY();
      if (groundY && ctx.position.y >= groundY - 120) {
        ctx.position.y = groundY;
        ctx.isGrounded = true;
      }
    }
  }

  update(ctx: PetContext, dt: number): string | null {
    this.timer += dt;

    // 移动
    ctx.position.x += ctx.velocity.x * dt;

    // 边界处理
    const margin = 12;
    const petWidth = ctx.displayWidth;

    if (ctx.position.x <= margin) {
      ctx.position.x = margin;

      // 30% 概率攀爬边缘
      if (Math.random() < 0.3) {
        return 'climb';
      }

      this.direction = 1;
      ctx.facingRight = true;
      ctx.velocity.x = WALK_SPEED;
    } else if (ctx.position.x >= ctx.screenWidth - margin - petWidth) {
      ctx.position.x = ctx.screenWidth - margin - petWidth;

      if (Math.random() < 0.3) {
        return 'climb';
      }

      this.direction = -1;
      ctx.facingRight = false;
      ctx.velocity.x = -WALK_SPEED;
    }

    // 确保不走出工作区
    if (this.windowSense) {
      const clamped = this.windowSense.clampToWorkArea(ctx.position.x, ctx.position.y);
      ctx.position.x = clamped.x;
      ctx.position.y = clamped.y;
    }

    // 时间到
    if (this.timer >= this.walkDuration) {
      return 'idle';
    }

    return null;
  }

  exit(ctx: PetContext): void {
    ctx.velocity.x = 0;
    this.timer = 0;
  }

  getAnimationName(): string {
    return 'walk';
  }
}
