/** 宠物状态枚举 */
export enum PetState {
  Idle = 'idle',
  Walk = 'walk',
  Climb = 'climb',
  Dragged = 'dragged',
  Fall = 'fall',
  Sleep = 'sleep',
  Sit = 'sit',
  Groom = 'groom',
  Happy = 'happy',
  Stretch = 'stretch',
}

/**
 * 动作名称 — 桌宠画面的标准动作集合。
 * 皮肤(skin)通过 manifest 为这些动作各提供一段精灵帧。
 * `idle` 是必需动作；其余动作缺失时会回退到 `idle`。
 */
export type ActionName =
  | 'idle'
  | 'walk'
  | 'sleep'
  | 'dragged'
  | 'fall'
  | 'sit'
  | 'groom'
  | 'happy'
  | 'stretch';

/** 必需动作 —— 任何皮肤至少要提供它 */
export const REQUIRED_ACTION: ActionName = 'idle';

/** 全部标准动作（供校验/遍历使用） */
export const ALL_ACTIONS: readonly ActionName[] = [
  'idle', 'walk', 'sleep', 'dragged', 'fall',
  'sit', 'groom', 'happy', 'stretch',
];

/**
 * 单个动作的剪辑定义。
 *
 * 帧布局约定（横向条带，一动作一行）：
 *   第 i 帧位于精灵表的矩形 (col0 + i)*frameWidth , row*frameHeight。
 *   即同一动作的所有帧在同一行内从左到右排列。
 */
export interface ActionClip {
  /** 该动作所在的行号（0 基）。缺省按 manifest.actions 的声明顺序自动分配。 */
  row?: number;
  /** 起始列（0 基），用于多动作共享一行的情况。默认 0。 */
  col?: number;
  /** 帧数量（沿行方向） */
  frames: number;
  /** 播放帧率 */
  fps: number;
  /**
   * 是否循环播放。
   * - true：持续循环（idle / walk / sleep 等持续态）
   * - false：播放一次到最后一帧即视为「完成」，状态机据此切回 idle
   */
  loop: boolean;
}

/**
 * 皮肤清单（Skin Manifest）—— 可更换桌宠外观的标准格式。
 *
 * 一个外部皮肤是一个目录，包含：
 *   - manifest.json （本结构）
 *   - 一张精灵表 PNG（由 `sheet` 指定，相对 manifest 所在目录）
 *
 * 精灵表按「网格」切片：每帧 frameWidth×frameHeight，
 * 每个动作占据若干连续帧（默认整行）。详见 ActionClip 注释。
 */
export interface SkinManifest {
  /** 格式版本，当前为 1 */
  formatVersion: 1;
  /** 皮肤唯一 id（kebab-case），与目录名一致 */
  id: string;
  /** 显示名称 */
  name: string;
  /** 作者（可选） */
  author?: string;
  /** 精灵表文件名，相对于 manifest 所在目录 */
  sheet: string;
  /** 单帧宽度（像素） */
  frameWidth: number;
  /** 单帧高度（像素） */
  frameHeight: number;
  /** 各动作的剪辑定义。`idle` 必填。 */
  actions: Partial<Record<ActionName, ActionClip>>;
}

/**
 * 主进程 → 渲染进程传递的皮肤描述符。
 * 内置程序化皮肤 sheetDataUrl 为 null（渲染进程用代码绘制）。
 */
export interface SkinDescriptor {
  id: string;
  name: string;
  /** true = 内置程序化皮肤；false = 外部 PNG 皮肤 */
  builtin: boolean;
  /** 外部皮肤的 manifest；内置皮肤为 null */
  manifest: SkinManifest | null;
  /** 精灵表内容（data URL）；内置皮肤为 null */
  sheetDataUrl: string | null;
}

/** 屏幕几何信息 (主进程 → 渲染进程) */
export interface ScreenGeometry {
  workArea: { x: number; y: number; width: number; height: number };
  displayBounds: { width: number; height: number };
  taskbar: { position: 'bottom' | 'top' | 'left' | 'right'; size: number };
}

/** 宠物位置 */
export interface Vector2 {
  x: number;
  y: number;
}

/** 窗口感知事件 */
export interface WindowSenseEvent {
  type: 'edge' | 'window_top' | 'taskbar';
  bounds: { x: number; y: number; width: number; height: number };
}
