@echo off
chcp 65001 >nul
rem 姓名：张轩铭 | 学号：24001010312 | 时间：2026-11-30 | 大模型：DeepSeek-V4.1-Flash
rem 说明：一键启动后端服务（端口 9312），启动完成后自动打开前端首页
title AI 办公重复文本清理工具 - 启动器
setlocal

cd /d "%~dp0backend"

where node >nul 2>nul
if errorlevel 1 (
  echo [错误] 未检测到 Node.js，请先安装 Node.js 后重试。
  pause
  exit /b 1
)

rem 首次运行：安装后端依赖（优先 cnpm，失败改用 npm）
if not exist "node_modules\express" (
  echo [1/3] 未检测到依赖，正在安装...
  where cnpm >nul 2>nul
  if errorlevel 1 (
    call npm i
  ) else (
    call cnpm i
    if errorlevel 1 call npm i
  )
) else (
  echo [1/3] 依赖已就绪。
)

echo [2/3] 正在启动后端服务 http://localhost:9312 ...
netstat -ano | findstr ":9312" | findstr "LISTENING" >nul
if errorlevel 1 (
  start "zhang_backend" cmd /k "node app.js"
) else (
  echo       端口 9312 已在监听，跳过重复启动。
)

ping -n 4 127.0.0.1 >nul

echo [3/3] 正在打开前端首页...
start "" "http://localhost:9312/"

echo 完成。关闭后端服务窗口即可停止服务。
ping -n 3 127.0.0.1 >nul
endlocal
