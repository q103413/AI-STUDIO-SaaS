#!/usr/bin/env bash
# ============================================================================
# AI Studio 备份脚本
# 用法：bash scripts/backup.sh
# 备份：MySQL 全量 / storage 用户文件 / 生产配置
# 保留策略：默认保留最近 7 份（BACKUP_KEEP 可覆盖）
# 备份目录：/opt/ai-studio/backups/
# ============================================================================
set -euo pipefail

ROOT="${AI_STUDIO_ROOT:-/opt/ai-studio}"
BACKUP_DIR="$ROOT/backups"
ENV_FILE="$ROOT/config/.env.production"
STAMP="$(date +%Y%m%d_%H%M%S)"
KEEP="${BACKUP_KEEP:-7}"

mkdir -p "$BACKUP_DIR"
log() { echo "[backup] $(date '+%F %T') $*"; }

# ---------- MySQL ----------
log "备份 MySQL（aistudio）"
docker exec ai-studio-mysql sh -c 'exec mysqldump -uroot -p"$MYSQL_ROOT_PASSWORD" --single-transaction --routines --triggers aistudio' \
  > "$BACKUP_DIR/mysql-$STAMP.sql" 2>"$BACKUP_DIR/mysql-$STAMP.err"
if [ -s "$BACKUP_DIR/mysql-$STAMP.sql" ]; then
  gzip -f "$BACKUP_DIR/mysql-$STAMP.sql"
  log "MySQL 备份完成：mysql-$STAMP.sql.gz"
else
  rm -f "$BACKUP_DIR/mysql-$STAMP.sql"
  log "MySQL 备份失败，详见 mysql-$STAMP.err"
fi

# ---------- storage（用户上传素材 + AI 生成产物）----------
log "备份 storage 卷"
STORAGE_VOL=$(docker volume ls --format '{{.Name}}' | grep -E 'ai-studio.*storage' | head -1)
if [ -n "$STORAGE_VOL" ] && docker volume inspect "$STORAGE_VOL" >/dev/null 2>&1; then
  docker run --rm \
    -v "$STORAGE_VOL":/data:ro \
    -v "$BACKUP_DIR":/backup \
    alpine sh -c "tar czf /backup/storage-$STAMP.tar.gz -C /data ." 2>/dev/null \
    && log "storage 备份完成：storage-$STAMP.tar.gz（卷 $STORAGE_VOL）" \
    || log "storage 备份失败"
else
  log "storage 卷不存在，跳过"
fi

# ---------- 生产配置 ----------
if [ -f "$ENV_FILE" ]; then
  cp -p "$ENV_FILE" "$BACKUP_DIR/env-$STAMP.bak"
  chmod 600 "$BACKUP_DIR/env-$STAMP.bak"
  log "配置备份完成：env-$STAMP.bak（含密钥，权限 600）"
fi

# ---------- 保留策略 ----------
for prefix in mysql storage env; do
  ls -1t "$BACKUP_DIR"/$prefix-* 2>/dev/null | tail -n +$((KEEP + 1)) | xargs -r rm -f
done

log "备份完成，目录：$BACKUP_DIR"
echo ""
echo "== 异地备份建议 =="
echo "  将 $BACKUP_DIR 定期同步到对象存储（阿里云 OSS）或另一台机器，例如："
echo "  rsync -az $BACKUP_DIR/ user@backup-host:/backup/ai-studio/"
echo "  或使用 rclone 同步到 OSS/S3。生产环境强烈建议配置异地备份。"
