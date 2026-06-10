import { app, ipcMain } from 'electron';
import * as fs from 'fs';
import * as path from 'path';
import { IPC } from '../shared/ipc-channels';
import type { SkinDescriptor, SkinManifest, ActionName } from '../shared/types';
import { ALL_ACTIONS, REQUIRED_ACTION } from '../shared/types';

/** 内置程序化皮肤的描述符（渲染进程用代码绘制，无需文件） */
const BUILTIN_DESCRIPTOR: SkinDescriptor = {
  id: 'builtin-whitepink',
  name: '白粉小猫（内置）',
  builtin: true,
  manifest: null,
  sheetDataUrl: null,
};

/**
 * 皮肤目录解析：
 *   - 打包后：process.resourcesPath/skins  (electron-builder extraResources)
 *   - 开发时：<repo>/assets/skins
 *   - 用户自定义：app.getPath('userData')/skins  （用户可放入自制皮肤）
 */
function skinSearchDirs(): string[] {
  const dirs: string[] = [];

  if (app.isPackaged) {
    dirs.push(path.join(process.resourcesPath, 'skins'));
  } else {
    dirs.push(path.join(app.getAppPath(), 'assets', 'skins'));
  }
  dirs.push(path.join(app.getPath('userData'), 'skins'));

  return dirs;
}

/** 校验 manifest 结构，非法返回 null */
function validateManifest(raw: unknown, id: string): SkinManifest | null {
  if (!raw || typeof raw !== 'object') return null;
  const m = raw as Partial<SkinManifest>;

  if (m.formatVersion !== 1) return null;
  if (typeof m.sheet !== 'string') return null;
  if (typeof m.frameWidth !== 'number' || typeof m.frameHeight !== 'number') return null;
  if (!m.actions || typeof m.actions !== 'object') return null;
  if (!m.actions[REQUIRED_ACTION]) return null;

  // 仅保留已知动作，剔除未知键
  const actions: Partial<Record<ActionName, SkinManifest['actions'][ActionName]>> = {};
  for (const a of ALL_ACTIONS) {
    const clip = m.actions[a];
    if (clip && typeof clip.frames === 'number' && typeof clip.fps === 'number') {
      actions[a] = {
        row: clip.row,
        col: clip.col,
        frames: clip.frames,
        fps: clip.fps,
        loop: Boolean(clip.loop),
      };
    }
  }

  return {
    formatVersion: 1,
    id: typeof m.id === 'string' ? m.id : id,
    name: typeof m.name === 'string' ? m.name : id,
    author: typeof m.author === 'string' ? m.author : undefined,
    sheet: m.sheet,
    frameWidth: m.frameWidth,
    frameHeight: m.frameHeight,
    actions,
  };
}

/** 读取单个皮肤目录 → 描述符（含 sheet data URL） */
function loadSkinDir(dir: string): SkinDescriptor | null {
  const manifestPath = path.join(dir, 'manifest.json');
  if (!fs.existsSync(manifestPath)) return null;

  try {
    const raw = JSON.parse(fs.readFileSync(manifestPath, 'utf-8'));
    const id = path.basename(dir);
    const manifest = validateManifest(raw, id);
    if (!manifest) {
      console.warn(`[skins] invalid manifest in ${dir}`);
      return null;
    }

    const sheetPath = path.join(dir, manifest.sheet);
    if (!fs.existsSync(sheetPath)) {
      console.warn(`[skins] sheet not found: ${sheetPath}`);
      return null;
    }
    const sheetBuf = fs.readFileSync(sheetPath);
    const ext = path.extname(manifest.sheet).slice(1).toLowerCase() || 'png';
    const mime = ext === 'jpg' || ext === 'jpeg' ? 'image/jpeg' : `image/${ext}`;
    const sheetDataUrl = `data:${mime};base64,${sheetBuf.toString('base64')}`;

    return { id: manifest.id, name: manifest.name, builtin: false, manifest, sheetDataUrl };
  } catch (err) {
    console.warn(`[skins] failed to load ${dir}:`, err);
    return null;
  }
}

/** 列出所有可用皮肤（内置 + 外部目录），按 id 去重 */
function listSkins(): SkinDescriptor[] {
  const result: SkinDescriptor[] = [BUILTIN_DESCRIPTOR];
  const seen = new Set<string>([BUILTIN_DESCRIPTOR.id]);

  for (const baseDir of skinSearchDirs()) {
    if (!fs.existsSync(baseDir)) continue;
    let entries: fs.Dirent[];
    try {
      entries = fs.readdirSync(baseDir, { withFileTypes: true });
    } catch {
      continue;
    }
    for (const entry of entries) {
      if (!entry.isDirectory()) continue;
      const desc = loadSkinDir(path.join(baseDir, entry.name));
      if (desc && !seen.has(desc.id)) {
        seen.add(desc.id);
        result.push(desc);
      }
    }
  }

  return result;
}

/** 注册皮肤相关 IPC */
export function registerSkinIpc(): void {
  // 列出皮肤（不含 sheet 数据，体积小）
  ipcMain.handle(IPC.SKINS_LIST, () => getSkinList());

  // 取单个皮肤完整描述符（含 sheet data URL）
  ipcMain.handle(IPC.SKINS_GET, (_e, id: string): SkinDescriptor => {
    if (id === BUILTIN_DESCRIPTOR.id) return BUILTIN_DESCRIPTOR;
    const found = listSkins().find((s) => s.id === id);
    return found ?? BUILTIN_DESCRIPTOR;
  });
}

/** 皮肤列表（轻量，供托盘菜单与 IPC 共用） */
export function getSkinList(): Array<{ id: string; name: string; builtin: boolean }> {
  return listSkins().map(({ id, name, builtin }) => ({ id, name, builtin }));
}

