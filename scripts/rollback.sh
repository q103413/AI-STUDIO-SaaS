#!/usr/bin/env bash
# ============================================================================
# AI Studio 回滚脚本
# 用法：bash scripts/rollback.sh
# 功能：把应用镜像回滚到上一个版本（deploy.sh 每次构建前会保存 previous 镜像）
# 安全：不删除数据库、不删除 Volume、不清空用户生成文件
# ============================================================================
set -euo pipefail

ROOT="${AI_STUDIO_ROOT:-/opt/ai-studio}"
APP_DIR="$ROOT/app"
ENV_FILE="$ROOT/config/.env.production"
COMPOSE="docker compose --env-file $ENV_FILE -f docker-compose.prod.yml"
cd "$APP_DIR"

log() { echo "[rollback] $(date '+%F %T') $*"; }

# 检查是否存在上一个镜像
API_PREV=$(docker images -q ai-studio-api:previous 2>/dev/null || true)
FE_PREV=$(docker images -q ai-studio-frontend:previous 2>/dev/null || true)

if [ -z "$API_PREV" ] || [ -z "$FE_PREV" ]; then
  echo "[rollback][错误] 未找到 previous 镜像，无法回滚" >&2
  echo "  现有镜像：" >&2
  docker images ai-studio-api ai-studio-frontend 2>/dev/null || true
  exit 1
fi

log "确认回滚到上一个镜像？(y/N)"
read -r ans
if [ "$ans" != "y" ] && [ "$ans" != "Y" ]; then
  log "已取消回滚"
  exit 0
fi

log "停止当前应用（保留数据库 / Volume / 用户文件）"
$COMPOSE down

log "恢复上一个镜像为 latest"
docker tag ai-studio-api:previous       ai-studio-api:latest
docker tag ai-studio-frontend:previous  ai-studio-frontend:latest

log "以回滚镜像启动"
$COMPOSE up -d

log "回滚完成。运行 bash scripts/health-check.sh 验证"
log "注意：数据库结构未回退；若新版本含不兼容迁移，需另行评估数据兼容性。"
