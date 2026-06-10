import type { ActionName, SkinDescriptor } from '../shared/types.js';
import type { SpriteProvider, ActionFrames } from './sprite-provider.js';
import { BuiltinSkinProvider } from './builtin-skin.js';
import { SheetSkinProvider } from './sheet-skin.js';

/**
 * 皮肤管理器：持有当前生效的 SpriteProvider，并支持运行时更换皮肤。
 * 对外暴露「按动作名取帧」的统一入口，调用方无需关心皮肤来源。
 */
export class SkinManager {
  private provider: SpriteProvider;

  constructor(initial?: SpriteProvider) {
    this.provider = initial ?? new BuiltinSkinProvider();
  }

  /** 取某动作的帧集合（动作缺失时由 provider 回退到 idle） */
  getAction(action: ActionName): ActionFrames {
    return this.provider.getAction(action);
  }

  hasAction(action: ActionName): boolean {
    return this.provider.hasAction(action);
  }

  /** 当前单帧尺寸 */
  getFrameSize(): { width: number; height: number } {
    return { width: this.provider.frameWidth, height: this.provider.frameHeight };
  }

  getCurrentSkinId(): string {
    return this.provider.id;
  }

  /**
   * 根据描述符切换皮肤。
   * 外部皮肤加载失败时抛出，调用方应回退到内置皮肤。
   */
  async applySkin(desc: SkinDescriptor): Promise<void> {
    if (desc.builtin) {
      const builtin = new BuiltinSkinProvider();
      builtin.preloadAll();
      this.provider = builtin;
      return;
    }
    this.provider = await SheetSkinProvider.fromDescriptor(desc);
  }
}
