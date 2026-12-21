# 停止 AI Studio 的后端(8080)与前端(5173)进程；MySQL 服务保持运行
$targets = @(8080, 5173)
foreach ($port in $targets) {
  $conns = Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue
  if (-not $conns) {
    Write-Host "[--] $port 未监听"
    continue
  }
  foreach ($c in ($conns | Select-Object -ExpandProperty OwningProcess -Unique)) {
    try {
      $p = Get-Process -Id $c -ErrorAction Stop
      Write-Host ("[..] 停止 {0} (PID {1}) 占用端口 {2}" -f $p.ProcessName, $c, $port)
      Stop-Process -Id $c -Force
    } catch {
      Write-Host "[X] 无法停止 PID $c" -ForegroundColor Yellow
    }
  }
}
Write-Host '[OK] 已停止 8080/5173 上的进程（MySQL 服务未改动）' -ForegroundColor Green
