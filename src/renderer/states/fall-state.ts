import type { IPetState, PetContext } from './i-pet-state.js';

const GRAVITY = 500; // 像素/秒²
const MAX_FALL_SPEED = 800;

/** 下落状态: 被拖到空中释放后, 受重力下落直到触地 */
export class FallState implements IPetState {
  readonly name = 'fall';

  enter(ctx: PetContext): void {
    ctx.velocity.y = 0;
    ctx.isGrounded = false;
  }

  update(ctx: PetContext, dt: number): string | null {
    // 重力加速度
    ctx.velocity.y += GRAVITY * dt;
    if (ctx.velocity.y > MAX_FALL_SPEED) {
      ctx.velocity.y = MAX_FALL_SPEED;
    }

    ctx.position.y += ctx.velocity.y * dt;

    // 触地检测
    const bottomMargin = 32;
    const groundY = ctx.screenHeight - ctx.displayHeight - bottomMargin;

    if (ctx.position.y >= groundY) {
      ctx.position.y = groundY;
      ctx.velocity.y = 0;
      ctx.isGrounded = true;
      return 'idle';
    }

    return null;
  }

  exit(ctx: PetContext): void {
    ctx.velocity.y = 0;
  }

  getAnimationName(): string {
    return 'fall';
  }
}
