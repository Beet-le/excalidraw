#!/usr/bin/env bash
# Package the Linux (x86_64) release build of SpringDraw.
#
# Outputs (in the project root by default):
#   SpringDraw-portable-linux/          portable directory with install.sh
#   SpringDraw-linux-x64.tar.gz         archive of the portable directory
#   SpringDraw_<version>_amd64.deb      Debian / Ubuntu package (needs dpkg-deb)
#
# Usage:
#   scripts/package-linux.sh [path/to/SpringDraw]
#
# The binary defaults to src-tauri/target/release/SpringDraw. Build it first with:
#   pnpm build
#   cargo build --release --features custom-protocol --manifest-path src-tauri/Cargo.toml

set -euo pipefail

APP_NAME="SpringDraw"
APP_ID="springdraw"
ARCH="amd64"

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
BIN="${1:-${SPRINGDRAW_BIN:-$ROOT_DIR/src-tauri/target/release/SpringDraw}}"
OUT_DIR="${OUT_DIR:-$ROOT_DIR}"
ICON_SRC="$ROOT_DIR/app-icon.svg"
VERSION="$(sed -n 's/^[[:space:]]*"version":[[:space:]]*"\([^"]*\)".*/\1/p' "$ROOT_DIR/src-tauri/tauri.conf.json" | head -n 1)"
VERSION="${VERSION:-0.1.0}"

if [ ! -f "$BIN" ]; then
  echo "error: executable not found: $BIN" >&2
  echo "Build it first or pass the path: scripts/package-linux.sh /path/to/SpringDraw" >&2
  exit 1
fi
if [ ! -f "$ICON_SRC" ]; then
  echo "error: icon not found: $ICON_SRC" >&2
  exit 1
fi
mkdir -p "$OUT_DIR"
OUT_DIR="$(cd "$OUT_DIR" && pwd)"

STAGE_ROOT="$(mktemp -d)"
trap 'rm -rf "$STAGE_ROOT"' EXIT
PORTABLE_NAME="$APP_NAME-portable-linux"
STAGE="$STAGE_ROOT/$PORTABLE_NAME"
mkdir -p "$STAGE"

install -m 0755 "$BIN" "$STAGE/$APP_NAME"
install -m 0644 "$ICON_SRC" "$STAGE/app-icon.svg"

cat > "$STAGE/$APP_ID.desktop" <<EOF
[Desktop Entry]
Type=Application
Name=$APP_NAME
Name[zh_CN]=$APP_NAME
Comment=Cross-platform whiteboard built with Tauri and Excalidraw
Comment[zh_CN]=跨平台手绘白板，本地自动保存，支持导出 PNG / SVG
Exec=$APP_NAME
Icon=$APP_ID
Terminal=false
Categories=Graphics;
StartupWMClass=$APP_NAME
EOF
chmod 0644 "$STAGE/$APP_ID.desktop"

cat > "$STAGE/install.sh" <<'EOF'
#!/usr/bin/env bash
# Install SpringDraw for the current user (no root required).
# Usage: ./install.sh [--uninstall]
set -euo pipefail

APP_NAME="SpringDraw"
APP_ID="springdraw"
SRC_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BIN_DIR="${XDG_BIN_HOME:-$HOME/.local/bin}"
DATA_HOME="${XDG_DATA_HOME:-$HOME/.local/share}"
ICON_DIR="$DATA_HOME/icons/hicolor/scalable/apps"
DESKTOP_DIR="$DATA_HOME/applications"
BIN_PATH="$BIN_DIR/$APP_NAME"
ICON_PATH="$ICON_DIR/$APP_ID.svg"
DESKTOP_PATH="$DESKTOP_DIR/$APP_ID.desktop"

refresh_caches() {
  if command -v update-desktop-database >/dev/null 2>&1; then
    update-desktop-database "$DESKTOP_DIR" >/dev/null 2>&1 || true
  fi
  if command -v gtk-update-icon-cache >/dev/null 2>&1 && [ -d "$DATA_HOME/icons/hicolor" ]; then
    gtk-update-icon-cache -q -t -f "$DATA_HOME/icons/hicolor" >/dev/null 2>&1 || true
  fi
}

if [ "${1:-}" = "--uninstall" ]; then
  rm -f "$BIN_PATH" "$ICON_PATH" "$DESKTOP_PATH"
  refresh_caches
  echo "已卸载 SpringDraw（保留用户数据目录 $DATA_HOME/app.springdraw.desktop）"
  exit 0
fi

if [ ! -f "$SRC_DIR/$APP_NAME" ]; then
  echo "未找到可执行文件: $SRC_DIR/$APP_NAME" >&2
  exit 1
fi

mkdir -p "$BIN_DIR" "$ICON_DIR" "$DESKTOP_DIR"
install -m 0755 "$SRC_DIR/$APP_NAME" "$BIN_PATH"
install -m 0644 "$SRC_DIR/app-icon.svg" "$ICON_PATH"
{
  echo "[Desktop Entry]"
  echo "Type=Application"
  echo "Name=$APP_NAME"
  echo "Name[zh_CN]=$APP_NAME"
  echo "Comment=Cross-platform whiteboard built with Tauri and Excalidraw"
  echo "Comment[zh_CN]=跨平台手绘白板，本地自动保存，支持导出 PNG / SVG"
  printf 'Exec="%s"\n' "$BIN_PATH"
  echo "Icon=$APP_ID"
  echo "Terminal=false"
  echo "Categories=Graphics;"
  echo "StartupWMClass=$APP_NAME"
} > "$DESKTOP_PATH"
chmod 0755 "$DESKTOP_PATH"
refresh_caches

echo "已安装 SpringDraw:"
echo "  可执行文件: $BIN_PATH"
echo "  桌面入口:   $DESKTOP_PATH"
echo "  图标:       $ICON_PATH"
case ":$PATH:" in
  *":$BIN_DIR:"*) ;;
  *) echo "提示: $BIN_DIR 不在 PATH 中，可在终端直接运行 $BIN_PATH，或从应用菜单打开 SpringDraw。" ;;
