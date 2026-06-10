import type { ScreenGeometry } from '../shared/types.js';

export interface EnvironmentInfo {
  /** 工作区边界 (排除任务栏) */
  workArea: { x: number; y: number; width: number; height: number };
  /** 任务栏信息 */
  taskbar: { position: string; size: number };
  /** 屏幕物理边界 */
  displayBounds: { width: number; height: number };
}

/** 边缘检测结果 */
export interface EdgeProximity {
  nearLeft: boolean;
  nearRight: boolean;
  nearTop: boolean;
  nearBottom: boolean;
  onTaskbar: boolean;
  /** 到各边的距离 */
  distances: {
    left: number;
    right: number;
    top: number;
    bottom: number;
  };
}

const EDGE_THRESHOLD = 20; // 距离边缘多少像素算"靠近"

/**
 * 窗口/环境感知器
 * 通过 IPC 从主进程获取屏幕信息，计算宠物与边界的空间关系
 */
export class WindowSense {
  private env: EnvironmentInfo | null = null;
  /** 宠物显示尺寸（由 index.ts 注入，随皮肤变化） */
  private petWidth = 128;
  private petHeight = 128;

  /** 设置宠物显示尺寸（缩放后像素） */
  setPetSize(width: number, height: number): void {
    this.petWidth = width;
    this.petHeight = height;
  }

  /** 从主进程加载屏幕几何信息 */
  async refresh(): Promise<EnvironmentInfo> {
    const geo: ScreenGeometry = await window.petAPI.getScreenGeometry();
    this.env = {
      workArea: geo.workArea,
      taskbar: geo.taskbar,
      displayBounds: geo.displayBounds,
    };
    return this.env;
  }

  /** 检测宠物相对屏幕/窗口各边的距离 */
  detectEdges(petX: number, petY: number): EdgeProximity {
    if (!this.env) {
      return this.emptyProximity();
    }

    const { workArea } = this.env;
    const distances = {
      left: petX - workArea.x,
      right: workArea.x + workArea.width - (petX + this.petWidth),
      top: petY - workArea.y,
      bottom: workArea.y + workArea.height - (petY + this.petHeight),
    };

    return {
      nearLeft: distances.left <= EDGE_THRESHOLD,
      nearRight: distances.right <= EDGE_THRESHOLD,
      nearTop: distances.top <= EDGE_THRESHOLD,
      nearBottom: distances.bottom <= EDGE_THRESHOLD,
      onTaskbar: distances.bottom <= EDGE_THRESHOLD && this.env.taskbar.size > 0,
      distances,
    };
  }

  /** 将宠物约束在工作区内 */
  clampToWorkArea(petX: number, petY: number): { x: number; y: number } {
    if (!this.env) return { x: petX, y: petY };

    const { workArea } = this.env;
    return {
      x: Math.max(workArea.x, Math.min(petX, workArea.x + workArea.width - this.petWidth)),
      y: Math.max(workArea.y, Math.min(petY, workArea.y + workArea.height - this.petHeight)),
    };
  }

  /** 获取地面 Y 坐标 (工作区底部 - 宠物高度) */
  getGroundY(): number {
    if (!this.env) return 0;
    return this.env.workArea.y + this.env.workArea.height - this.petHeight;
  }

  private emptyProximity(): EdgeProximity {
    return {
      nearLeft: false,
      nearRight: false,
      nearTop: false,
      nearBottom: false,
      onTaskbar: false,
      distances: { left: 999, right: 999, top: 999, bottom: 999 },
    };
  }
}
