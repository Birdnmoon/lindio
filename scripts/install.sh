#!/usr/bin/env bash
# install.sh — Lindio 一键安装脚本
# 功能：
#   1. 注册 `lindio` 命令到 /usr/local/bin（软链接）
#   2. 在桌面创建 Lindio.command（双击启动）
#   3. 可选：创建 ~/Applications/Lindio.app（Automator App）

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
MENU_SCRIPT="$SCRIPT_DIR/lindio-menu.sh"
BIN_LINK="/usr/local/bin/lindio"
DESKTOP="$HOME/Desktop"
COMMAND_FILE="$DESKTOP/Lindio.command"
APP_DIR="$HOME/Applications"
APP_PATH="$APP_DIR/Lindio.app"

GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
BOLD='\033[1m'
NC='\033[0m'

log()     { echo -e "${GREEN}✓${NC} $*"; }
warn()    { echo -e "${YELLOW}!${NC} $*"; }
err()     { echo -e "${RED}✗${NC} $*" >&2; }
section() { echo -e "\n${BOLD}── $* ──${NC}"; }

# ── 检查依赖 ──
check_deps() {
  section "检查依赖"
  if ! command -v node &>/dev/null; then
    err "未找到 node，请先安装 Node.js: https://nodejs.org"
    exit 1
  fi
  log "Node.js $(node --version)"

  if [[ ! -f "$MENU_SCRIPT" ]]; then
    err "未找到主脚本: $MENU_SCRIPT"
    exit 1
  fi
  chmod +x "$MENU_SCRIPT"
  log "主脚本: $MENU_SCRIPT"
}

# ── 注册 lindio 命令 ──
install_bin() {
  section "注册 lindio 命令"
  if [[ -L "$BIN_LINK" ]]; then
    warn "已存在软链接: $BIN_LINK → $(readlink "$BIN_LINK")，将覆盖"
    sudo rm -f "$BIN_LINK"
  elif [[ -f "$BIN_LINK" ]]; then
    warn "已存在文件: $BIN_LINK，将覆盖"
    sudo rm -f "$BIN_LINK"
  fi

  # 尝试创建软链接（需要 sudo）
  if sudo ln -sf "$MENU_SCRIPT" "$BIN_LINK" 2>/dev/null; then
    log "已创建: $BIN_LINK → $MENU_SCRIPT"
    log "现在可以在终端输入 'lindio' 启动服务"
  else
    warn "无法写入 /usr/local/bin（权限不足），尝试写入 ~/.local/bin"
    mkdir -p "$HOME/.local/bin"
    ln -sf "$MENU_SCRIPT" "$HOME/.local/bin/lindio"
    log "已创建: ~/.local/bin/lindio"
    warn "请确保 ~/.local/bin 在 PATH 中（在 ~/.zshrc 或 ~/.bashrc 中添加）:"
    warn "  export PATH=\"\$HOME/.local/bin:\$PATH\""
  fi
}

# ── 创建桌面 .command 文件 ──
install_command_file() {
  section "创建桌面快捷方式"
  cat > "$COMMAND_FILE" << CMDEOF
#!/usr/bin/env bash
# Lindio 启动器 — 双击此文件启动服务并打开浏览器
exec "$MENU_SCRIPT" launch
CMDEOF
  chmod +x "$COMMAND_FILE"
  log "已创建桌面快捷方式: $COMMAND_FILE"
  log "双击 Lindio.command 即可启动"
}

# ── 创建 Automator App（macOS 专属）──
install_app() {
  section "创建 Lindio.app"
  mkdir -p "$APP_DIR"

  # Automator App 目录结构
  local contents="$APP_PATH/Contents"
  local macos="$contents/MacOS"
  local resources="$contents/Resources"

  mkdir -p "$macos" "$resources"

  # Info.plist
  cat > "$contents/Info.plist" << 'PLIST'
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN"
  "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>CFBundleExecutable</key>
  <string>lindio-launcher</string>
  <key>CFBundleIdentifier</key>
  <string>com.lindio.app</string>
  <key>CFBundleName</key>
  <string>Lindio</string>
  <key>CFBundleDisplayName</key>
  <string>Lindio</string>
  <key>CFBundleVersion</key>
  <string>1.0</string>
  <key>CFBundleShortVersionString</key>
  <string>1.0</string>
  <key>CFBundlePackageType</key>
  <string>APPL</string>
  <key>CFBundleSignature</key>
  <string>????</string>
  <key>LSMinimumSystemVersion</key>
  <string>10.15</string>
  <key>NSHighResolutionCapable</key>
  <true/>
</dict>
</plist>
PLIST

  # 可执行脚本
  cat > "$macos/lindio-launcher" << LAUNCHER
#!/usr/bin/env bash
exec "$MENU_SCRIPT" launch
LAUNCHER
  chmod +x "$macos/lindio-launcher"

  log "已创建: $APP_PATH"
  log "可将 Lindio.app 拖入 Dock 或 /Applications 目录"
}

# ── 创建 launchd plist（开机自启，可选）──
install_launchd() {
  section "配置开机自启（可选）"
  local plist_dir="$HOME/Library/LaunchAgents"
  local plist_file="$plist_dir/com.lindio.server.plist"
  mkdir -p "$plist_dir"

  cat > "$plist_file" << PLIST
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN"
  "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key>
  <string>com.lindio.server</string>
  <key>ProgramArguments</key>
  <array>
    <string>$MENU_SCRIPT</string>
    <string>start</string>
  </array>
  <key>RunAtLoad</key>
  <false/>
  <key>KeepAlive</key>
  <false/>
  <key>StandardOutPath</key>
  <string>/tmp/lindio.log</string>
  <key>StandardErrorPath</key>
  <string>/tmp/lindio.log</string>
</dict>
</plist>
PLIST

  log "已创建 launchd plist: $plist_file"
  warn "开机自启默认关闭，如需启用请运行:"
  warn "  launchctl load $plist_file"
}

# ── 主流程 ──
echo -e "${BOLD}"
echo "  ██╗     ██╗███╗   ██╗██████╗ ██╗ ██████╗ "
echo "  ██║     ██║████╗  ██║██╔══██╗██║██╔═══██╗"
echo "  ██║     ██║██╔██╗ ██║██║  ██║██║██║   ██║"
echo "  ██║     ██║██║╚██╗██║██║  ██║██║██║   ██║"
echo "  ███████╗██║██║ ╚████║██████╔╝██║╚██████╔╝"
echo "  ╚══════╝╚═╝╚═╝  ╚═══╝╚═════╝ ╚═╝ ╚═════╝ "
echo -e "${NC}"
echo "  Lindio 安装程序"
echo ""

check_deps
install_bin
install_command_file
install_app
install_launchd

section "安装完成"
log "终端命令:    lindio"
log "桌面快捷方式: ~/Desktop/Lindio.command"
log "应用程序:    ~/Applications/Lindio.app"
echo ""
echo -e "  运行 ${GREEN}lindio${NC} 启动服务并打开浏览器"
echo -e "  运行 ${GREEN}lindio stop${NC} 停止服务"
echo -e "  运行 ${GREEN}lindio status${NC} 查看状态"
echo ""
