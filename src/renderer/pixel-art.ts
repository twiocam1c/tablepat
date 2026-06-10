/**
 * 程序化生成「白粉小猫」精灵 —— 内置默认皮肤。
 *
 * 本模块是「纯数据」的（不依赖 DOM/Canvas），输出 64×64 的颜色网格，
 * 因此既能在渲染进程中被栅格化，也能在 Node 脚本中用于生成外部皮肤 PNG。
 *
 * 画风：8-bit、可爱、白色为主、粉色点缀（耳朵内侧 / 鼻子 / 腮红 / 肉垫）。
 */

import type { ActionName } from '../shared/types.js';

/** 单帧像素边长 */
export const FRAME_SIZE = 64;

/** 调色板 —— 白粉小猫 */
export const PALETTE = {
  outline:   [78, 64, 82, 255],     // 柔和深紫，作整体描边
  white:     [255, 252, 250, 255],  // 主体白
  shadow:    [234, 220, 230, 255],  // 体表阴影（淡粉灰）
  shadow2:   [214, 196, 212, 255],  // 更深阴影
  pink:      [248, 178, 196, 255],  // 耳内 / 鼻
  pinkDark:  [230, 138, 162, 255],  // 肉垫 / 鼻底
  blush:     [250, 196, 206, 255],  // 腮红
  eye:       [86, 66, 90, 255],     // 眼睛主色
  eyeShine:  [255, 255, 255, 255],  // 眼睛高光
  heart:     [249, 116, 146, 255],  // 爱心
  heartLite: [255, 176, 196, 255],  // 爱心高光
  tongue:    [244, 150, 170, 255],  // 舌头
  zzz:       [176, 158, 188, 255],  // Zzz 气泡
  transparent: [0, 0, 0, 0],
} as const;

export type ColorKey = keyof typeof PALETTE;
export type Grid = (ColorKey | null)[][];

/** 表情类型 */
type Expression = 'open' | 'blink' | 'happyClosed' | 'sleepClosed' | 'surprised';

/** 绘制参数 */
interface DrawOptions {
  pose: 'stand' | 'walk' | 'sit' | 'sleep' | 'dragged' | 'fall' | 'groom' | 'happy' | 'stretch';
  breath?: number;
  bounce?: number;
  blink?: boolean;
  legPhase?: number;
  tailPhase?: number;
  groomPhase?: number;   // 0..5 舔毛时爪子上下
  stretchPhase?: number; // 0..5 伸懒腰幅度
  heartFrame?: number;
  zzzFrame?: number;
  swing?: number;        // 被拖拽 / 下落时四肢摆动
}

/** 动作时序表（帧数 / 帧率 / 是否循环） */
export const ACTION_TIMING: Record<ActionName, { frames: number; fps: number; loop: boolean }> = {
  idle:    { frames: 4, fps: 6,  loop: true },
  walk:    { frames: 6, fps: 10, loop: true },
  sleep:   { frames: 4, fps: 3,  loop: true },
  dragged: { frames: 4, fps: 6,  loop: true },
  fall:    { frames: 2, fps: 8,  loop: true },
  sit:     { frames: 4, fps: 4,  loop: true },
  groom:   { frames: 6, fps: 8,  loop: true },
  happy:   { frames: 6, fps: 10, loop: false },
  stretch: { frames: 6, fps: 7,  loop: false },
};

// ──────────── 像素绘制基元 ────────────

function px(grid: Grid, x: number, y: number, c: ColorKey): void {
  const xi = Math.round(x), yi = Math.round(y);
  if (yi >= 0 && yi < FRAME_SIZE && xi >= 0 && xi < FRAME_SIZE) grid[yi][xi] = c;
}

function rect(grid: Grid, x: number, y: number, w: number, h: number, c: ColorKey): void {
  for (let dy = 0; dy < h; dy++) for (let dx = 0; dx < w; dx++) px(grid, x + dx, y + dy, c);
}

/** 实心椭圆（中心 cx,cy，半径 rx,ry） */
function ellipse(grid: Grid, cx: number, cy: number, rx: number, ry: number, c: ColorKey): void {
  for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
    for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
      const nx = (x - cx) / rx, ny = (y - cy) / ry;
      if (nx * nx + ny * ny <= 1) px(grid, x, y, c);
    }
  }
}

