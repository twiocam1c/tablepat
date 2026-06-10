# TablePat 🐱

一只住在桌面上的 8-bit 像素小猫。可爱的白粉配色，会走动、坐下、舔毛、
伸懒腰、睡觉，被拖拽会惊讶，被点击会开心冒爱心。支持自定义皮肤更换。

基于 Electron，可打包为 Windows / macOS / Linux 安装程序。

## 特性

- **白粉小猫**：64×64 程序化绘制，8-bit 画风，柔和描边与体积阴影。
- **多种动作**：idle / walk / sleep / dragged / fall / sit / groom / happy / stretch。
- **桌面行为**：沿工作区行走、边缘攀爬、空中下落、长时间静置入睡。
- **鼠标交互**：可拖拽移动；点击逗弄触发开心动画；窗口默认鼠标穿透。
- **系统托盘**：显示/隐藏、更换皮肤、开机自启、退出。
- **可更换皮肤**：外部 PNG 精灵表 + JSON manifest，详见 [docs/SKIN_FORMAT.md](docs/SKIN_FORMAT.md)。

## 开发

```bash
npm install
npm run gen:assets   # 生成图标与示例皮肤（首次或修改像素后）
npm start            # 构建并启动
```

## 打包安装程序

```bash
npm run dist         # 当前平台的安装包 → release/
npm run pack         # 仅打包目录（不生成安装器），用于快速验证
```

Windows 产物：NSIS 安装器（可选安装路径、桌面/开始菜单快捷方式）+ 免安装 portable。

## 更换皮肤

1. 参考 [docs/SKIN_FORMAT.md](docs/SKIN_FORMAT.md) 制作皮肤目录。
2. 放入用户皮肤目录（`%APPDATA%/TablePat/skins/`）。
3. 右键托盘图标 →「更换皮肤」。

## 项目结构

```
src/
├── main/          Electron 主进程（窗口、托盘、皮肤扫描、设置、IPC）
├── renderer/      渲染进程（精灵绘制、动画、状态机、交互）
│   ├── pixel-art.ts       内置白粉猫的程序化绘制（纯数据）
│   ├── builtin-skin.ts    内置皮肤 SpriteProvider
│   ├── sheet-skin.ts      外部 PNG 皮肤 SpriteProvider
│   ├── sprite-provider.ts 皮肤统一接口
│   ├── sprite-loader.ts   皮肤管理器（运行时换肤）
│   └── states/            行为状态机
└── shared/        主/渲染共享类型（含皮肤 manifest 格式）
scripts/           离线资源生成（图标、示例皮肤、PNG 编码器）
docs/SKIN_FORMAT.md  皮肤格式规范
```
