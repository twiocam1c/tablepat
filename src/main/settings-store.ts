import { ipcMain } from 'electron';
import { IPC } from '../shared/ipc-channels';

/** 用户设置类型 */
export interface PetSettings {
  /** 开机自启动 */
  autoLaunch: boolean;
  /** 宠物缩放比例 */
  scale: number;
  /** 是否始终置顶 */
  alwaysOnTop: boolean;
  /** 当前皮肤 id */
  skinId: string;
}

/** 默认设置 */
const defaults: PetSettings = {
  autoLaunch: false,
  scale: 2,
  alwaysOnTop: true,
  skinId: 'builtin-whitepink',
};

/** 简易 JSON 文件持久化 (不依赖 electron-store) */
class SettingsStore {
  private path: string;
  private data: PetSettings;

  constructor() {
    const { app } = require('electron');
    const fs = require('fs');
    const pathModule = require('path');

    const userDataPath = app.getPath('userData');
    this.path = pathModule.join(userDataPath, 'tablepat-settings.json');

    // 加载已有设置或使用默认值
    try {
      if (fs.existsSync(this.path)) {
        const raw = fs.readFileSync(this.path, 'utf-8');
        this.data = { ...defaults, ...JSON.parse(raw) };
      } else {
        this.data = { ...defaults };
        this.save();
      }
    } catch {
      this.data = { ...defaults };
      this.save();
    }
  }

  get<K extends keyof PetSettings>(key: K): PetSettings[K] {
    return this.data[key];
  }

  set<K extends keyof PetSettings>(key: K, value: PetSettings[K]): void {
    this.data[key] = value;
    this.save();
  }

  getAll(): PetSettings {
    return { ...this.data };
  }

  private save(): void {
    try {
      const fs = require('fs');
      fs.writeFileSync(this.path, JSON.stringify(this.data, null, 2), 'utf-8');
    } catch (err) {
      console.error('Failed to save settings:', err);
    }
  }
}

/** 导出单例 */
export const settingsStore = new SettingsStore();

/** 注册设置的 IPC handlers */
export function registerSettingsIpc(): void {
  ipcMain.handle(IPC.SETTINGS_GET, (_event, key: string) => {
    return settingsStore.get(key as keyof PetSettings);
  });

  ipcMain.handle(IPC.SETTINGS_SET, (_event, key: string, value: unknown) => {
    settingsStore.set(key as keyof PetSettings, value as never);
  });
}
