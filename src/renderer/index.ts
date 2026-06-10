import { SkinManager } from './sprite-loader.js';
import { BuiltinSkinProvider } from './builtin-skin.js';
import { Animator } from './animator.js';
import { StateMachine } from './states/state-machine.js';
import { IdleState } from './states/idle-state.js';
import { WalkState } from './states/walk-state.js';
import { DraggedState } from './states/dragged-state.js';
import { FallState } from './states/fall-state.js';
import { ClimbState } from './states/climb-state.js';
import { SleepState } from './states/sleep-state.js';
import { SitState } from './states/sit-state.js';
import { GroomState } from './states/groom-state.js';
import { HappyState } from './states/happy-state.js';
import { StretchState } from './states/stretch-state.js';
import { InteractionManager } from './interaction.js';
import { WindowSense } from './window-sense.js';
import type { PetContext } from './states/i-pet-state.js';
import type { ScreenGeometry, SkinDescriptor } from '../shared/types.js';

// ──── 类型声明 (preload API) ────
declare global {
  interface Window {
    petAPI: {
      getScreenGeometry: () => Promise<ScreenGeometry>;
      setIgnoreMouse: (ignore: boolean) => Promise<void>;
      listSkins: () => Promise<Array<{ id: string; name: string; builtin: boolean }>>;
      getSkin: (id: string) => Promise<SkinDescriptor>;
      getSetting: (key: string) => Promise<unknown>;
      setSetting: (key: string, value: unknown) => Promise<void>;
      onSkinChange: (cb: (id: string) => void) => void;
    };
  }
}

// ──── Canvas 初始化 ────
const canvas = document.getElementById('pet-canvas') as HTMLCanvasElement;
const ctx = canvas.getContext('2d')!;

const SCALE = 2; // 64x64 → 128x128
let screenWidth = window.innerWidth;
let screenHeight = window.innerHeight;

function resizeCanvas(): void {
  screenWidth = window.innerWidth;
  screenHeight = window.innerHeight;
  canvas.width = screenWidth;
  canvas.height = screenHeight;
}
resizeCanvas();
window.addEventListener('resize', resizeCanvas);

// ──── 窗口感知 ────
const windowSense = new WindowSense();

// ──── 皮肤管理 & 动画 ────
const builtin = new BuiltinSkinProvider();
builtin.preloadAll();
const skinManager = new SkinManager(builtin);
const animator = new Animator();

const frameSize = skinManager.getFrameSize();
const displayWidth = frameSize.width * SCALE;
const displayHeight = frameSize.height * SCALE;
windowSense.setPetSize(displayWidth, displayHeight);

// ──── 状态机 ────
const walkState = new WalkState();
walkState.setWindowSense(windowSense);

const stateMachine = new StateMachine('idle');
stateMachine.register(new IdleState());
stateMachine.register(walkState);
stateMachine.register(new DraggedState());
stateMachine.register(new FallState());
stateMachine.register(new ClimbState());
stateMachine.register(new SleepState());
stateMachine.register(new SitState());
stateMachine.register(new GroomState());
stateMachine.register(new HappyState());
stateMachine.register(new StretchState());

// ──── 宠物上下文 ────
const petCtx: PetContext = {
  position: { x: screenWidth / 2 - displayWidth / 2, y: screenHeight - displayHeight - 80 },
  velocity: { x: 0, y: 0 },
  screenWidth,
  screenHeight,
  displayWidth,
  displayHeight,
  facingRight: true,
  isDragging: false,
  isGrounded: true,
  lastInteractionTime: performance.now(),
};

stateMachine.start(petCtx);

// ──── 交互管理器 ────
const interaction = new InteractionManager(petCtx, animator, stateMachine, SCALE);
interaction.startPolling();

// ──── 首帧动画 ────
animator.play(skinManager.getAction('idle'));

// ──── 应用已保存的皮肤 ────
(async () => {
  try {
    const savedId = (await window.petAPI.getSetting('skinId')) as string | undefined;
    if (savedId && savedId !== skinManager.getCurrentSkinId()) {
      await switchSkin(savedId);
    }
  } catch (err) {
    console.warn('Failed to load saved skin:', err);
  }
})();

// ──── 监听托盘的皮肤切换请求 ────
window.petAPI.onSkinChange((id) => { void switchSkin(id); });

/** 切换皮肤：加载失败时回退到内置皮肤 */
async function switchSkin(id: string): Promise<void> {
  try {
    const desc = await window.petAPI.getSkin(id);
    await skinManager.applySkin(desc);
  } catch (err) {
    console.error(`Skin '${id}' failed to load, falling back to builtin:`, err);
    const fallback = new BuiltinSkinProvider();
    fallback.preloadAll();
    await skinManager.applySkin({ id: 'builtin-whitepink', name: 'builtin', builtin: true, manifest: null, sheetDataUrl: null });
  }

  // 更新显示尺寸
  const size = skinManager.getFrameSize();
  petCtx.displayWidth = size.width * SCALE;
  petCtx.displayHeight = size.height * SCALE;
  windowSense.setPetSize(petCtx.displayWidth, petCtx.displayHeight);
  interaction.setFrameSize(size.width, size.height);
}

// ──── 异步初始化窗口感知 ────
windowSense.refresh().then(() => {
  petCtx.position.y = windowSense.getGroundY();
  setInterval(() => windowSense.refresh(), 3000);
});

// ──── 精灵绘制（最近邻放大，支持水平翻转） ────
function renderSprite(
  draw: { source: CanvasImageSource; sx: number; sy: number; sw: number; sh: number },
  x: number, y: number
): void {
  ctx.imageSmoothingEnabled = false;
  const dw = draw.sw * SCALE;
  const dh = draw.sh * SCALE;

  if (!petCtx.facingRight) {
    ctx.save();
    ctx.translate(Math.round(x) + dw, Math.round(y));
    ctx.scale(-1, 1);
    ctx.drawImage(draw.source, draw.sx, draw.sy, draw.sw, draw.sh, 0, 0, dw, dh);
    ctx.restore();
  } else {
    ctx.drawImage(draw.source, draw.sx, draw.sy, draw.sw, draw.sh, Math.round(x), Math.round(y), dw, dh);
  }
}

// ──── 游戏循环 ────
let lastTime = performance.now();

function gameLoop(timestamp: number): void {
  const dt = Math.min((timestamp - lastTime) / 1000, 0.1);
  lastTime = timestamp;
  update(dt);
  render();
  requestAnimationFrame(gameLoop);
}

function update(dt: number): void {
  petCtx.screenWidth = screenWidth;
  petCtx.screenHeight = screenHeight;

  stateMachine.update(petCtx, dt);

  const animName = stateMachine.getCurrentAnimationName();
  animator.play(skinManager.getAction(animName as never));
  animator.update(dt);
}

function render(): void {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  const draw = animator.getCurrentDraw();
  if (draw) renderSprite(draw, petCtx.position.x, petCtx.position.y);
}

// ──── 启动 ────
requestAnimationFrame(gameLoop);
