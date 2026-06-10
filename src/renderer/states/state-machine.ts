import type { IPetState, PetContext } from './i-pet-state.js';

/** 有限状态机 */
export class StateMachine {
  private states = new Map<string, IPetState>();
  private currentState: IPetState | null = null;
  private initialStateName: string;

  constructor(initialState: string) {
    this.initialStateName = initialState;
  }

  /** 注册状态 */
  register(state: IPetState): void {
    this.states.set(state.name, state);
  }

  /** 启动状态机 */
  start(ctx: PetContext): void {
    const initial = this.states.get(this.initialStateName);
    if (!initial) {
      throw new Error(`Initial state '${this.initialStateName}' not registered`);
    }
    this.currentState = initial;
    this.currentState.enter(ctx);
  }

  /** 每帧更新 */
  update(ctx: PetContext, dt: number): void {
    if (!this.currentState) return;

    const nextStateName = this.currentState.update(ctx, dt);

    if (nextStateName && nextStateName !== this.currentState.name) {
      this.transition(ctx, nextStateName);
    }
  }

  /** 强制切换到指定状态 */
  transition(ctx: PetContext, newStateName: string): void {
    const newState = this.states.get(newStateName);
    if (!newState) {
      console.warn(`Unknown state: ${newStateName}`);
      return;
    }

    if (this.currentState) {
      this.currentState.exit(ctx);
    }

    this.currentState = newState;
    this.currentState.enter(ctx);
  }

  /** 获取当前状态名 */
  getCurrentStateName(): string {
    return this.currentState?.name ?? this.initialStateName;
  }

  /** 获取当前动画名称 */
  getCurrentAnimationName(): string {
    return this.currentState?.getAnimationName() ?? 'idle';
  }
}
