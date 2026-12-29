# Flow 15s Ad Studio — Windows PC 桌面工作台

基于 `flow-15s-fast-ad-studio`（v2 闭环升级版）打造的 **Windows 桌面端全链路工作台**（Electron + React + TypeScript + Tailwind CSS + 内置 FFmpeg 分段引擎），完整覆盖 5 阶段电商 15 秒短视频生产闭环。

## 核心能力
- **Stage 1 脚本工坊**：内置 `markets/*.md` 6 槽位国家文化数据包（预置马来西亚、印尼、中国，可可视化新建），一键并行生成 **3 套正交差异化脚本（A / B / C）**，自带 `ALREADY UNCAPPED` 防穿模锁、单卡 `Copy` 与 `Copy All`。支持 **Google Gemini API**、**OpenAI 兼容接口（DeepSeek/通义千问等）** 以及无 Key 离线高标准模板。
- **Stage 2–3 Flow 协同工作区**：右侧内嵌持久化登录态的 **`https://flow.google.com/`** 网页视图，左侧管理 4 关键帧 + 15s 成片 + **单 Beat 局部替换**槽位。点击「发送到 Flow」自动复制 Prompt 并锁定本地 `Downloads` 目录监听，在 Flow 网页端点击下载后**自动捕获并归档到项目槽位**。
- **Stage 4 分段 FFmpeg 剪辑与安全区预览**：内置 **9:16 TikTok Shop / 抖音底部 35% 安全区蒙版**实时预览；严格执行分段独立编码 `seg1..segN.mp4` + `ffprobe` 校验再 concat（避开 FFmpeg 5.x `[0:v]` 缓冲 Bug）；自动裁首帧、切 13–15s 尾循环换高清 CTA 尾卡、`highpass+afftdn` 降噪、`-14.5 LUFS` 响度统一、`PlayRes 1080×1920 / MarginV 680–700` ASS 字幕烧录、并自动生成 `1fps` 15 宫格视觉接触表。
- **Stage 5 六维发布前审核**：按 `致命 / 中等 / 轻微 / 正确 / 风险提示` 分级自动核查香精浓度冲突、马来/印尼串词（`Jeruk/Jahe/Acara/Persik`）、未授权 `Halal` 宣称、留香口径冲突、`1080×1920` 规格与母语盲听提醒，支持一键跳回对应阶段修复。

## Windows 本地运行与打包 `.exe`

### 1. 环境准备（Windows 10/11 x64）
- 安装 **Node.js 20+**
- 安装 **FFmpeg**（确保 `ffmpeg.exe` 与 `ffprobe.exe` 在系统 `PATH` 中，或在软件「设置」里指定路径）

### 2. 开发模式运行
```powershell
cd flow-ad-studio-desktop
npm install
npm run dev
```

### 3. 构建 Windows NSIS 安装包（`.exe`）
```powershell
npm run build:win
```
打包产物会输出在 `release/Flow 15s Ad Studio-Setup-1.0.0-x64.exe`，可直接分发给团队成员双击安装。

### 4. 运行自动化测试与类型检查
```powershell
npm run typecheck
npm test
```