/** 实心三角形（三顶点），用于耳朵 */
function triangle(
  grid: Grid,
  ax: number, ay: number, bx: number, by: number, cx: number, cy: number,
  c: ColorKey
): void {
  const minX = Math.floor(Math.min(ax, bx, cx)), maxX = Math.ceil(Math.max(ax, bx, cx));
  const minY = Math.floor(Math.min(ay, by, cy)), maxY = Math.ceil(Math.max(ay, by, cy));
  const sign = (px1: number, py1: number, px2: number, py2: number, px3: number, py3: number) =>
    (px1 - px3) * (py2 - py3) - (px2 - px3) * (py1 - py3);
  for (let y = minY; y <= maxY; y++) {
    for (let x = minX; x <= maxX; x++) {
      const d1 = sign(x, y, ax, ay, bx, by);
      const d2 = sign(x, y, bx, by, cx, cy);
      const d3 = sign(x, y, cx, cy, ax, ay);
      const hasNeg = d1 < 0 || d2 < 0 || d3 < 0;
      const hasPos = d1 > 0 || d2 > 0 || d3 > 0;
      if (!(hasNeg && hasPos)) px(grid, x, y, c);
    }
  }
}

/** 是否为「身体色」（参与描边/阴影判定的不透明体表颜色） */
function isBodyFill(c: ColorKey | null): boolean {
  return c !== null && c !== 'outline' && c !== 'transparent';
}

/**
 * 自动描边：在所有身体像素的外缘补 outline。
 * 让任意姿态都获得统一的 8-bit 黑边轮廓，无需手工逐像素勾线。
 */
function autoOutline(grid: Grid): void {
  const additions: Array<[number, number]> = [];
  for (let y = 0; y < FRAME_SIZE; y++) {
    for (let x = 0; x < FRAME_SIZE; x++) {
      if (grid[y][x] !== null) continue;
      // 4 邻域存在身体色 → 该空像素变描边
      const n =
        (y > 0 && isBodyFill(grid[y - 1][x])) ||
        (y < FRAME_SIZE - 1 && isBodyFill(grid[y + 1][x])) ||
        (x > 0 && isBodyFill(grid[y][x - 1])) ||
        (x < FRAME_SIZE - 1 && isBodyFill(grid[y][x + 1]));
      if (n) additions.push([x, y]);
    }
  }
  for (const [x, y] of additions) grid[y][x] = 'outline';
}

/** 软阴影：体表下半部叠一层淡阴影，制造体积感 */
function applyShading(grid: Grid, centerY: number): void {
  for (let y = 0; y < FRAME_SIZE; y++) {
    for (let x = 0; x < FRAME_SIZE; x++) {
      if (grid[y][x] !== 'white') continue;
      // 右下方向的体表转为阴影色（保留主受光面为纯白）
      if (y > centerY + 6 && (x + y) % 2 === 0) grid[y][x] = 'shadow';
    }
  }
}

// ──────────── 头部 / 面部 ────────────

interface HeadOptions {
  cx: number;
  cy: number;
  expr: Expression;
  tilt?: number;     // 头部左右偏移（伸懒腰 / 舔毛时）
  blush?: boolean;
  tongue?: boolean;
}

/** 画头（含耳朵、脸、五官） */
function drawHead(grid: Grid, o: HeadOptions): void {
  const { cx, cy } = o;

  // 耳朵（外白 + 内粉），三角形
  triangle(grid, cx - 11, cy - 6, cx - 16, cy - 18, cx - 4, cy - 11, 'white');
  triangle(grid, cx + 11, cy - 6, cx + 16, cy - 18, cx + 4, cy - 11, 'white');
  triangle(grid, cx - 10, cy - 8, cx - 13, cy - 15, cx - 6, cy - 11, 'pink');
  triangle(grid, cx + 10, cy - 8, cx + 13, cy - 15, cx + 6, cy - 11, 'pink');

  // 头部主体（略扁圆）
  ellipse(grid, cx, cy, 13, 11, 'white');

  // 腮红
  if (o.blush) {
    ellipse(grid, cx - 9, cy + 3, 2.4, 1.6, 'blush');
    ellipse(grid, cx + 9, cy + 3, 2.4, 1.6, 'blush');
  }

  drawFace(grid, cx, cy, o.expr, o.tongue ?? false);
}

