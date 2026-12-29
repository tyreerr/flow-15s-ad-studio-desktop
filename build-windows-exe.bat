@echo off
chcp 65001 >nul
title Flow 15s Ad Studio - Windows EXE 打包工具

echo ===================================================
echo   正在构建 Windows x64 NSIS 安装包 (.exe)
echo ===================================================
echo.

if not exist "node_modules" (
  echo [1/2] 正在安装依赖...
  call npm install
)

echo [2/2] 正在编译并打包 Windows .exe 安装包...
call npm run build:win
if %errorlevel% equ 0 (
  echo.
  echo [完成] 安装包已生成在 release\ 目录！
  explorer release
) else (
  echo [错误] 打包失败，请查看上方报错信息。
)
pause
