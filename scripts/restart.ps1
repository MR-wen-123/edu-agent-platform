# 强制结束占用 3000 端口的进程并启动服务
$ErrorActionPreference = "SilentlyContinue"
$port = if ($env:PORT) { [int]$env:PORT } else { 3000 }
$root = Split-Path -Parent (Split-Path -Parent $MyInvocation.MyCommand.Path)
Set-Location $root

$conns = Get-NetTCPConnection -LocalPort $port -ErrorAction SilentlyContinue
if ($conns) {
    $procIds = $conns.OwningProcess | Sort-Object -Unique
    foreach ($procId in $procIds) {
        if ($procId -gt 0) {
            Stop-Process -Id $procId -Force -ErrorAction SilentlyContinue
            Write-Host "已结束进程 PID: $procId (端口 $port)"
        }
    }
    Start-Sleep -Seconds 1
} else {
    Write-Host "端口 $port 当前无占用"
}

Write-Host "正在启动服务..."
node server.js
