#!/usr/bin/env bash
# lindio-menu.sh — 启动 Lindio 服务并打开浏览器
# 用法: ./lindio-menu.sh [start|stop|status|open]

set -euo pipefail

LINDIO_PORT=3456
LINDIO_URL="http://localhost:${LINDIO_PORT}"
# 脚本所在目录的上级即项目根目录
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_DIR="$(dirname "$SCRIPT_DIR")"
PID_FILE="/tmp/lindio.pid"
LOG_FILE="/tmp/lindio.log"

# ── 颜色输出 ──
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m'

log()  { echo -e "${GREEN}[lindio]${NC} $*"; }
warn() { echo -e "${YELLOW}[lindio]${NC} $*"; }
err()  { echo -e "${RED}[lindio]${NC} $*" >&2; }

# ── 检查服务是否在运行 ──
is_running() {
  if [[ -f "$PID_FILE" ]]; then
    local pid
    pid=$(cat "$PID_FILE")
    if kill -0 "$pid" 2>/dev/null; then
      return 0
    fi
  fi
  # 也检查端口是否被占用
  if lsof -ti tcp:"$LINDIO_PORT" &>/dev/null; then
    return 0
  fi
  return 1
}

# ── 启动服务 ──
start_server() {
  if is_running; then
    log "服务已在运行（端口 ${LINDIO_PORT}）"
    return 0
  fi

  log "正在启动 Lindio 服务..."

  # 检查 node 是否可用
  if ! command -v node &>/dev/null; then
    err "未找到 node，请先安装 Node.js"
    exit 1
  fi

  # 检查项目目录
  if [[ ! -f "$PROJECT_DIR/server.js" ]]; then
    err "未找到 server.js，请确认项目路径: $PROJECT_DIR"
    exit 1
  fi

  # 后台启动服务
  cd "$PROJECT_DIR"
  nohup node server.js > "$LOG_FILE" 2>&1 &
  local pid=$!
  echo "$pid" > "$PID_FILE"

  # 等待服务就绪（最多 10 秒）
  local retries=0
  while [[ $retries -lt 20 ]]; do
    if curl -sf "$LINDIO_URL" &>/dev/null; then
      log "服务已启动（PID: $pid，端口: ${LINDIO_PORT}）"
      return 0
    fi
    sleep 0.5
    ((retries++))
  done

  warn "服务启动超时，请查看日志: $LOG_FILE"
}

# ── 停止服务 ──
stop_server() {
  if [[ -f "$PID_FILE" ]]; then
    local pid
    pid=$(cat "$PID_FILE")
    if kill -0 "$pid" 2>/dev/null; then
      kill "$pid"
      rm -f "$PID_FILE"
      log "服务已停止（PID: $pid）"
    else
      warn "PID $pid 已不存在"
      rm -f "$PID_FILE"
    fi
  else
    # 尝试通过端口杀进程
    local pid
    pid=$(lsof -ti tcp:"$LINDIO_PORT" 2>/dev/null || true)
    if [[ -n "$pid" ]]; then
      kill "$pid"
      log "服务已停止（PID: $pid）"
    else
      warn "服务未在运行"
    fi
  fi
}

# ── 打开浏览器 ──
open_browser() {
  log "打开浏览器: $LINDIO_URL"
  if command -v open &>/dev/null; then
    open "$LINDIO_URL"
  elif command -v xdg-open &>/dev/null; then
    xdg-open "$LINDIO_URL"
  else
    warn "无法自动打开浏览器，请手动访问: $LINDIO_URL"
  fi
}

# ── 状态查询 ──
show_status() {
  if is_running; then
    log "服务运行中（端口: ${LINDIO_PORT}）"
    if [[ -f "$PID_FILE" ]]; then
      log "PID: $(cat "$PID_FILE")"
    fi
    log "日志: $LOG_FILE"
  else
    warn "服务未运行"
  fi
}

# ── 主逻辑 ──
CMD="${1:-launch}"

case "$CMD" in
  start)
    start_server
    ;;
  stop)
    stop_server
    ;;
  status)
    show_status
    ;;
  open)
    open_browser
    ;;
  launch|"")
    # 默认行为：启动服务 + 打开浏览器
    start_server
    open_browser
    ;;
  restart)
    stop_server
    sleep 1
    start_server
    open_browser
    ;;
  log)
    tail -f "$LOG_FILE"
    ;;
  *)
    echo "用法: lindio [start|stop|status|open|restart|log]"
    echo "  launch (默认) — 启动服务并打开浏览器"
    echo "  start         — 仅启动服务"
    echo "  stop          — 停止服务"
    echo "  status        — 查看运行状态"
    echo "  open          — 打开浏览器"
    echo "  restart       — 重启服务"
    echo "  log           — 实时查看日志"
    exit 1
    ;;
esac
