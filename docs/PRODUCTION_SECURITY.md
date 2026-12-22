# AI Studio 生产环境安全清单（Round 13）

> 本文档记录生产部署的安全改造与验证方式。改造以「不破坏 12 轮既有功能」为前提，仅在 `APP_ENV=production` 下生效，本地开发模式行为不变。

## 1. 已完成的代码级改造

| 改造项 | 文件 | 行为 |
|---|---|---|
| 生产拒绝默认 AUTH_SECRET | `backend/cmd/server/main.go` | `production` 且 AUTH_SECRET 为开发默认值时启动即失败 |
| 生产禁用 demo 管理员 | `backend/cmd/server/main.go`、`backend/internal/seed/seed.go` | 生产改走 `EnsureAdminUser`（读 `ADMIN_USERNAME/ADMIN_PASSWORD`），不创建 `demo/demo123456` |
| 生产禁用模拟充值 | `backend/internal/api/points.go` | `POST /api/points/recharge` 返回 403 |
| CORS 收紧 | `backend/internal/api/router.go`、`config.go` | 生产同源关闭 CORS；跨域用 `CORS_ORIGIN` 限定 |
| 上传扩展名白名单 | `backend/internal/api/handlers.go` | 仅允许图片/视频/文档/3D/音频扩展名 |
| SSE 项目归属校验 | `backend/internal/api/events.go` | 订阅指定 `project_id` 时校验归属 |

## 2. 配置级安全

- `AUTH_SECRET`、`MYSQL_PASSWORD`、`MYSQL_ROOT_PASSWORD`、`REDIS_PASSWORD`、`ADMIN_PASSWORD` 全部由 `scripts/deploy.sh` 用 `openssl rand` 生成，写入 `/opt/ai-studio/config/.env.production`（权限 600）。
- `.env.production` 已在 `.gitignore` 排除，**不入 Git、不入镜像、不入前端**。
- 模型 API Key 只存服务器后端环境变量，浏览器端不保存。

## 3. 仓库清理（不重写历史）

- 新增 `.dockerignore`、`.env.production.example`；更新 `.gitignore` 排除 `frontend/dist/`、`backend/bin/`、`backend/storage/`、`.env.production`。
- `git rm --cached` 移除已追踪的 `backend/bin/*.exe`、`frontend/dist/`（50 文件）、`backend/storage/out/`（12 个用户文件），磁盘文件保留、历史不动。

## 4. 已知不适用 / 待后续接入

- `deploy/seed-data.sql` 含 `DROP TABLE` + 演示数据，**严禁生产导入**，仅作本地/历史快照。
- 未接入真实支付：充值接口生产已禁用，界面如实标注，不产生真实积分。
- 未接入真实模型：对应厂商在 `/api/providers` 与模型列表 `provider_ready=false`，界面显示「未配置 Key / Preview」。
- 香港服务器无 Swap、内存 3.5 GiB：新容器均设资源上限（MySQL 512M、Redis 128M、API 512M、前端 64M），不修改既有 Zabbix/RabbitMQ。

## 5. 验证方式

部署后执行：

```bash
# 1) 演示账号应不存在
curl -s -X POST http://127.0.0.1:8080/api/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"username":"demo","password":"demo123456"}'   # 期望 401

# 2) 模拟充值应被拒绝（需先登录拿到 token）
curl -s -X POST http://127.0.0.1:8080/api/points/recharge \
  -H "Authorization: Bearer <token>" -H 'Content-Type: application/json' \
  -d '{"package_id":"starter"}'                      # 期望 403

# 3) 健康检查
curl -s http://127.0.0.1:8080/api/health
```
