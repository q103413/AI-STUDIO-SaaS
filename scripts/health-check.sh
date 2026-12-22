#!/usr/bin/env bash
# ============================================================================
# AI Studio 健康检查脚本
# 用法：bash scripts/health-check.sh
# 检查：容器状态 / 健康状态 / API / MySQL / Redis / 磁盘内存 / 既有服务是否受影响
# ============================================================================
set -uo pipefail

ROOT="${AI_STUDIO_ROOT:-/opt/ai-studio}"
APP_DIR="$ROOT/app"
ENV_FILE="$ROOT/config/.env.production"
COMPOSE="docker compose --env-file $ENV_FILE -f docker-compose.prod.yml"
cd "$APP_DIR" 2>/dev/null || { echo "代码目录不存在：$APP_DIR"; exit 1; }

ok()   { printf '  [OK]   %s\n' "$*"; }
bad()  { printf '  [FAIL] %s\n' "$*"; }
info() { printf '  [..]   %s\n' "$*"; }

echo "========== AI Studio 健康检查 $(date '+%F %T') =========="

echo "---- 容器状态 ----"
$COMPOSE ps 2>/dev/null || docker ps --filter name=ai-studio

echo "---- 健康状态 ----"
for c in ai-studio-mysql ai-studio-redis ai-studio-api ai-studio-frontend; do
  s=$(docker inspect "$c" --format '{{.State.Health.Status}}' 2>/dev/null || echo "missing")
  if [ "$s" = "healthy" ]; then ok "$c: $s"; else bad "$c: $s"; fi
done

echo "---- API 健康（容器内直连）----"
if docker exec ai-studio-api wget -q -O - http://127.0.0.1:8080/api/health 2>/dev/null | grep -q '"status"'; then
  ok "api /api/health 响应正常"
  docker exec ai-studio-api wget -q -O - http://127.0.0.1:8080/api/health 2>/dev/null || true
else
  bad "api /api/health 无响应"
fi

echo "---- 数据库 ----"
if docker exec ai-studio-mysql sh -c 'mysqladmin ping -uroot -p"$MYSQL_ROOT_PASSWORD" --silent' 2>/dev/null; then
  ok "mysql ping 正常"
else
  bad "mysql ping 失败"
fi

echo "---- Redis ----"
REDIS_PW=$(sed -n 's/^REDIS_PASSWORD=//p' "$ENV_FILE" 2>/dev/null)
if [ -n "$REDIS_PW" ] && docker exec ai-studio-redis redis-cli -a "$REDIS_PW" --no-auth-warning ping 2>/dev/null | grep -q PONG; then
  ok "redis ping 正常"
else
  bad "redis ping 失败"
fi

echo "---- 资源 ----"
free -h | awk 'NR==1||NR==2{print "  "$0}'
df -h / | awk 'NR==1||NR==2{print "  "$0}'

echo "---- 既有服务是否受影响（必须仍在运行）----"
for c in zabbix-web zabbix-server zabbix-agent zabbix-mysql nginx rabbitmq; do
  if docker ps --format '{{.Names}}' | grep -qx "$c"; then ok "$c 仍在运行"; else bad "$c 不在运行！"; fi
done

echo "========== 检查结束 =========="
