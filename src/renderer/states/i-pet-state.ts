import type { Vector2 } from '../../shared/types.js';

/** 状态机上下文 (宠物共享数据) */
export interface PetContext {
  position: Vector2;
  velocity: Vector2;
  screenWidth: number;
  screenHeight: number;
  /** 宠物在屏幕上的显示尺寸（像素，含缩放） */
  displayWidth: number;
  displayHeight: number;
  /** 宠物朝向 (true = 右) */
  facingRight: boolean;
  /** 是否正在被拖拽 */
  isDragging: boolean;
  /** 是否在地面上 */
  isGrounded: boolean;
  /** 上次用户交互的时间戳 (performance.now) */
  lastInteractionTime: number;
}

/** 单个状态的接口 */
export interface IPetState {
  readonly name: string;
  /** 进入状态时调用 */
  enter(ctx: PetContext): void;
  /** 每帧更新, 返回下一个状态名 (或 null 保持当前状态) */
  update(ctx: PetContext, dt: number): string | null;
  /** 退出状态时调用 */
  exit(ctx: PetContext): void;
  /** 关联的动作名称（对应皮肤 manifest 中的动作）。FPS 由皮肤决定。 */
  getAnimationName(): string;
}