/** 画五官 */
function drawFace(grid: Grid, cx: number, cy: number, expr: Expression, tongue: boolean): void {
  const eyeY = cy - 1;
  const lx = cx - 5, rx = cx + 5;

  switch (expr) {
    case 'open':
      drawEyeOpen(grid, lx, eyeY);
      drawEyeOpen(grid, rx, eyeY);
      break;
    case 'surprised':
      drawEyeOpen(grid, lx, eyeY - 1, true);
      drawEyeOpen(grid, rx, eyeY - 1, true);
      break;
    case 'blink':
      drawEyeLine(grid, lx, eyeY);
      drawEyeLine(grid, rx, eyeY);
      break;
    case 'happyClosed':
      drawEyeHappy(grid, lx, eyeY);
      drawEyeHappy(grid, rx, eyeY);
      break;
    case 'sleepClosed':
      drawEyeLine(grid, lx, eyeY + 1);
      drawEyeLine(grid, rx, eyeY + 1);
      break;
  }

  // 鼻子（倒三角粉）
  px(grid, cx, cy + 3, 'pinkDark');
  px(grid, cx - 1, cy + 2, 'pink'); px(grid, cx, cy + 2, 'pink'); px(grid, cx + 1, cy + 2, 'pink');

  // 嘴（ω 形）
  px(grid, cx - 2, cy + 4, 'outline'); px(grid, cx - 1, cy + 5, 'outline');
  px(grid, cx + 1, cy + 5, 'outline'); px(grid, cx + 2, cy + 4, 'outline');
  px(grid, cx, cy + 4, 'outline');

  if (tongue) {
    rect(grid, cx - 1, cy + 5, 2, 2, 'tongue');
  }

  // 胡须
  px(grid, cx - 14, cy + 1, 'shadow2'); px(grid, cx - 15, cy + 2, 'shadow2');
  px(grid, cx - 14, cy + 4, 'shadow2');
  px(grid, cx + 14, cy + 1, 'shadow2'); px(grid, cx + 15, cy + 2, 'shadow2');
  px(grid, cx + 14, cy + 4, 'shadow2');
}

function drawEyeOpen(grid: Grid, x: number, y: number, big = false): void {
  const ry = big ? 3 : 2.4;
  ellipse(grid, x, y, 2, ry, 'eye');
  px(grid, x + 1, y - 1, 'eyeShine');
  px(grid, x, y - 1, 'eyeShine');
}

function drawEyeLine(grid: Grid, x: number, y: number): void {
  px(grid, x - 1, y, 'outline'); px(grid, x, y, 'outline'); px(grid, x + 1, y, 'outline');
}

/** 开心眯眼 ^ ^ */
function drawEyeHappy(grid: Grid, x: number, y: number): void {
  px(grid, x - 2, y, 'eye'); px(grid, x - 1, y - 1, 'eye');
  px(grid, x, y - 2, 'eye');
  px(grid, x + 1, y - 1, 'eye'); px(grid, x + 2, y, 'eye');
}

// ──────────── 身体 / 四肢 / 尾巴 ────────────

/** 站立 / 行走身体 */
function drawStandBody(grid: Grid, opts: DrawOptions): void {
  const breath = opts.breath ?? 0;
  const bounce = opts.bounce ?? 0;
  const baseY = 40 - bounce;

  // 躯干
  ellipse(grid, 32, baseY, 11, 9 + breath, 'white');
  // 前胸亮块
  ellipse(grid, 32, baseY + 2, 6, 5, 'white');

  // 四条腿
  const lp = opts.legPhase ?? -1;
  const legs = [22, 28, 36, 42];
  legs.forEach((lx, i) => {
    let lift = 0;
    if (lp >= 0) {
      // 对角步态：腿 0/3 与 1/2 交替抬起
      const group = i === 0 || i === 3 ? 0 : 1;
      lift = (lp % 2 === group) ? 2 : 0;
    }
    rect(grid, lx, baseY + 7 - lift, 3, 5, 'white');
    rect(grid, lx, baseY + 11 - lift, 3, 1, 'pinkDark'); // 肉垫
  });

  // 尾巴（随相位摆动）
  drawTail(grid, 43, baseY - 2, opts.tailPhase ?? 0);
}

/** 坐姿身体 */
function drawSitBody(grid: Grid, opts: DrawOptions): void {
  const breath = opts.breath ?? 0;
  // 下半身较宽，呈梯形坐姿
  ellipse(grid, 32, 46, 12, 8 + breath, 'white');
  rect(grid, 22, 46, 20, 8, 'white');
  ellipse(grid, 32, 38, 10, 8 + breath, 'white');

  // 前爪并拢
  rect(grid, 28, 48, 3, 6, 'white'); rect(grid, 28, 53, 3, 1, 'pinkDark');
  rect(grid, 33, 48, 3, 6, 'white'); rect(grid, 33, 53, 3, 1, 'pinkDark');

  drawTail(grid, 44, 48, opts.tailPhase ?? 0);
}

