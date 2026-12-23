# AI Studio 生产部署手册

## 第 14 轮前端增量发布

本轮更新 Vue 源码、依赖锁文件和静态素材，无需修改生产密钥、后端、数据库或网关配置。构建和浏览器检查见[创作指南](CREATIVE_STUDIOS.md#开发与验收)。

1. 在 `frontend` 目录用锁文件安装依赖，通过类型检查后构建。保存完整输出目录，包含 `index.html`、哈希资源、主视觉、缩略图及两份三维场景。
2. 发布前记录线上前端容器使用的镜像 ID，给该镜像打独立的回滚标签。归档前端源目录，验证归档可读。构建候选镜像并检查内部 Nginx 配置。
3. 通过现有生产 Compose 项目只更新 `ai-studio-frontend` 服务。使用本地已验证镜像时设置 `--no-deps --no-build --pull never`。不要用整套服务重启代替前端切换。
4. 比对线上首页和主脚本校验值，检查样式、异步脚本、`/heroes/eclipse.webp`、`/splats/saturn.splat` 以及 `/api/health`。从公网运行访客测试，核对 API、MySQL、Redis 的容器 ID 和启动时间没有改变。
5. 回滚时用保留的旧镜像恢复 Compose 使用的前端标签，只重建前端服务。按需要恢复对应的前端源目录，并重复上一步的检查。

公网 HTTPS 和服务器回环 HTTPS 需要分别验证。站点协议、域名或端口变化时，浏览器将使用另一份本地作品库。切换前提示体验者下载重要作品。

## 第 13 轮部署基线


> 目标环境：香港阿里云 ECS，Ubuntu 22.04.5 LTS，Docker 29.x。
> 本文档记录从 Windows 原生开发模式改造为 Docker 生产系统，并部署到 `8.218.133.122` 的完整流程与运维说明。

---

## 1. 部署架构

```
浏览器 ── HTTP ──▶ 现有 nginx（80/443，不重建）
                      └─ ai-studio.conf（新增站点）
                          ├─ /        → ai-studio-frontend（Nginx 静态 + SPA fallback）
                          ├─ /api/    → ai-studio-api（Go + 进程内 Worker + FFmpeg，SSE buffering off）
                          └─ /media/  → ai-studio-api（媒体产物）

Docker 网络：ai-studio-net（bridge）
容器：ai-studio-frontend / ai-studio-api / ai-studio-mysql / ai-studio-redis
Volume：ai-studio-mysql-data / ai-studio-redis-data / ai-studio-storage
```

- 不新建绑定 80/443 的 Nginx 容器；不映射公网 3306/6379。
- Worker 为后端进程内 goroutine，**不单独部署**。
- 现有 zabbix-web/zabbix-server/zabbix-agent/zabbix-mysql/nginx/rabbitmq 全部保持不动。

---

## 2. 目录结构（服务器 `/opt/ai-studio`）

```
/opt/ai-studio/
├── app/               # 项目代码（含 docker-compose.prod.yml / Dockerfile / deploy / scripts）
├── deploy/            # 生成的 Nginx 站点配置
├── config/            # .env.production（含随机密钥，权限 600，不入库）
├── data/              # 预留：宿主机数据（当前用 Docker Volume）
├── storage/           # 预留：用户文件（当前用 ai-studio-storage 卷）
├── backups/           # MySQL / storage / 配置备份
├── logs/              # 预留：宿主机日志
└── scripts/           # deploy.sh / health-check.sh / backup.sh / rollback.sh
```

---

## 3. 部署步骤

### 3.1 上传代码

本地打包（排除 `.git`、`node_modules`、`storage`、`bin`、`dist`、`.env*`）后上传到服务器 `/opt/ai-studio/app/`，或服务器上 `git clone` 后 `git checkout` 到目标提交。

### 3.2 一键部署

```bash
cd /opt/ai-studio/app
bash scripts/deploy.sh [域名]      # 首次运行自动生成随机密码与密钥
```

`deploy.sh` 幂等：重复运行复用已有 `.env.production`，不会重刷密钥导致旧 token 失效；每次构建前把当前镜像另存为 `*-previous` 供回滚。

### 3.3 首次部署后必做

1. 查看管理员初始密码：`grep ADMIN_PASSWORD /opt/ai-studio/config/.env.production`
2. 用 `admin / <初始密码>` 登录后，**立即到后台修改密码**。
3. 运行 `bash scripts/health-check.sh` 验证全部通过。

---

## 4. 运维命令

```bash
# 查看状态
docker compose --env-file /opt/ai-studio/config/.env.production \
  -f docker-compose.prod.yml ps

# 查看资源
docker stats

# 查看日志
docker compose --env-file /opt/ai-studio/config/.env.production \
  -f docker-compose.prod.yml logs -f api

# 重启 API
docker compose --env-file /opt/ai-studio/config/.env.production \
  -f docker-compose.prod.yml restart api

# 更新部署（拉新代码后）
cd /opt/ai-studio/app && bash scripts/deploy.sh

# 备份
bash scripts/backup.sh

# 健康检查
bash scripts/health-check.sh

# 回滚到上一个镜像
bash scripts/rollback.sh
```

---

## 5. 生产安全（已落实）

| 项 | 处理 |
|---|---|
| AUTH_SECRET | 部署时 `openssl rand -hex 32` 生成；生产模式拒绝使用开发默认值 |
| demo 管理员 | 生产模式禁用 `EnsureDemoUser`，改由 `ADMIN_USERNAME/ADMIN_PASSWORD` 创建 |
| 模拟充值 | 生产模式 `POST /api/points/recharge` 返回 403 |
| CORS | 生产同源部署默认关闭；跨域用 `CORS_ORIGIN` 限定 |
| 上传扩展名 | 白名单校验 |
| SSE 归属 | 订阅指定项目时校验归属 |
| 数据库 | 独立实例 + 独立账号 + 随机密码 + utf8mb4 + 仅内网 |
| Redis | 独立容器 + 密码 + AOF + `noeviction` + 不映射公网 |
| 密钥存储 | 只落在服务器 `.env.production`（600），不入 Git / 镜像 / 前端 |

未接入真实模型的功能在界面如实标注「未配置 Key / Demo / Preview」，不虚报成功；无真实支付前禁止通过模拟充值产生真实积分。

---

## 6. 备份与回滚

- 备份：`bash scripts/backup.sh`（MySQL 全量 + storage 卷 + 配置），默认保留 7 份。
- 异地：将 `/opt/ai-studio/backups/` 定期 `rsync` / `rclone` 到 OSS/S3/另一台机器。
- 回滚：`bash scripts/rollback.sh`（恢复 `*-previous` 镜像；**不删库、不删卷、不清用户文件**）。

---

## 7. HTTPS 上线（待域名与证书）

当前无真实域名，先用 `http://8.218.133.122` 验证。域名与证书到位后：

1. 证书放入现有 nginx 容器可访问目录（如 `/etc/nginx/ssl/`）。
2. 编辑 `deploy/nginx-ai-studio.conf`，启用文件末尾注释的 443 server 块，并把 80 改为跳转。
3. `docker exec nginx nginx -t && docker exec nginx nginx -s reload`。
4. 把 `.env.production` 的 `APP_PUBLIC_BASE` 改为 `https://域名`，重启 `ai-studio-api`。

---

## 8. 常见排错

| 现象 | 排查 |
|---|---|
| 容器 unhealthy | `docker ps`、`docker inspect <容器> --format '{{.State.Health}}'`、`docker compose logs <服务>` |
| 后端起不来 | `docker compose logs api`；确认 MySQL/Redis healthy、`.env.production` 的 DSN/密码一致 |
| 前端 404 | 确认前端容器 SPA fallback；确认 nginx 已 `docker network connect ai-studio-net nginx` |
| SSE 收不到进度 | 确认 nginx `proxy_buffering off`、`X-Accel-Buffering no` |
| 内存告警 | `docker stats`；确认资源限制生效；不要动 Zabbix/RabbitMQ |
