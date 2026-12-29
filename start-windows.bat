@echo off
chcp 65001 >nul
title Flow 15s Ad Studio - Windows 启动器

echo ===================================================
echo   Flow 15s Ad Studio — 多产品并行短视频制作工作台
echo ===================================================
echo.

where node >nul 2>nul
if %errorlevel% neq 0 (
  echo [错误] 未检测到 Node.js，请先安装 Node.js 20+ (https://nodejs.org/)
  pause
  exit /b 1
)

if not exist "node_modules" (
  echo [1/2] 首次运行，正在安装依赖 (npm install)...
  call npm install
  if %errorlevel% neq 0 (
    echo [错误] 依赖安装失败，请检查网络连接或代理设置。
    pause
    exit /b 1
  )
)

echo [2/2] 正在启动 Windows 桌面工作台...
call npm run dev
pause
