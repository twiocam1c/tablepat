import { contextBridge, ipcRenderer } from 'electron';
import type { ScreenGeometry, SkinDescriptor } from '../shared/types';
import { IPC } from '../shared/ipc-channels';

/** 皮肤列表项（轻量，不含 sheet 数据） */
interface SkinListItem {
  id: string;
  name: string;
  builtin: boolean;
}

/** 暴露给渲染进程的安全 API */
contextBridge.exposeInMainWorld('petAPI', {
  getScreenGeometry: (): Promise<ScreenGeometry> =>
    ipcRenderer.invoke(IPC.GET_SCREEN_GEOMETRY),

  setIgnoreMouse: (ignore: boolean): Promise<void> =>
    ipcRenderer.invoke(IPC.SET_IGNORE_MOUSE, ignore),

  // ── 皮肤 ──
  listSkins: (): Promise<SkinListItem[]> =>
    ipcRenderer.invoke(IPC.SKINS_LIST),

  getSkin: (id: string): Promise<SkinDescriptor> =>
    ipcRenderer.invoke(IPC.SKINS_GET, id),

  // ── 设置 ──
  getSetting: (key: string): Promise<unknown> =>
    ipcRenderer.invoke(IPC.SETTINGS_GET, key),

  setSetting: (key: string, value: unknown): Promise<void> =>
    ipcRenderer.invoke(IPC.SETTINGS_SET, key, value),

  /** 主进程请求切换皮肤（来自托盘菜单） */
  onSkinChange: (cb: (id: string) => void): void => {
    ipcRenderer.on('skin-change', (_e, id: string) => cb(id));
  },
});