/** 尾巴（卷曲，phase 控制摆动） */
function drawTail(grid: Grid, x: number, y: number, phase: number): void {
  const sway = Math.round(Math.sin(phase * 0.9) * 2);
  ellipse(grid, x + 2, y, 3, 3, 'white');
  ellipse(grid, x + 5, y - 3 + sway, 3, 3, 'white');
  ellipse(grid, x + 7, y - 7 + sway, 2.5, 2.5, 'white');
  ellipse(grid, x + 7, y - 11 + sway, 2, 2, 'shadow');
}

/** 爪子（舔毛时举起的前爪） */
function drawGroomPaw(grid: Grid, cx: number, cy: number): void {
  ellipse(grid, cx, cy, 3, 3, 'white');
  px(grid, cx, cy + 1, 'pinkDark');
}

// ──────────── 装饰元素 ────────────

function drawHeart(grid: Grid, cx: number, cy: number, scale: number): void {
  if (scale <= 0) return;
  const pts = scale >= 2
    ? [[-2, -1], [-1, -2], [0, -1], [1, -2], [2, -1], [-2, 0], [-1, 1], [0, 0], [1, 1], [2, 0], [-1, 2], [0, 1], [1, 2], [0, 3]]
    : [[-1, -1], [0, -1], [1, -1], [-1, 0], [0, 1], [1, 0]];
  for (const [dx, dy] of pts) px(grid, cx + dx, cy + dy, 'heart');
  px(grid, cx - 1, cy - 1, 'heartLite');
}

function drawZzz(grid: Grid, x: number, y: number, frame: number): void {
  const sizes = [2, 3, 4, 5];
  const s = sizes[frame % 4];
  // 画一个简化的 Z
  rect(grid, x, y, s, 1, 'zzz');
  rect(grid, x, y + s - 1, s, 1, 'zzz');
  for (let i = 0; i < s; i++) px(grid, x + s - 1 - i, y + i, 'zzz');
}

// ──────────── 帧合成 ────────────

function newGrid(): Grid {
  return Array.from({ length: FRAME_SIZE }, () => Array<ColorKey | null>(FRAME_SIZE).fill(null));
}

/** 根据姿态构建一帧的颜色网格 */
export function buildFrameGrid(opts: DrawOptions): Grid {
  const grid = newGrid();
  const breath = opts.breath ?? 0;
  const bounce = opts.bounce ?? 0;

  switch (opts.pose) {
    case 'stand':
    case 'walk': {
      drawStandBody(grid, opts);
      drawHead(grid, {
        cx: 32, cy: 22 - bounce,
        expr: opts.blink ? 'blink' : 'open',
        blush: true,
      });
      break;
    }
    case 'sit': {
      drawSitBody(grid, opts);
      drawHead(grid, { cx: 32, cy: 24, expr: opts.blink ? 'blink' : 'open', blush: true });
      break;
    }
    case 'sleep': {
      // 蜷缩躺睡
      ellipse(grid, 34, 46, 16, 8, 'white');
      ellipse(grid, 34, 44, 12, 6, 'white');
      drawTail(grid, 46, 46, 0);
      drawHead(grid, { cx: 20, cy: 44, expr: 'sleepClosed', blush: true });
      if (opts.zzzFrame !== undefined) drawZzz(grid, 40, 28, opts.zzzFrame);
      break;
    }
    case 'groom': {
      drawSitBody(grid, opts);
      drawHead(grid, { cx: 32, cy: 24, expr: 'happyClosed', blush: true, tongue: true });
      // 举起的爪子上下舔
      const gp = opts.groomPhase ?? 0;
      const pawY = 30 + (gp % 3);
      drawGroomPaw(grid, 24, pawY);
      break;
    }
    case 'happy': {
      const hop = opts.bounce ?? 0;
      drawStandBody(grid, { ...opts, bounce: hop });
      drawHead(grid, { cx: 32, cy: 22 - hop, expr: 'happyClosed', blush: true });
      // 头顶爱心
      const hf = opts.heartFrame ?? 0;
      drawHeart(grid, 32, 8 - Math.floor(hf / 2), hf % 2 === 0 ? 2 : 1);
      drawHeart(grid, 48, 14 - hf, 1);
      break;
    }
    case 'stretch': {
      // 前低后高伸展
      const sp = opts.stretchPhase ?? 0;
      const lean = Math.round(sp * 0.6);
      ellipse(grid, 34, 44, 13, 7, 'white');
      // 前肢前伸
      rect(grid, 14 - lean, 46, 3, 6, 'white'); rect(grid, 14 - lean, 51, 3, 1, 'pinkDark');
      rect(grid, 19 - lean, 47, 3, 6, 'white'); rect(grid, 19 - lean, 52, 3, 1, 'pinkDark');
      // 后肢
      rect(grid, 40, 47, 3, 6, 'white'); rect(grid, 45, 47, 3, 6, 'white');
      drawTail(grid, 48, 40 - sp, sp);
      drawHead(grid, { cx: 22 - lean, cy: 40 + Math.round(sp * 0.4), expr: sp > 2 ? 'happyClosed' : 'open', blush: true });
      break;
    }
    case 'dragged': {
      // 被拎起，四肢下垂摆动
      const sw = opts.swing ?? 0;
      const off = Math.round(Math.sin(sw) * 2);
      ellipse(grid, 32, 34, 10, 11, 'white');
      rect(grid, 24 + off, 42, 3, 7, 'white'); rect(grid, 24 + off, 48, 3, 1, 'pinkDark');
      rect(grid, 37 - off, 42, 3, 7, 'white'); rect(grid, 37 - off, 48, 3, 1, 'pinkDark');
      drawTail(grid, 42, 36, sw);
      drawHead(grid, { cx: 32, cy: 18, expr: 'surprised', blush: false });
      break;
    }
    case 'fall': {
      const sw = opts.swing ?? 0;
      ellipse(grid, 32, 34, 11, 10, 'white');
      // 四肢张开
      rect(grid, 18, 30, 4, 3, 'white');
      rect(grid, 42, 30, 4, 3, 'white');
      rect(grid, 22, 44, 3, 4, 'white');
      rect(grid, 39, 44, 3, 4, 'white');
      drawTail(grid, 44, 26 + (sw % 2), 0);
      drawHead(grid, { cx: 32, cy: 20, expr: 'surprised', blush: false });
      break;
    }
  }

  applyShading(grid, opts.pose === 'sleep' ? 44 : 34);
  autoOutline(grid);
  return grid;
}

