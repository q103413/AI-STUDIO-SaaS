# 前端开发模式：Vite dev server（热更新）
$ErrorActionPreference = 'Stop'
$frontend = 'C:\aistudio\frontend'
$npmCmd   = 'C:\dev\nodejs\npm.cmd'

Push-Location $frontend
try {
  if (-not (Test-Path (Join-Path $frontend 'node_modules'))) {
    Write-Host '[..] 安装依赖（npmmirror）' -ForegroundColor Cyan
    & $npmCmd install --registry=https://registry.npmmirror.com
  }
  Write-Host '[OK] http://127.0.0.1:5173' -ForegroundColor Green
  & $npmCmd run dev
} finally {
  Pop-Location
}
