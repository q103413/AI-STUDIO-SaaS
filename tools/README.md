# tools 目录说明

这里的 **运行时二进制** 体积太大（约 1.3 GB），不进 GitHub / Gitee 仓库，需要时按下面的来源自己下载解压到本目录：

| 目录 | 内容 | 版本 | 来源 |
| --- | --- | --- | --- |
| `tools\mysql` | MySQL 8 解压版（`bin\mysqld.exe` / `mysql.exe` / `mysqldump.exe`） | 8.0.x | https://dev.mysql.com/downloads/mysql/ → ZIP Archive |
| `tools\redis\redis-8.12.2` | Redis for Windows | 8.12.2 | https://github.com/redis-windows/redis-windows/releases |
| `tools\nginx` | Nginx for Windows（可选，反向代理 80 端口） | 1.27.x | https://nginx.org/en/download.html |
| `tools\ffmpeg\bin` | ffmpeg（视频合成、抽帧、封面） | 7.x | https://www.gyan.dev/ffmpeg/builds/ （essentials） |

装完后的目录结构要能被 `scripts\start-all.ps1` 找到，路径都写死在该脚本里：

```text
C:\aistudio\tools\mysql\bin\mysqld.exe
C:\aistudio\tools\redis\redis-8.12.2\redis-server.exe
C:\aistudio\tools\nginx\nginx.exe
C:\aistudio\tools\ffmpeg\bin\ffmpeg.exe
```

## 入库的脚本（这两类文件已强制加入仓库）

| 文件 | 作用 |
| --- | --- |
| `make-thumbs.ps1` | 批量生成场景示例库缩略图：下载 `public\thumbs` 需要的原图 → 居中裁切成 4:3 → 缩放到 640×480 → 存 JPEG q82。改示例库配图时直接改脚本里的 URL 表再跑一遍。 |

> `.gitignore` 里 `tools/` 整目录被忽略，所以只对 `*.ps1` / `*.md` 做了 `git add -f`。新增其它需要入库的小文件（脚本、配置模板）同样用 `git add -f tools\<文件名>`，别把运行时二进制塞进来。