// ──────────── 各动作 → 帧网格序列 ────────────

/**
 * 生成某动作的所有帧（颜色网格形式）。
 * 渲染进程与离线 PNG 生成脚本共用此函数，保证内置/外部皮肤像素一致。
 */
export function generateActionGrids(action: ActionName): Grid[] {
  const { frames } = ACTION_TIMING[action];
  const out: Grid[] = [];

  for (let f = 0; f < frames; f++) {
    switch (action) {
      case 'idle':
        out.push(buildFrameGrid({ pose: 'stand', breath: f % 2, blink: f === 3, tailPhase: f }));
        break;
      case 'walk':
        out.push(buildFrameGrid({ pose: 'walk', bounce: f % 2, legPhase: f % 2, tailPhase: f }));
        break;
      case 'sleep':
        out.push(buildFrameGrid({ pose: 'sleep', zzzFrame: f }));
        break;
      case 'dragged':
        out.push(buildFrameGrid({ pose: 'dragged', swing: f * 1.4 }));
        break;
      case 'fall':
        out.push(buildFrameGrid({ pose: 'fall', swing: f }));
        break;
      case 'sit':
        out.push(buildFrameGrid({ pose: 'sit', breath: f % 2, blink: f === 3, tailPhase: f }));
        break;
      case 'groom':
        out.push(buildFrameGrid({ pose: 'groom', groomPhase: f, tailPhase: f }));
        break;
      case 'happy':
        out.push(buildFrameGrid({ pose: 'happy', bounce: f % 2 === 0 ? 2 : 0, heartFrame: f }));
        break;
      case 'stretch':
        // 0→3 逐渐伸展，3→5 收回
        out.push(buildFrameGrid({ pose: 'stretch', stretchPhase: f <= 3 ? f : 6 - f }));
        break;
    }
  }
  return out;
}

/** 把颜色网格栅格化为 RGBA 字节（供 ImageData / PNG 编码共用） */
export function gridToRGBA(grid: Grid): Uint8ClampedArray {
  const data = new Uint8ClampedArray(FRAME_SIZE * FRAME_SIZE * 4);
  for (let y = 0; y < FRAME_SIZE; y++) {
    for (let x = 0; x < FRAME_SIZE; x++) {
      const key = grid[y][x];
      const color = key ? PALETTE[key] : PALETTE.transparent;
      const idx = (y * FRAME_SIZE + x) * 4;
      data[idx] = color[0]; data[idx + 1] = color[1];
      data[idx + 2] = color[2]; data[idx + 3] = color[3];
    }
  }
  return data;
}
