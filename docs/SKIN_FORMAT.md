# TablePat 皮肤格式（Skin Format）

桌宠的外观通过「皮肤（skin）」定义。皮肤是一个目录，内含一张精灵表 PNG
和一个 `manifest.json`。本文档规定该格式，任何人都能据此制作并更换桌宠外观。

## 1. 皮肤放在哪里

程序按以下顺序扫描皮肤目录（后者可覆盖同名 id）：

| 位置 | 路径 | 用途 |
|------|------|------|
| 内置 | （代码绘制，无文件） | 默认「白粉小猫」 |
| 随包发布 | `<安装目录>/resources/skins/` | 安装包自带的皮肤 |
| 用户自定义 | `%APPDATA%/TablePat/skins/`（Win）<br>`~/Library/Application Support/TablePat/skins/`（macOS）<br>`~/.config/TablePat/skins/`（Linux） | 用户自制皮肤 |

每个皮肤占一个子目录，目录名即皮肤 id（kebab-case）。例如：

```
skins/
└── classic-cat/
    ├── manifest.json
    └── sheet.png
```

切换皮肤：右键系统托盘图标 → 「更换皮肤」→ 选择。选择会被记住。

## 2. 精灵表（Sprite Sheet）布局

精灵表是一张 PNG，按**网格**切片：

- 每帧大小固定为 `frameWidth × frameHeight`。
- **一个动作占一行**，该动作的各帧沿这一行从左到右排列。
- 第 `n` 个动作默认位于第 `n` 行（行号 0 基），也可在 manifest 中用 `row` 显式指定。
- 多个动作共享一行时，用 `col` 指定该动作的起始列。

```
        col0    col1    col2    col3    col4    col5
row0   idle0   idle1   idle2   idle3                     ← idle (4 帧)
row1   walk0   walk1   walk2   walk3   walk4   walk5     ← walk (6 帧)
row2   sleep0  sleep1  sleep2  sleep3                    ← sleep (4 帧)
...
```

透明区域用 PNG 的 alpha 通道（建议 RGBA）。背景必须透明。

## 3. manifest.json 字段

```jsonc
{
  "formatVersion": 1,            // 必填，当前固定为 1
  "id": "classic-cat",           // 皮肤唯一 id，建议与目录名一致
  "name": "经典白粉猫",          // 显示名称（托盘菜单中可见）
  "author": "你的名字",          // 可选
  "sheet": "sheet.png",          // 精灵表文件名，相对本目录
  "frameWidth": 64,              // 单帧宽（像素）
  "frameHeight": 64,             // 单帧高（像素）
  "actions": {                   // 动作表，键为动作名
    "idle":    { "row": 0, "frames": 4, "fps": 6,  "loop": true },
    "walk":    { "row": 1, "frames": 6, "fps": 10, "loop": true },
    "sleep":   { "row": 2, "frames": 4, "fps": 3,  "loop": true },
    "dragged": { "row": 3, "frames": 4, "fps": 6,  "loop": true },
    "fall":    { "row": 4, "frames": 2, "fps": 8,  "loop": true },
    "sit":     { "row": 5, "frames": 4, "fps": 4,  "loop": true },
    "groom":   { "row": 6, "frames": 6, "fps": 8,  "loop": true },
    "happy":   { "row": 7, "frames": 6, "fps": 10, "loop": false },
    "stretch": { "row": 8, "frames": 6, "fps": 7,  "loop": false }
  }
}
```

### 动作剪辑（ActionClip）字段

| 字段 | 类型 | 说明 |
|------|------|------|
| `row` | number? | 所在行（0 基）。省略时按声明顺序自动分配。 |
| `col` | number? | 起始列（0 基）。默认 0。 |
| `frames` | number | 帧数量（沿行方向）。 |
| `fps` | number | 播放帧率。 |
| `loop` | boolean | `true` 持续循环；`false` 播放一次到末帧即「完成」，状态机据此切回 `idle`。 |

## 4. 标准动作集合

桌宠状态机会请求以下动作。**`idle` 为必填**，其余可选——
缺失的动作会自动回退到 `idle`，因此一张只画了 `idle` 的皮肤也能用。

| 动作 | 触发时机 | 建议 loop |
|------|----------|-----------|
| `idle` | 站立待机（必填） | true |
| `walk` | 走动 / 攀爬 | true |
| `sleep` | 长时间无操作后睡觉 | true |
| `dragged` | 被鼠标拎起 | true |
| `fall` | 从空中落下 | true |
| `sit` | 待机时随机坐下 | true |
| `groom` | 待机时随机舔毛洗脸 | true |
| `happy` | 被点击逗弄（冒爱心） | false |
| `stretch` | 待机时随机伸懒腰 | false |

> 朝向：程序会在角色向左移动时**水平翻转**精灵，无需为左右各画一套。
> 因此所有帧请统一画成「面朝右」。

## 5. 制作流程

1. 复制 `assets/skins/classic-cat/` 作为模板。
2. 按上表布局，用任意像素工具重绘 `sheet.png`（保持 `frameWidth/Height` 与网格对齐）。
3. 改 `manifest.json` 的 `id` / `name` / 各动作 `frames`。
4. 把目录放入用户皮肤目录（见第 1 节），重启或在托盘菜单切换。

帧尺寸不限于 64×64——可用任意尺寸，程序按 `frameWidth/Height` 自适应缩放与碰撞。

## 6. 内置皮肤

默认「白粉小猫」由代码程序化绘制（`src/renderer/pixel-art.ts`），不依赖文件。
示例外部皮肤 `classic-cat` 由 `npm run gen:assets` 用同一套绘制逻辑导出，
可作为制作自定义皮肤的起点与格式参考。