esac
EOF
chmod 0755 "$STAGE/install.sh"

cat > "$STAGE/README.txt" <<EOF
$APP_NAME Linux 便携版 (x86_64) — 版本 $VERSION
================================================

运行
----
  chmod +x $APP_NAME   # 若解压后没有执行权限
  ./$APP_NAME

加入应用菜单（当前用户，无需 root）
----------------------------------
  ./install.sh               # 安装到 ~/.local/bin 与 ~/.local/share/applications
  ./install.sh --uninstall   # 卸载（不会删除用户数据）

系统级安装（Debian / Ubuntu）
-----------------------------
  sudo apt install ./${APP_NAME}_${VERSION}_${ARCH}.deb

运行依赖（Debian 12 / Ubuntu 22.04+，需要 WebKitGTK 4.1）
-------------------------------------------------------
  sudo apt install libwebkit2gtk-4.1-0 libgtk-3-0 xdg-desktop-portal
  # Ubuntu 24.04 中 libgtk-3-0 的包名为 libgtk-3-0t64

数据位置
--------
  自动保存与主题设置：~/.local/share/app.springdraw.desktop
  旧版目录 ~/.local/share/app.spirngdraw.desktop 会在首次启动时自动迁移。

说明
----
  - 可执行文件与进程名为 $APP_NAME，前端资源与字体已内嵌，无需联网
  - 打开 / 保存 .springdraw 文件，兼容打开旧版 .excalidraw 文件
  - 支持导出 PNG / SVG
EOF
chmod 0644 "$STAGE/README.txt"

if command -v desktop-file-validate >/dev/null 2>&1; then
  desktop-file-validate "$STAGE/$APP_ID.desktop"
fi

