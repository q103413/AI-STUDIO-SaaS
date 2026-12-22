#!/usr/bin/env bash
# ============================================================================
# AI Studio 生产部署脚本
# 用法：bash scripts/deploy.sh [域名]
#   - 代码已放置于 /opt/ai-studio/app（调用方先上传/克隆）
#   - 首次运行生成随机密码与密钥（写入 config/.env.production，权限 600）
#   - 幂等：重复运行不会重新生成密钥（避免旧 token 失效）
# 安全：服务器密码、数据库密码、AUTH_SECRET 只落在服务器本地文件，不打印到日志。
# ============================================================================
set -euo pipefail

ROOT="${AI_STUDIO_ROOT:-/opt/ai-studio}"
APP_DIR="$ROOT/app"
CFG_DIR="$ROOT/config"
ENV_FILE="$CFG_DIR/.env.production"
DOMAIN="${1:-ai.example.com}"
PUBLIC_BASE="${PUBLIC_BASE:-http://$DOMAIN}"
COMPOSE="docker compose --env-file $ENV_FILE -f docker-compose.prod.yml"

log()  { echo "[deploy] $(date '+%F %T') $*"; }
die()  { echo "[deploy][错误] $*" >&2; exit 1; }

command -v docker  >/dev/null || die "未找到 docker"
command -v openssl >/dev/null || die "未找到 openssl"
[ -f "$APP_DIR/docker-compose.prod.yml" ] || die "未找到 $APP_DIR/docker-compose.prod.yml，请先上传代码到 $APP_DIR"

mkdir -p "$ROOT"/{app,deploy,config,data,storage,backups,logs,scripts}

# ---------- 生成生产配置（幂等）----------
if [ ! -f "$ENV_FILE" ]; then
  log "首次部署：生成随机密码与密钥"
  MYSQL_PW="$(openssl rand -hex 16)"
  MYSQL_ROOT_PW="$(openssl rand -hex 16)"
  REDIS_PW="$(openssl rand -hex 16)"
  AUTH_SECRET="$(openssl rand -hex 32)"
  ADMIN_PW="$(openssl rand -hex 16)"
  cat > "$ENV_FILE" <<EOF
APP_PUBLIC_BASE=$PUBLIC_BASE
MYSQL_DATABASE=aistudio
MYSQL_USER=aistudio
MYSQL_PASSWORD=$MYSQL_PW
MYSQL_ROOT_PASSWORD=$MYSQL_ROOT_PW
MYSQL_DSN=aistudio:$MYSQL_PW@tcp(ai-studio-mysql:3306)/aistudio?parseTime=true&charset=utf8mb4&loc=Local
REDIS_PASSWORD=$REDIS_PW
AUTH_SECRET=$AUTH_SECRET
AUTH_TOKEN_TTL_HOURS=168
SIGNUP_BONUS_POINTS=100
ADMIN_USERNAME=admin
ADMIN_PASSWORD=$ADMIN_PW
CORS_ORIGIN=
ARK_API_KEY=
OPENAI_API_KEY=
KLING_ACCESS_KEY=
KLING_SECRET_KEY=
LLM_API_KEY=
MOCK_ENABLED=true
EOF
  chmod 600 "$ENV_FILE"
  log "已生成 $ENV_FILE（含管理员 admin 初始密码，登录后请立即到后台修改）"
else
  log "复用已有 $ENV_FILE"
fi

# ---------- 网络 ----------
if ! docker network inspect ai-studio-net >/dev/null 2>&1; then
  log "创建网络 ai-studio-net"
  docker network create ai-studio-net
fi

cd "$APP_DIR"

# ---------- 保留上一个可回滚镜像 ----------
docker tag ai-studio-api:latest       ai-studio-api:previous       2>/dev/null || true
docker tag ai-studio-frontend:latest  ai-studio-frontend:previous  2>/dev/null || true

# ---------- 构建与启动 ----------
log "构建镜像（Go 后端 + Vue 前端）"
$COMPOSE build

log "启动服务"
$COMPOSE up -d

log "等待 MySQL 就绪…"
for _ in $(seq 1 40); do
  if $COMPOSE ps ai-studio-mysql 2>/dev/null | grep -q healthy; then break; fi
  sleep 3
done

# ---------- 现有 nginx 接入 ai-studio 网络（幂等，不重建）----------
if docker inspect nginx >/dev/null 2>&1; then
  if ! docker inspect nginx --format '{{range $k,$v := .NetworkSettings.Networks}}{{$k}}{{"\n"}}{{end}}' 2>/dev/null | grep -q ai-studio-net; then
    log "将现有 nginx 接入 ai-studio-net（不重建容器）"
    docker network connect ai-studio-net nginx
  fi
fi

# ---------- 部署 Nginx 站点配置（先备份，nginx -t 失败立即回滚）----------
NGINX_CONF="$APP_DIR/deploy/nginx-ai-studio.conf"
if [ -f "$NGINX_CONF" ] && docker inspect nginx >/dev/null 2>&1; then
  sed "s/__DOMAIN__/$DOMAIN/g" "$NGINX_CONF" > "$ROOT/deploy/nginx-ai-studio.conf"
  log "备份现有 nginx 站点配置"
  docker exec nginx sh -c 'mkdir -p /etc/nginx/backup && cp /etc/nginx/conf.d/*.conf /etc/nginx/backup/ 2>/dev/null || true'
  docker cp "$ROOT/deploy/nginx-ai-studio.conf" nginx:/etc/nginx/conf.d/ai-studio.conf
  if docker exec nginx nginx -t 2>&1; then
    docker exec nginx nginx -s reload
    log "Nginx 站点已接入并 reload"
  else
    log "nginx -t 校验失败，恢复备份"
    docker exec nginx sh -c 'cp /etc/nginx/backup/*.conf /etc/nginx/conf.d/ 2>/dev/null || true; rm -f /etc/nginx/conf.d/ai-studio.conf'
    docker exec nginx nginx -s reload 2>/dev/null || true
    die "Nginx 配置校验失败，已回滚原配置"
  fi
fi

log "部署完成。访问：$PUBLIC_BASE"
log "后续：bash scripts/health-check.sh 验证；bash scripts/backup.sh 备份"
