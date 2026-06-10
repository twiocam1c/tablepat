import type { SkinDescriptor, SkinManifest, ActionName } from '../shared/types.js';
import { REQUIRED_ACTION } from '../shared/types.js';
import type { SpriteProvider, ActionFrames } from './sprite-provider.js';

/**
 * 外部皮肤提供器：从 PNG 精灵表 + manifest 切片。
 *
 * 切片规则（与 SkinManifest 约定一致）：
 *   - 每帧 frameWidth × frameHeight
 *   - 一个动作占据从 (col, row) 开始、沿行方向连续 `frames` 帧
 *   - row 缺省时按 actions 声明顺序自动分配（第 n 个动作 → 第 n 行）
 */
export class SheetSkinProvider implements SpriteProvider {
  readonly id: string;
  readonly frameWidth: number;
  readonly frameHeight: number;

  private image: HTMLImageElement;
  private manifest: SkinManifest;
  private cache = new Map<ActionName, ActionFrames>();
  private rowAssignments: Map<ActionName, number>;

  private constructor(image: HTMLImageElement, manifest: SkinManifest) {
    this.image = image;
    this.manifest = manifest;
    this.id = manifest.id;
    this.frameWidth = manifest.frameWidth;
    this.frameHeight = manifest.frameHeight;
    this.rowAssignments = this.assignRows(manifest);
  }

  /** 从描述符异步构建（解码 PNG） */
  static async fromDescriptor(desc: SkinDescriptor): Promise<SheetSkinProvider> {
    if (!desc.manifest || !desc.sheetDataUrl) {
      throw new Error(`Skin '${desc.id}' is missing manifest or sheet data`);
    }
    const manifest = desc.manifest;

    if (!manifest.actions[REQUIRED_ACTION]) {
      throw new Error(`Skin '${manifest.id}' must define the required '${REQUIRED_ACTION}' action`);
    }

    const image = await loadImage(desc.sheetDataUrl);
    return new SheetSkinProvider(image, manifest);
  }

  hasAction(action: ActionName): boolean {
    return Boolean(this.manifest.actions[action]);
  }

  getAction(action: ActionName): ActionFrames {
    const resolved = this.hasAction(action) ? action : REQUIRED_ACTION;

    const cached = this.cache.get(resolved);
    if (cached) return cached;

    const built = this.buildAction(resolved);
    this.cache.set(resolved, built);
    return built;
  }

  private buildAction(action: ActionName): ActionFrames {
    const clip = this.manifest.actions[action]!;
    const row = clip.row ?? this.rowAssignments.get(action) ?? 0;
    const col = clip.col ?? 0;

    const rects = Array.from({ length: clip.frames }, (_, i) => ({
      sx: (col + i) * this.frameWidth,
      sy: row * this.frameHeight,
      sw: this.frameWidth,
      sh: this.frameHeight,
    }));

    return {
      source: this.image,
      rects,
      frameWidth: this.frameWidth,
      frameHeight: this.frameHeight,
      fps: clip.fps,
      loop: clip.loop,
    };
  }

  /** 为未显式指定 row 的动作按声明顺序分配行号 */
  private assignRows(manifest: SkinManifest): Map<ActionName, number> {
    const map = new Map<ActionName, number>();
    let autoRow = 0;
    for (const key of Object.keys(manifest.actions) as ActionName[]) {
      const clip = manifest.actions[key]!;
      if (clip.row !== undefined) {
        map.set(key, clip.row);
        autoRow = Math.max(autoRow, clip.row + 1);
      } else {
        map.set(key, autoRow);
        autoRow += 1;
      }
    }
    return map;
  }
}

/** data URL → 已解码 HTMLImageElement */
function loadImage(dataUrl: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed to decode skin sheet image'));
    img.src = dataUrl;
  });
}
