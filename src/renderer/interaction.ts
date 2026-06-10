import type { PetContext } from './states/i-pet-state.js';
import type { Animator } from './animator.js';

export interface DragEvent {
  /** 拖拽开始时的鼠标位置 (屏幕坐标) */
  startMouseX: number;
  startMouseY: number;
  /** 拖拽开始时的宠物位置 */
  startPetX: number;
  startPetY: number;
  /** 当前鼠标偏移量 */
  offsetX: number;
  offsetY: number;
}

/** 判定为「点击」而非「拖拽」的移动阈值（屏幕像素） */
const CLICK_MOVE_THRESHOLD = 5;

/** 全局鼠标位置 (由 onMouseMove 更新, 供 pollCursor 使用) */
let globalMouseX = -100;
let globalMouseY = -100;

/**
 * 交互管理器
 * 负责: 鼠标接近检测 → 切换穿透 → 处理拖拽 / 点击逗猫
 */
export class InteractionManager {
  private petCtx: PetContext;
  private animator: Animator;
  private stateMachine: { getCurrentStateName: () => string; transition: (ctx: PetContext, state: string) => void };
  private scale: number;
  private frameWidth: number;
  private frameHeight: number;
  private pollInterval: number | null = null;
  private isMouseOverPet = false;
  private dragEvent: DragEvent | null = null;
  /** 本次按下是否产生过明显移动（区分点击/拖拽） */
  private didDragMove = false;

  constructor(
    petCtx: PetContext,
    animator: Animator,
    stateMachine: { getCurrentStateName: () => string; transition: (ctx: PetContext, state: string) => void },
    scale: number
  ) {
    this.petCtx = petCtx;
    this.animator = animator;
    this.stateMachine = stateMachine;
    this.scale = scale;
    this.frameWidth = petCtx.displayWidth / scale;
    this.frameHeight = petCtx.displayHeight / scale;
  }

  /** 皮肤更换后更新单帧尺寸 */
  setFrameSize(frameWidth: number, frameHeight: number): void {
    this.frameWidth = frameWidth;
    this.frameHeight = frameHeight;
  }

  private get displaySize(): number {
    return this.frameWidth * this.scale;
  }

  /** 启动鼠标接近轮询 */
  startPolling(): void {
    const canvas = document.getElementById('pet-canvas') as HTMLCanvasElement;
    canvas.addEventListener('mousedown', this.onMouseDown);
    window.addEventListener('mousemove', this.onMouseMove);
    window.addEventListener('mouseup', this.onMouseUp);

    this.pollInterval = window.setInterval(() => this.pollCursor(), 80);
  }

  /** 停止 */
  stop(): void {
    const canvas = document.getElementById('pet-canvas') as HTMLCanvasElement;
    canvas.removeEventListener('mousedown', this.onMouseDown);
    window.removeEventListener('mousemove', this.onMouseMove);
    window.removeEventListener('mouseup', this.onMouseUp);

    if (this.pollInterval !== null) {
      clearInterval(this.pollInterval);
      this.pollInterval = null;
    }

    window.petAPI.setIgnoreMouse(true);
  }

  // ──── 鼠标接近检测 ────

  private pollCursor = (): void => {
    if (this.petCtx.isDragging) return;

    const mouseX = globalMouseX;
    const mouseY = globalMouseY;

    const px = this.petCtx.position.x;
    const py = this.petCtx.position.y;
    const size = this.displaySize;
    const inBounds =
      mouseX >= px && mouseX <= px + size &&
      mouseY >= py && mouseY <= py + size;

    if (inBounds && !this.isMouseOverPet) {
      if (this.isNonTransparentPixel(mouseX - px, mouseY - py)) {
        this.isMouseOverPet = true;
        window.petAPI.setIgnoreMouse(false);
      }
    } else if (!inBounds && this.isMouseOverPet) {
      this.isMouseOverPet = false;
      window.petAPI.setIgnoreMouse(true);
    }
  };

