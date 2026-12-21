# 后端开发模式：编译并前台运行（Ctrl+C 退出）
$ErrorActionPreference = 'Stop'
$root    = 'C:\aistudio'
$backend = Join-Path $root 'backend'
$exe     = Join-Path $backend 'bin\ai-studio-server.exe'
$goExe   = 'C:\Program Files\Go\bin\go.exe'

$env:Path   = 'C:\dev\nodejs;C:\dev\mysql\bin;' + $env:Path
$env:GOPROXY = 'https://goproxy.cn,direct'

Push-Location $backend
try {
  Write-Host '[..] go build -> bin\ai-studio-server.exe' -ForegroundColor Cyan
  & $goExe build -o $exe .\cmd\server
  if ($LASTEXITCODE -ne 0) { throw '编译失败' }
  Write-Host '[OK] 启动后端 http://127.0.0.1:8080' -ForegroundColor Green
  & $exe
} finally {
  Pop-Location
}
