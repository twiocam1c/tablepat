import { app, Tray, Menu, BrowserWindow } from 'electron';
import { createPetWindow } from './window-manager';
import { createTrayIcon } from './tray-icon';
import { registerSettingsIpc, settingsStore } from './settings-store';
import { registerSkinIpc, getSkinList } from './skin-manager';

let tray: Tray | null = null;
let isQuitting = false;

app.whenReady().then(() => {
  // 注册 IPC
  registerSettingsIpc();
  registerSkinIpc();

  // 创建桌宠窗口
  const win = createPetWindow();

  // 创建系统托盘
  tray = new Tray(createTrayIcon());
  tray.setToolTip('TablePat - 桌宠伙伴');

  rebuildTrayMenu(win);

  // 双击托盘图标切换显示
  tray.on('double-click', () => {
    if (win.isVisible()) {
      win.hide();
    } else {
      win.show();
    }
  });

  // 窗口关闭时最小化到托盘而非退出
  win.on('close', (event) => {
    if (!isQuitting) {
      event.preventDefault();
      win.hide();
    }
  });
});

/** 构建托盘菜单（含皮肤切换子菜单） */
function rebuildTrayMenu(win: BrowserWindow): void {
  if (!tray) return;

  const skins = getSkinList();
  const currentSkin = settingsStore.get('skinId');

  const skinMenuItems = skins.map((s) => ({
    label: s.name,
    type: 'radio' as const,
    checked: s.id === currentSkin,
    click: () => {
      settingsStore.set('skinId', s.id);
      win.webContents.send('skin-change', s.id);
    },
  }));

  const contextMenu = Menu.buildFromTemplate([
    { label: '显示桌宠', click: () => { win.show(); win.focus(); } },
    { label: '隐藏桌宠', click: () => { win.hide(); } },
    { type: 'separator' },
    { label: '更换皮肤', submenu: skinMenuItems },
    { type: 'separator' },
    {
      label: '开机自启动',
      type: 'checkbox',
      checked: settingsStore.get('autoLaunch'),
      click: (item) => {
        settingsStore.set('autoLaunch', item.checked);
        app.setLoginItemSettings({ openAtLogin: item.checked });
      },
    },
    { type: 'separator' },
    { label: '退出', click: () => { isQuitting = true; app.quit(); } },
  ]);

  tray.setContextMenu(contextMenu);
}

app.on('before-quit', () => {
  isQuitting = true;
});

// 应用启动时同步开机自启设置
app.whenReady().then(() => {
  const autoLaunch = settingsStore.get('autoLaunch');
  app.setLoginItemSettings({ openAtLogin: autoLaunch });
});

// 防止多实例
const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    const windows = BrowserWindow.getAllWindows();
    if (windows.length > 0) {
      windows[0].show();
      windows[0].focus();
    }
  });
}
