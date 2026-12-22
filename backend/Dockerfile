# ============================================================================
# AI Studio 后端生产镜像（多阶段构建，Linux amd64）
# 构建：在仓库根目录执行
#   docker build -f backend/Dockerfile -t ai-studio-api:latest .
# ============================================================================

# ---------- 构建阶段 ----------
FROM golang:1.23-alpine AS builder

WORKDIR /src

ARG GOPROXY=https://goproxy.cn,direct
ENV GOPROXY=${GOPROXY} \
    CGO_ENABLED=0 \
    GOOS=linux \
    GOARCH=amd64

# 先复制依赖清单，利用镜像层缓存
COPY backend/go.mod backend/go.sum ./
RUN go mod download

# 复制源码并编译（纯 Go 依赖，无需 CGO）
COPY backend/ ./
RUN go build -trimpath -ldflags="-s -w" -o /out/ai-studio-server ./cmd/server

# ---------- 运行阶段 ----------
FROM alpine:3.20

RUN apk add --no-cache ca-certificates tzdata ffmpeg \
    && addgroup -S app \
    && adduser -S -G app -h /app app \
    && mkdir -p /data/storage \
    && chown -R app:app /data

WORKDIR /app
COPY --from=builder /out/ai-studio-server /app/ai-studio-server

# 非 root 运行
USER app

EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
    CMD wget -q -O /dev/null http://127.0.0.1:8080/api/health || exit 1

ENTRYPOINT ["/app/ai-studio-server"]
