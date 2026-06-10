import { BrowserWindow, screen, ipcMain } from 'electron';
import * as path from 'path';
import { IPC } from '../shared/ipc-channels';
import type { ScreenGeometry } from '../shared/types';

/** 创建桌宠透明窗口 */
export function createPetWindow(): BrowserWindow {
  const { width, height } = screen.getPrimaryDisplay().workAreaSize;

  const win = new BrowserWindow({
    width,
    height,
    x: 0,
    y: 0,
    transparent: true,
    frame: false,
    alwaysOnTop: true,
    skipTaskbar: true,
    resizable: false,
    hasShadow: false,
    type: 'toolbar',
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      preload: path.join(__dirname, 'preload.js'),
    },
  });

  // 默认鼠标事件穿透（renderer 会根据需要切换）
  win.setIgnoreMouseEvents(true, { forward: true });

  // 加载渲染进程
  win.loadFile(path.join(__dirname, '..', '..', 'renderer', 'index.html'));

  // 注册 IPC handlers
  registerIpcHandlers(win);

  return win;
}

function registerIpcHandlers(win: BrowserWindow): void {
  // 获取屏幕几何信息
  ipcMain.handle(IPC.GET_SCREEN_GEOMETRY, (): ScreenGeometry => {
    const primary = screen.getPrimaryDisplay();
    const { workArea, bounds } = primary;

    // 计算任务栏位置和大小
    const taskbarHeight = bounds.height - workArea.height;
    const taskbarWidth = bounds.width - workArea.width;

    let taskbar: ScreenGeometry['taskbar'] = { position: 'bottom', size: 0 };

    if (taskbarHeight > 0) {
      taskbar = {
        position: workArea.y > 0 ? 'top' : 'bottom',
        size: taskbarHeight,
      };
    } else if (taskbarWidth > 0) {
      taskbar = {
        position: workArea.x > 0 ? 'left' : 'right',
        size: taskbarWidth,
      };
    }

    return {
      workArea: { x: workArea.x, y: workArea.y, width: workArea.width, height: workArea.height },
      displayBounds: { width: bounds.width, height: bounds.height },
      taskbar,
    };
  });

  // 控制鼠标事件穿透
  ipcMain.handle(IPC.SET_IGNORE_MOUSE, (_event, ignore: boolean) => {
    win.setIgnoreMouseEvents(ignore, { forward: true });
  });
}
