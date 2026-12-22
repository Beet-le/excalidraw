# SpringDraw

基于 Tauri 2 + React 19 + Excalidraw 的跨平台桌面白板（Windows / Linux），支持手绘风绘图、本地自动保存与 PNG / SVG 导出。

## 功能

- 手绘风格白板：矩形、菱形、椭圆、箭头、线条、文字、自由绘制、图片等 Excalidraw 全量工具
- 自动保存到本地，刷新或重启后恢复上次场景
- 打开 / 保存 `.springdraw` 白板文件（兼容打开旧版 `.excalidraw` 文件，另存为时扩展名统一转为 `.springdraw`），支持另存为
- 导出 PNG / SVG（内嵌可再次打开的白板数据）
- 浅色 / 深色主题，界面主色统一为 SpringDraw 绿色（浅色 `#16a34a` / 深色 `#4ade80`）
- 内网友好：已移除帮助弹窗、主菜单、素材库发布、Mermaid 说明等处的全部外部链接与外部请求；画布字体随应用本地打包，不访问任何外部 CDN
- Mermaid 转 SpringDraw：内置流程图、序列图、类图、状态图、实体关系（ER）图、甘特图、象限图和时间线图 8 种默认模板，打开对话框即可直接点击“插入”使用
- 快捷键：`Ctrl+N` 新建、`Ctrl+O` 打开、`Ctrl+S` 保存、`Ctrl+Shift+S` 另存为

## 便携版 exe（Windows）

`SpringDraw-portable-stage/SpringDraw.exe` 可直接双击运行，无需安装：

- 前端资源已内嵌进 exe，单文件即可启动
- 可执行文件与进程名为 `SpringDraw`（`SpringDraw.exe`）
- 需要系统已安装 Microsoft Edge WebView2 Runtime（Windows 10/11 通常自带）
- 自动保存数据位于 `%LOCALAPPDATA%\app.springdraw.desktop`（WebView2 用户数据目录），旧版 `app.spirngdraw.desktop` 中的数据会在首次启动时自动迁移

重新生成便携目录：

```powershell
pnpm build
cargo build --release --features custom-protocol --manifest-path src-tauri/Cargo.toml
Copy-Item src-tauri\target\release\SpringDraw.exe SpringDraw-portable-stage\SpringDraw.exe
```

- 必须启用 `custom-protocol` 特性（已在 `Cargo.toml` 的 `[features]` 中声明），否则 release 可执行文件仍会以开发模式加载 `http://localhost:1420`，无法独立运行
- 若修改了仓库根目录下 `packages/excalidraw` 的源码，请先在仓库根目录执行 `pnpm --dir packages/excalidraw build:esm`，再执行上述构建
- `pnpm dev` / `pnpm build` 会先运行 `scripts/copy-excalidraw-fonts.mjs`，把 `packages/excalidraw/dist/prod/fonts` 复制到 `public/fonts`（已 gitignore），构建后随前端资源一起内嵌进 exe

## Linux 版本（x86_64）

构建产物（在项目根目录）：

- `SpringDraw-portable-linux/`：便携目录，包含 `SpringDraw` 可执行文件、`app-icon.svg`、`springdraw.desktop`、`install.sh`、`README.txt`
- `SpringDraw-linux-x64.tar.gz`：便携目录压缩包
- `SpringDraw_0.1.0_amd64.deb`：Debian / Ubuntu 系统安装包（需要 `dpkg-deb`）

使用便携版：

```bash
tar -xzf SpringDraw-linux-x64.tar.gz
cd SpringDraw-portable-linux
chmod +x SpringDraw    # 若解压后没有执行权限
./SpringDraw
./install.sh           # 可选：安装到当前用户应用菜单；--uninstall 卸载
```

或安装 deb 包：

```bash
sudo apt install ./SpringDraw_0.1.0_amd64.deb
```

- 可执行文件与进程名为 `SpringDraw`（deb 安装到 `/usr/bin/SpringDraw`）
- 前端资源与字体已内嵌进可执行文件，单文件即可离线运行
- 运行依赖（Debian 12 / Ubuntu 22.04+，需要 WebKitGTK 4.1）：`sudo apt install libwebkit2gtk-4.1-0 libgtk-3-0 xdg-desktop-portal`（Ubuntu 24.04 中 `libgtk-3-0` 的包名为 `libgtk-3-0t64`，deb 包已通过依赖自动处理）
- 自动保存数据位于 `~/.local/share/app.springdraw.desktop`（遵循 `XDG_DATA_HOME`），旧版 `~/.local/share/app.spirngdraw.desktop` 会在首次启动时自动迁移

重新打包 Linux 版本（需在 Linux 或 WSL 中执行，先安装上方 Linux 构建依赖与 Rust）：

```bash
pnpm build        # 可复用 Windows 上生成的平台无关 dist
cargo build --release --features custom-protocol --manifest-path src-tauri/Cargo.toml
bash scripts/package-linux.sh
# 若使用自定义 CARGO_TARGET_DIR，可传入可执行文件路径：
# bash scripts/package-linux.sh /path/to/SpringDraw
```

## 开发

前置要求：

- Node.js 20+ 与 pnpm（仓库使用 pnpm workspace）
- Rust 1.77.2+（见根目录 `rust-toolchain.toml`）
- Windows：MSVC 构建工具 + WebView2 Runtime
- Linux（Debian / Ubuntu）：

```bash
sudo apt install libwebkit2gtk-4.1-dev build-essential curl wget file \
  libxdo-dev libssl-dev libayatana-appindicator3-dev librsvg2-dev \
  xdg-desktop-portal
```

命令（在本目录执行）：

```bash
pnpm install
pnpm dev          # 仅前端，http://localhost:1420（浏览器中自动降级为文件选择/下载）
pnpm build        # 类型检查 + 生产构建
pnpm tauri dev    # 桌面开发模式
pnpm tauri build  # 桌面发布构建（默认生成安装包）
```

## 性能与内存

- `src-tauri/tauri.conf.json` 保持 `withGlobalTauri: false`，前端通过 `window.__TAURI_INTERNALS__.invoke` 调用原生命令，不注入全局 `window.__TAURI__`
- 当前不设置 `additionalBrowserArgs`，使用 WebView2 默认参数；曾试验限制 V8 堆 / 禁用翻译与后台网络等参数，空载总工作集仅减少约 20 MB，且 `--disable-gpu` 虽可再省约 150 MB 私有内存但会导致画布卡顿，因此未采用

## 目录结构

- `src/` — React 前端（`App.tsx` 主逻辑、`lib/native.ts` Tauri 桥接与浏览器降级、`lib/whiteboard.ts` 持久化工具）
- `src-tauri/` — Tauri Rust 壳（`src/main.rs`：打开 / 保存 / 导出二进制 / 设置窗口标题命令）
