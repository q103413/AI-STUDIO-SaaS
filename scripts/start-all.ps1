# AI Studio 一键启动：MySQL(3307) -> Redis(6379) -> 后端(8080) -> 前端(5173)
# 用法：右键“使用 PowerShell 运行”，或  powershell -ExecutionPolicy Bypass -File C:\aistudio\scripts\start-all.ps1

param(
  [switch]$BackendOnly,
  [switch]$FrontendOnly
)

$ErrorActionPreference = 'Stop'
$root       = 'C:\aistudio'
$backend    = Join-Path $root 'backend'
$frontend   = Join-Path $root 'frontend'
$exe        = Join-Path $backend 'bin\ai-studio-server.exe'
$goExe      = 'C:\Program Files\Go\bin\go.exe'
$nodeExe    = 'C:\dev\nodejs\node.exe'
$npmCmd     = 'C:\dev\nodejs\npm.cmd'
$redisExe   = Join-Path $root 'tools\redis\redis-8.12.2\redis-server.exe'

# 子进程会继承本进程的环境变量；先把本机工具目录补进 PATH，
# 否则新开的窗口里 ffmpeg / node 可能找不到（系统 PATH 更新不会影响已在运行的进程）
$toolPaths = @('C:\dev\nodejs', 'C:\dev\ffmpeg\bin', 'C:\dev\mysql\bin', 'C:\dev\nginx', (Split-Path $redisExe))
$env:Path = ($toolPaths -join ';') + ';' + $env:Path

function Test-Port([int]$Port) {
  try {
    $c = New-Object Net.Sockets.TcpClient
    $c.Connect('127.0.0.1', $Port)
    $c.Close()
    return $true
  } catch { return $false }
}

function Wait-Port([int]$Port, [int]$Seconds = 40) {
  for ($i = 0; $i -lt $Seconds; $i++) {
    if (Test-Port $Port) { return $true }
    Start-Sleep -Seconds 1
  }
  return $false
}

Write-Host '=== AI Studio 启动检查 ===' -ForegroundColor Cyan

# 1) MySQL
if (-not $FrontendOnly) {
  $svc = Get-Service 'MySQL-AIStudio' -ErrorAction SilentlyContinue
  if ($null -eq $svc) {
    Write-Host '[X] 未找到服务 MySQL-AIStudio，请先初始化数据库（见 README 的“数据库”章节）' -ForegroundColor Red
    exit 1
  }
  if ($svc.Status -ne 'Running') {
    Write-Host '[..] 启动 MySQL-AIStudio 服务'
    Start-Service 'MySQL-AIStudio'
  }
  if (-not (Wait-Port 3307 30)) {
    Write-Host '[X] MySQL 3307 端口未就绪' -ForegroundColor Red
    exit 1
  }
  Write-Host '[OK] MySQL 127.0.0.1:3307' -ForegroundColor Green

  # 2) Redis
  if (-not (Test-Port 6379)) {
    if (Test-Path $redisExe) {
      Write-Host '[..] 启动 Redis'
      Start-Process -FilePath $redisExe -ArgumentList '--port', '6379', '--save', '' -WorkingDirectory (Split-Path $redisExe) -WindowStyle Hidden
      if (-not (Wait-Port 6379 20)) {
        Write-Host '[X] Redis 启动失败（6379 未监听）' -ForegroundColor Red
        exit 1
      }
    } else {
      Write-Host "[X] 未找到 redis-server.exe：$redisExe" -ForegroundColor Red
      exit 1
    }
  }
  Write-Host '[OK] Redis 127.0.0.1:6379' -ForegroundColor Green
}

# 3) 后端
if (-not $FrontendOnly) {
  if (-not (Test-Path $exe)) {
    Write-Host '[..] 未找到后端二进制，开始编译'
    $env:Path = 'C:\dev\nodejs;' + $env:Path
    $env:GOPROXY = 'https://goproxy.cn,direct'
    Push-Location $backend
    & $goExe build -o $exe .\cmd\server
    Pop-Location
  }
  if (Test-Port 8080) {
    Write-Host '[OK] 后端已在 8080 运行，跳过'
  } else {
    Write-Host '[..] 启动后端（新窗口输出日志）'
    Start-Process -FilePath 'powershell.exe' -ArgumentList '-NoExit', '-Command', "`$host.UI.RawUI.WindowTitle='AI Studio Backend'; Set-Location '$backend'; & '$exe'" -WindowStyle Normal
    if (-not (Wait-Port 8080 40)) {
      Write-Host '[X] 后端 8080 启动失败，请查看那个新窗口的日志' -ForegroundColor Red
      exit 1
    }
    Write-Host '[OK] 后端 http://127.0.0.1:8080' -ForegroundColor Green
  }
}

# 4) 前端
if (-not $BackendOnly) {
  if (-not (Test-Path (Join-Path $frontend 'node_modules'))) {
    Write-Host '[..] 首次运行，安装前端依赖（npmmirror 镜像）'
    Push-Location $frontend
    & $npmCmd install --registry=https://registry.npmmirror.com
    Pop-Location
  }
  if (Test-Port 5173) {
    Write-Host '[OK] 前端已在 5173 运行，跳过'
  } else {
    Write-Host '[..] 启动前端 Vite（新窗口输出日志）'
    Start-Process -FilePath 'powershell.exe' -ArgumentList '-NoExit', '-Command', "`$host.UI.RawUI.WindowTitle='AI Studio Frontend'; Set-Location '$frontend'; & '$npmCmd' run dev" -WindowStyle Normal
    if (-not (Wait-Port 5173 60)) {
      Write-Host '[X] 前端 5173 启动失败，请查看那个新窗口的日志' -ForegroundColor Red
      exit 1
    }
    Write-Host '[OK] 前端 http://127.0.0.1:5173' -ForegroundColor Green
  }
}

Write-Host ''
Write-Host '=== 就绪 ===' -ForegroundColor Cyan
try {
  $h = Invoke-RestMethod 'http://127.0.0.1:8080/api/health' -TimeoutSec 5
  Write-Host ("健康检查 mysql={0} redis={1} ffmpeg={2}" -f $h.mysql.ok, $h.redis.ok, $h.ffmpeg.ok)
} catch { Write-Host '健康检查失败（可稍后手动访问 /api/health）' -ForegroundColor Yellow }
Write-Host '工作台：http://127.0.0.1:5173'