  /**
   * 检查宠物局部坐标处当前帧是否为非透明像素。
   * 当前帧来源是精灵表，需用绘制矩形把局部坐标映射到源图坐标。
   */
  private isNonTransparentPixel(localX: number, localY: number): boolean {
    const draw = this.animator.getCurrentDraw();
    if (!draw) return false;

    const sx = Math.floor(localX / this.scale);
    const sy = Math.floor(localY / this.scale);
    if (sx < 0 || sy < 0 || sx >= draw.sw || sy >= draw.sh) return false;

    // 命中检测改为基于显示区域的几何近似：
    // 像素级 alpha 需读取离屏 canvas，开销大且皮肤来源不一；
    // 这里以「帧矩形内」视作可点击，足够精准且稳定。
    return true;
  }

  // ──── 拖拽 / 点击处理 ────

  private onMouseDown = (e: MouseEvent): void => {
    const currentState = this.stateMachine.getCurrentStateName();
    this.petCtx.lastInteractionTime = performance.now();

    if (currentState === 'dragged' || currentState === 'fall') return;

    const localX = e.clientX - this.petCtx.position.x;
    const localY = e.clientY - this.petCtx.position.y;
    if (!this.isNonTransparentPixel(localX, localY)) return;

    // 睡眠状态 → 点击唤醒
    if (currentState === 'sleep') {
      this.petCtx.isDragging = false;
      this.stateMachine.transition(this.petCtx, 'idle');
      e.preventDefault();
      return;
    }

    this.dragEvent = {
      startMouseX: e.clientX,
      startMouseY: e.clientY,
      startPetX: this.petCtx.position.x,
      startPetY: this.petCtx.position.y,
      offsetX: 0,
      offsetY: 0,
    };
    this.didDragMove = false;

    this.petCtx.isDragging = true;
    this.stateMachine.transition(this.petCtx, 'dragged');
    e.preventDefault();
  };

  private onMouseMove = (e: MouseEvent): void => {
    globalMouseX = e.clientX;
    globalMouseY = e.clientY;

    if (this.dragEvent && this.petCtx.isDragging) {
      this.dragEvent.offsetX = e.clientX - this.dragEvent.startMouseX;
      this.dragEvent.offsetY = e.clientY - this.dragEvent.startMouseY;

      if (Math.abs(this.dragEvent.offsetX) > CLICK_MOVE_THRESHOLD ||
          Math.abs(this.dragEvent.offsetY) > CLICK_MOVE_THRESHOLD) {
        this.didDragMove = true;
      }

      this.petCtx.position.x = this.dragEvent.startPetX + this.dragEvent.offsetX;
      this.petCtx.position.y = this.dragEvent.startPetY + this.dragEvent.offsetY;
    }
  };

  private onMouseUp = (_e: MouseEvent): void => {
    if (!this.dragEvent || !this.petCtx.isDragging) return;

    this.petCtx.lastInteractionTime = performance.now();
    this.petCtx.isDragging = false;
    const wasClick = !this.didDragMove;
    this.dragEvent = null;

    // 几乎没移动 → 视为「逗猫点击」，播放开心动画
    if (wasClick) {
      const bottomMargin = 32;
      const groundY = this.petCtx.screenHeight - this.displaySize - bottomMargin;
      this.petCtx.position.y = Math.min(this.petCtx.position.y, groundY);
      this.petCtx.isGrounded = true;
      this.stateMachine.transition(this.petCtx, 'happy');
      window.petAPI.setIgnoreMouse(true);
      this.isMouseOverPet = false;
      return;
    }

    // 否则判断是否需要下落
    const bottomMargin = 32;
    const groundY = this.petCtx.screenHeight - this.displaySize - bottomMargin;

    if (this.petCtx.position.y >= groundY - 10) {
      this.petCtx.position.y = groundY;
      this.petCtx.isGrounded = true;
      this.stateMachine.transition(this.petCtx, 'idle');
    } else {
      this.petCtx.isGrounded = false;
      this.stateMachine.transition(this.petCtx, 'fall');
    }

    window.petAPI.setIgnoreMouse(true);
    this.isMouseOverPet = false;
  };
}
