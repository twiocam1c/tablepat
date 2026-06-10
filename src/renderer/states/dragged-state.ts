import type { IPetState, PetContext } from './i-pet-state.js';

/** 拖拽状态: 宠物被鼠标拖拽中, 播放惊讶动画 */
export class DraggedState implements IPetState {
  readonly name = 'dragged';

  enter(ctx: PetContext): void {
    ctx.velocity.x = 0;
    ctx.velocity.y = 0;
    ctx.isDragging = true;
  }

  update(_ctx: PetContext, _dt: number): string | null {
    // 拖拽期间位置由 InteractionManager 直接控制
    // 此状态持续直到鼠标释放 (由 InteractionManager 触发转换)
    return null;
  }

  exit(ctx: PetContext): void {
    ctx.isDragging = false;
  }

  getAnimationName(): string {
    return 'dragged';
  }
}
