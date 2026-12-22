# ============================================================================
# AI Studio 前端生产镜像（多阶段构建）
# 构建：在仓库根目录执行
#   docker build -f frontend/Dockerfile -t ai-studio-frontend:latest .
# ============================================================================

# ---------- 构建阶段 ----------
FROM node:22-alpine AS builder

WORKDIR /src

# 先复制依赖清单，利用镜像层缓存
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci --registry=https://registry.npmmirror.com

# 复制源码并构建（不含任何 API Key）
COPY frontend/ ./
RUN npm run build

# ---------- 运行阶段 ----------
FROM nginx:1.27-alpine

COPY frontend/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=builder /src/dist /usr/share/nginx/html

EXPOSE 80

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
    CMD wget -q -O /dev/null http://127.0.0.1/ || exit 1