rm -rf "$OUT_DIR/$PORTABLE_NAME"
cp -a "$STAGE" "$OUT_DIR/$PORTABLE_NAME"
TARBALL="$OUT_DIR/${APP_NAME}-linux-x64.tar.gz"
tar -C "$STAGE_ROOT" -czf "$TARBALL" "$PORTABLE_NAME"
echo "portable dir: $OUT_DIR/$PORTABLE_NAME"
echo "tarball:      $TARBALL"

if command -v dpkg-deb >/dev/null 2>&1; then
  DEB_ROOT="$STAGE_ROOT/debroot"
  DEB_NAME="${APP_NAME}_${VERSION}_${ARCH}"
  DEB_FILE="$OUT_DIR/${DEB_NAME}.deb"
  mkdir -p \
    "$DEB_ROOT/DEBIAN" \
    "$DEB_ROOT/usr/bin" \
    "$DEB_ROOT/usr/share/applications" \
    "$DEB_ROOT/usr/share/icons/hicolor/scalable/apps" \
    "$DEB_ROOT/usr/share/doc/$APP_ID"

  install -m 0755 "$BIN" "$DEB_ROOT/usr/bin/$APP_NAME"
  install -m 0644 "$ICON_SRC" "$DEB_ROOT/usr/share/icons/hicolor/scalable/apps/$APP_ID.svg"
  install -m 0644 "$STAGE/README.txt" "$DEB_ROOT/usr/share/doc/$APP_ID/README.txt"

  cat > "$DEB_ROOT/usr/share/applications/$APP_ID.desktop" <<EOF
[Desktop Entry]
Type=Application
Name=$APP_NAME
Name[zh_CN]=$APP_NAME
Comment=Cross-platform whiteboard built with Tauri and Excalidraw
Comment[zh_CN]=跨平台手绘白板，本地自动保存，支持导出 PNG / SVG
Exec=$APP_NAME
Icon=$APP_ID
Terminal=false
Categories=Graphics;
StartupWMClass=$APP_NAME
EOF
  chmod 0644 "$DEB_ROOT/usr/share/applications/$APP_ID.desktop"
  if command -v desktop-file-validate >/dev/null 2>&1; then
    desktop-file-validate "$DEB_ROOT/usr/share/applications/$APP_ID.desktop"
  fi

  cat > "$DEB_ROOT/DEBIAN/postinst" <<'EOF'
#!/bin/sh
set -e
if command -v update-desktop-database >/dev/null 2>&1; then
  update-desktop-database -q /usr/share/applications || true
fi
if command -v gtk-update-icon-cache >/dev/null 2>&1; then
  gtk-update-icon-cache -q -t -f /usr/share/icons/hicolor >/dev/null 2>&1 || true
fi
exit 0
EOF
  cp "$DEB_ROOT/DEBIAN/postinst" "$DEB_ROOT/DEBIAN/postrm"
  chmod 0755 "$DEB_ROOT/DEBIAN/postinst" "$DEB_ROOT/DEBIAN/postrm"

  INSTALLED_SIZE="$(du -sk "$DEB_ROOT/usr" | cut -f1)"
  cat > "$DEB_ROOT/DEBIAN/control" <<EOF
Package: $APP_ID
Version: $VERSION
Section: graphics
Priority: optional
Architecture: $ARCH
Maintainer: $APP_NAME <$APP_ID@localhost>
Installed-Size: $INSTALLED_SIZE
Depends: libwebkit2gtk-4.1-0, libgtk-3-0 | libgtk-3-0t64, libglib2.0-0 | libglib2.0-0t64, libc6, libgcc-s1
Recommends: xdg-desktop-portal
Description: $APP_NAME - cross-platform whiteboard built with Tauri and Excalidraw
 $APP_NAME is a local-first desktop whiteboard supporting the .springdraw file
 format, local autosave, PNG / SVG export, and an embedded frontend bundle
 that works without network access.
EOF
  dpkg-deb --root-owner-group --build "$DEB_ROOT" "$DEB_FILE" >/dev/null
  echo "deb:          $DEB_FILE"
else
  echo "dpkg-deb not found; skipped .deb package" >&2
fi
