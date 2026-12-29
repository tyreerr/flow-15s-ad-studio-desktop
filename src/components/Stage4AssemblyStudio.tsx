import React, { useState } from 'react';
import {
  Clapperboard,
  Eye,
  EyeOff,
  FolderOpen,
  Layers,
  Music,
  PackageCheck,
  Play,
  ShieldCheck,
  Terminal,
  Zap,
} from 'lucide-react';
import type {
  AdProject,
  AdScript,
  AssemblyOptions,
  AssemblyResult,
  OverlayCardKind,
  PlatformSafeZonePreset,
} from '../../shared/types';
import { getBridge } from '../lib/bridge';

interface Props {
  project: AdProject;
  script: AdScript | undefined;
  onRunAssembly: (options: AssemblyOptions) => Promise<AssemblyResult>;
  onEnqueueAssembly: (options: AssemblyOptions) => Promise<void>;
}

const SAFE_ZONE_PRESETS: Record<
  PlatformSafeZonePreset,
  { label: string; topPct: number; bottomPct: number; rightPct: number; defaultMarginV: number }
> = {
  'tiktok-shop-35': { label: 'TikTok Shop 挂车 (底 35%)', topPct: 15, bottomPct: 35, rightPct: 15, defaultMarginV: 690 },
  'reels-32': { label: 'Reels / 一稿通发 (底 32%)', topPct: 12, bottomPct: 32, rightPct: 15, defaultMarginV: 630 },
  'feed-22': { label: '普通信息流 (底 22%)', topPct: 12, bottomPct: 22, rightPct: 15, defaultMarginV: 450 },
};

export const Stage4AssemblyStudio: React.FC<Props> = ({
  project,
  script,
  onRunAssembly,
  onEnqueueAssembly,
}) => {
  const [showSafeZoneMask, setShowSafeZoneMask] = useState(true);
  const [safeZonePreset, setSafeZonePreset] = useState<PlatformSafeZonePreset>('tiktok-shop-35');
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<AssemblyResult | null>(null);
  const [previewSubIdx, setPreviewSubIdx] = useState(0);

  const [trimStartSec, setTrimStartSec] = useState(0.35);
  const [enableTailLoopCut, setEnableTailLoopCut] = useState(true);
  const [endcardDurationSec, setEndcardDurationSec] = useState(2.5);
  const [enableDenoise, setEnableDenoise] = useState(true);
  const [enableRoomToneBed, setEnableRoomToneBed] = useState(true);
  const [enableAigcBadge, setEnableAigcBadge] = useState(project.sku.targetMarketId === 'china');
  const [exportSixPackDelivery, setExportSixPackDelivery] = useState(true);
  const [enableTts, setEnableTts] = useState(true);
  const [bgmPath, setBgmPath] = useState('');
  const [bgmVolume, setBgmVolume] = useState(0.16);
  const [marginV, setMarginV] = useState(690);
  const [eyebrowText, setEyebrowText] = useState(`${project.sku.productName} | ${project.sku.concentrationOrSpec}`);

  const [overlayKind, setOverlayKind] = useState<OverlayCardKind>('cta-pill');
  const [originalPrice, setOriginalPrice] = useState('RM 89.00');
  const [salePrice, setSalePrice] = useState('RM 39.90');
  const [countdownText, setCountdownText] = useState('Payday Flash Sale · 限时特惠');
  const [ctaButtonText, setCtaButtonText] = useState(
    project.sku.targetMarketId === 'china' ? '左下角小黄车立即抢 >' : 'Klik Beg Kuning >'
  );

  if (!script) {
    return (
      <div className="h-full flex items-center justify-center text-slate-400 text-sm">
        请先在 Stage 1 生成脚本。
      </div>
    );
  }

  const preset = SAFE_ZONE_PRESETS[safeZonePreset];

  const handlePresetChange = (next: PlatformSafeZonePreset) => {
    setSafeZonePreset(next);
    setMarginV(SAFE_ZONE_PRESETS[next].defaultMarginV);
  };

  const buildOptions = (): AssemblyOptions => ({
    projectId: project.id,
    scriptId: script.id,
    safeZonePreset,
    trimStartSec,
    enableTailLoopCut,
    endcardDurationSec,
    enableDenoise,
    enableRoomToneBed,
    enableAigcBadge,
    exportSixPackDelivery,
    enableTts,
    ttsRate: '+12%',
    bgmPath: bgmPath || undefined,
    bgmVolume,
    marginV,
    eyebrowText,
    ctaHeadline: project.sku.productName,
    ctaSubtext: project.sku.sellingPoints.slice(0, 40),
    ctaButtonText,
    overlayCard: {
      kind: overlayKind,
      title: project.sku.productName,
      subtitle: project.sku.concentrationOrSpec,
      originalPrice,
      salePrice,
      countdownText,
      buttonText: ctaButtonText,
    },
  });

  const handleAssemble = async () => {
    setRunning(true);
    try {
      const res = await onRunAssembly(buildOptions());
      setResult(res);
    } finally {
      setRunning(false);
    }
  };

  const pickBgm = async () => {
    const bridge = getBridge();
    if (!bridge) return;
    const picked = await bridge.pickFile([{ name: 'Audio', extensions: ['mp3', 'wav', 'm4a', 'aac'] }]);
    if (picked) setBgmPath(picked);
  };

  const subtitleBottomPct = Math.round((marginV / 1920) * 100);
  const activeSubtitle =
    script.subtitles[previewSubIdx]?.text || script.subtitles[0]?.text || 'Sembur dua kali, terus wangi lembut!';

  return (
    <div className="grid grid-cols-12 gap-4 h-full overflow-hidden">
      {/* Left: 9:16 Safe-Zone Vertical Monitor with 3-Tier Platform Presets */}
      <div className="col-span-4 flex flex-col items-center justify-between bg-slate-900/70 border border-slate-800 rounded-xl p-4 overflow-y-auto">
        <div className="w-full space-y-2 mb-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-200">1080×1920 竖屏监看器</span>
            <button
              type="button"
              onClick={() => setShowSafeZoneMask((v) => !v)}
              className={`flex items-center gap-1 px-2 py-1 rounded text-[11px] font-medium cursor-pointer ${
                showSafeZoneMask
                  ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                  : 'bg-slate-800 text-slate-400'
              }`}
            >
              {showSafeZoneMask ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
              安全区蒙版
            </button>
          </div>

          {/* 3-Tier Platform Safe-Zone Preset Switcher */}
          <div className="grid grid-cols-3 gap-1 bg-slate-950 p-1 rounded-lg border border-slate-800 text-[10px]">
            {(Object.keys(SAFE_ZONE_PRESETS) as PlatformSafeZonePreset[]).map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => handlePresetChange(k)}
                className={`py-1 px-1.5 rounded font-medium cursor-pointer truncate ${
                  safeZonePreset === k ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {k === 'tiktok-shop-35' ? '挂车 35%' : k === 'reels-32' ? 'Reels 32%' : '信息流 22%'}
              </button>
            ))}
          </div>
        </div>

        <div className="relative w-[270px] h-[480px] rounded-2xl overflow-hidden bg-slate-950 border-2 border-slate-700 shadow-2xl shrink-0">
          {script.assembledVideoPath ? (
            <video
              key={script.assembledVideoPath}
              src={`file://${script.assembledVideoPath}`}
              controls
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-b from-slate-900 via-slate-950 to-slate-900 text-center px-6">
              <Clapperboard className="w-8 h-8 text-indigo-400/50 mb-2" />
              <div className="text-xs text-slate-300 font-medium">竖屏成片监看器</div>
              <div className="text-[10px] text-slate-500 mt-1">
                {script.rawVideoPath ? '已导入 15s 原始视频' : '点击右侧字幕轨道可实时预演安全区'}
              </div>
            </div>
          )}

          {enableAigcBadge && (
            <div className="pointer-events-none absolute top-2.5 left-2.5 px-1.5 py-0.5 rounded bg-black/70 text-[9px] text-slate-200 border border-white/15">
              内容由 AI 生成
            </div>
          )}

          {eyebrowText && (
            <div className="pointer-events-none absolute left-3 right-3 text-center" style={{ top: '6.5%' }}>
              <span className="inline-block px-2 py-0.5 rounded bg-black/60 text-[10px] font-semibold text-slate-100 border border-white/10">
                {eyebrowText}
              </span>
            </div>
          )}

          <div
            className="pointer-events-none absolute left-3 right-3 text-center transition-all"
            style={{ bottom: `${subtitleBottomPct}%` }}
          >
            <span className="inline-block px-2 py-1 rounded bg-black/65 text-xs font-bold text-white shadow">
              {activeSubtitle}
            </span>
          </div>

          {showSafeZoneMask && (
            <>
              <div
                className="pointer-events-none absolute left-0 right-0 top-0 bg-amber-500/10 border-b border-dashed border-amber-400/50"
                style={{ height: `${preset.topPct}%` }}
              />
              <div
                className="pointer-events-none absolute left-0 right-0 bottom-0 bg-rose-500/20 border-t-2 border-dashed border-rose-400 flex flex-col justify-end p-3"
                style={{ height: `${preset.bottomPct}%` }}
              >
                <div className="text-[10px] font-mono text-rose-200 bg-rose-950/80 px-1.5 py-0.5 rounded self-start mb-auto">
                  {preset.label} 禁区
                </div>
                {safeZonePreset === 'tiktok-shop-35' && (
                  <div className="bg-amber-400/25 border border-amber-300/50 rounded px-2 py-1 text-[10px] text-amber-200 mb-1.5">
                    🛒 TikTok Shop / 抖音小黄车锚点区
                  </div>
                )}
                <div className="h-2.5 w-3/4 bg-white/20 rounded mb-1" />
                <div className="h-2 w-1/2 bg-white/15 rounded" />
              </div>
              <div
                className="pointer-events-none absolute right-0 top-0 bottom-0 bg-sky-500/10 border-l border-dashed border-sky-400/40"
                style={{ width: `${preset.rightPct}%` }}
              />
            </>
          )}
        </div>

        <div className="w-full mt-2 flex items-center justify-between text-[11px] text-slate-400">
          <span>MarginV: {marginV}px ({subtitleBottomPct}%)</span>
          {(script.deliveryDir || script.assembledVideoPath) && (
            <button
              type="button"
              onClick={() => getBridge()?.revealInExplorer(script.deliveryDir || script.assembledVideoPath!)}
              className="flex items-center gap-1 text-emerald-300 hover:underline cursor-pointer"
            >
              <FolderOpen className="w-3.5 h-3.5" />
              {script.deliveryDir ? '打开剪映六件套' : '打开成片目录'}
            </button>
          )}
        </div>
      </div>

      {/* Right: Multi-Track Timeline + 5 Overlay Cards + 6-Pack Delivery Controls */}
      <div className="col-span-8 flex flex-col gap-3 overflow-y-auto pr-1">
        {/* Visual 15s Multi-Track NLE Timeline */}
        <div className="bg-slate-900/70 border border-slate-800 rounded-xl p-3.5 space-y-2.5">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold text-indigo-300 flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5" />
              15s 多轨可视化时间轴（含 Gen → Edit Keep 峰值高光窗）
            </h3>
            <span className="text-[10px] font-mono text-slate-400">0.0s ────────── 7.5s ────────── 15.0s</span>
          </div>

          <div className="flex items-center gap-2">
            <span className="w-12 text-[10px] font-mono text-slate-400 shrink-0">V1 视频</span>
            <div className="flex-1 flex gap-1 h-9">
              {script.beats.map((b) => {
                const pct = Math.max(12, Math.round((b.durationSec / 15) * 100));
                return (
                  <div
                    key={b.index}
                    style={{ width: `${pct}%` }}
                    className={`rounded px-2 flex flex-col justify-center overflow-hidden border text-[10px] ${
                      b.assetPath
                        ? 'bg-amber-500/20 border-amber-500/40 text-amber-200'
                        : script.rawVideoPath
                          ? 'bg-indigo-500/20 border-indigo-500/40 text-indigo-200'
                          : 'bg-slate-950 border-slate-800 text-slate-500'
                    }`}
                    title={`${b.timeRange} | ${b.genDurationRange || ''} -> ${b.editKeepRange || ''}: ${b.actionSummary}`}
                  >
                    <span className="font-semibold truncate">
                      B{b.index} {b.realShotAnchor ? '★实拍锚点' : ''}
                    </span>
                    <span className="text-[9px] opacity-75 truncate">{b.editKeepRange || b.timeRange}</span>
                  </div>
                );
              })}
              {enableTailLoopCut && (
                <div
                  style={{ width: `${Math.round((endcardDurationSec / 15) * 100)}%` }}
                  className="rounded px-1.5 flex flex-col justify-center overflow-hidden bg-emerald-500/20 border border-emerald-500/40 text-emerald-200 text-[10px]"
                >
                  <span className="font-semibold truncate">{overlayKind}</span>
                  <span className="text-[9px] opacity-75">{endcardDurationSec}s</span>
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="w-12 text-[10px] font-mono text-slate-400 shrink-0">T1 字幕</span>
            <div className="flex-1 flex gap-1 h-7">
              {script.subtitles.map((sub, idx) => {
                const dur = Math.max(1.5, sub.endSec - sub.startSec);
                const pct = Math.round((dur / 15) * 100);
                return (
                  <button
                    key={sub.id}
                    type="button"
                    onClick={() => setPreviewSubIdx(idx)}
                    style={{ width: `${pct}%` }}
                    className={`rounded px-2 text-left truncate text-[10px] border cursor-pointer transition ${
                      idx === previewSubIdx
                        ? 'bg-sky-500/30 border-sky-400 text-white'
                        : 'bg-sky-950/60 border-sky-800/60 text-sky-200 hover:border-sky-500'
                    }`}
                  >
                    {sub.text}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="w-12 text-[10px] font-mono text-slate-400 shrink-0">A1 混音</span>
            <div className="flex-1 h-6 rounded bg-emerald-950/50 border border-emerald-800/50 px-2.5 flex items-center justify-between text-[10px] text-emerald-300">
              <span>
                {enableDenoise ? 'highpass+afftdn' : '原声'}
                {enableRoomToneBed ? ' + Room-Tone 底噪胶水' : ''} · -14.5 LUFS
              </span>
              <span>{bgmPath ? `BGM: ${bgmPath.split(/[\\/]/).pop()} (${Math.round(bgmVolume * 100)}%)` : '无外挂 BGM'}</span>
            </div>
          </div>
        </div>

        {/* 5 Deterministic E-Commerce Overlay Cards + FFmpeg Settings */}
        <div className="bg-slate-900/70 border border-slate-800 rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-100 flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              确定性代码贴片卡（5 类零乱码）& 剪映六件套交付封装
            </h2>
            <span className="text-[11px] px-2 py-0.5 rounded bg-indigo-500/15 text-indigo-300 border border-indigo-500/30 flex items-center gap-1">
              <PackageCheck className="w-3.5 h-3.5" />
              80% 自动 + 20% 剪映精修
            </span>
          </div>

          <div className="grid grid-cols-3 gap-2.5 text-xs">
            <label className="block">
              <span className="text-slate-400">代码渲染电商贴片卡</span>
              <select
                className="mt-1 w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-slate-100"
                value={overlayKind}
                onChange={(e) => setOverlayKind(e.target.value as OverlayCardKind)}
              >
                <option value="cta-pill">cta-pill（行动号召胶囊卡）</option>
                <option value="price-drop">price-drop（划线价降价卡）</option>
                <option value="spec-bullets">spec-bullets（卖点参数条）</option>
                <option value="before-after">before-after（前后对比标签）</option>
                <option value="countdown-bar">countdown-bar（限时进度条）</option>
              </select>
            </label>
            <label className="block">
              <span className="text-slate-400">字幕 MarginV (px)</span>
              <input
                type="number"
                min="400"
                max="760"
                className="mt-1 w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-slate-100"
                value={marginV}
                onChange={(e) => setMarginV(Number(e.target.value))}
              />
            </label>
            <label className="block">
              <span className="text-slate-400">尾卡时长 / 裁首帧 (秒)</span>
              <div className="mt-1 flex gap-1.5">
                <input
                  type="number"
                  step="0.1"
                  className="w-1/2 bg-slate-950 border border-slate-700 rounded-lg px-2 py-1.5 text-slate-100"
                  value={endcardDurationSec}
                  onChange={(e) => setEndcardDurationSec(Number(e.target.value))}
                  title="尾卡时长"
                />
                <input
                  type="number"
                  step="0.05"
                  className="w-1/2 bg-slate-950 border border-slate-700 rounded-lg px-2 py-1.5 text-slate-100"
                  value={trimStartSec}
                  onChange={(e) => setTrimStartSec(Number(e.target.value))}
                  title="裁开头静帧"
                />
              </div>
            </label>
          </div>

          {overlayKind === 'price-drop' && (
            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <input
                className="bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-slate-100"
                value={originalPrice}
                onChange={(e) => setOriginalPrice(e.target.value)}
                placeholder="原价划线如 RM 89.00"
              />
              <input
                className="bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-rose-300 font-semibold"
                value={salePrice}
                onChange={(e) => setSalePrice(e.target.value)}
                placeholder="到手价如 RM 39.90"
              />
            </div>
          )}

          {overlayKind === 'countdown-bar' && (
            <input
              className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-amber-300"
              value={countdownText}
              onChange={(e) => setCountdownText(e.target.value)}
              placeholder="限时进度条标题"
            />
          )}

          <div className="grid grid-cols-2 gap-2.5 text-xs">
            <input
              className="bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-slate-100"
              value={eyebrowText}
              onChange={(e) => setEyebrowText(e.target.value)}
              placeholder="顶部眉标文案 (MarginV=120)"
            />
            <input
              className="bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-slate-100"
              value={ctaButtonText}
              onChange={(e) => setCtaButtonText(e.target.value)}
              placeholder="CTA 胶囊按钮文字"
            />
          </div>

          <div className="grid grid-cols-2 gap-2 text-xs">
            <label className="flex items-center gap-2 p-2 rounded-lg bg-slate-950 border border-slate-800 cursor-pointer">
              <input
                type="checkbox"
                checked={exportSixPackDelivery}
                onChange={(e) => setExportSixPackDelivery(e.target.checked)}
                className="accent-emerald-500"
              />
              <span className="text-emerald-300 font-medium">同步输出剪映六件套 (delivery/)</span>
            </label>
            <label className="flex items-center gap-2 p-2 rounded-lg bg-slate-950 border border-slate-800 cursor-pointer">
              <input
                type="checkbox"
                checked={enableAigcBadge}
                onChange={(e) => setEnableAigcBadge(e.target.checked)}
                className="accent-indigo-500"
              />
              <span>GB 45438-2025 左上角 AI 生成标识</span>
            </label>
            <label className="flex items-center gap-2 p-2 rounded-lg bg-slate-950 border border-slate-800 cursor-pointer">
              <input
                type="checkbox"
                checked={enableTailLoopCut}
                onChange={(e) => setEnableTailLoopCut(e.target.checked)}
                className="accent-indigo-500"
              />
              <span>切 13–15s 尾循环换高清贴片卡</span>
            </label>
            <label className="flex items-center gap-2 p-2 rounded-lg bg-slate-950 border border-slate-800 cursor-pointer">
              <input
                type="checkbox"
                checked={enableDenoise && enableRoomToneBed}
                onChange={(e) => {
                  setEnableDenoise(e.target.checked);
                  setEnableRoomToneBed(e.target.checked);
                }}
                className="accent-indigo-500"
              />
              <span>降噪 + Room-Tone 声场胶水</span>
            </label>
          </div>

          <div className="flex items-center gap-2 text-xs">
            <button
              type="button"
              onClick={pickBgm}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 cursor-pointer"
            >
              <Music className="w-3.5 h-3.5 text-sky-400" />
              {bgmPath ? `BGM: ${bgmPath.split(/[\\/]/).pop()}` : '选择统一 BGM 铺底音轨（可选）'}
            </button>
            <span className="text-slate-400 ml-2">BGM 音量：</span>
            <input
              type="range"
              min="0.05"
              max="0.35"
              step="0.01"
              value={bgmVolume}
              onChange={(e) => setBgmVolume(Number(e.target.value))}
              className="w-24 accent-indigo-500"
            />
            <span className="font-mono text-slate-300">{Math.round(bgmVolume * 100)}%</span>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => onEnqueueAssembly(buildOptions())}
              className="py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Zap className="w-4 h-4" />
              加入并行队列渲染（不阻塞切其他产品）
            </button>
            <button
              type="button"
              disabled={running}
              onClick={handleAssemble}
              className="py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Play className="w-4 h-4" />
              {running ? '当前产品渲染中...' : '立即合成 + 输出六件套'}
            </button>
          </div>
        </div>

        {/* Logs */}
        <div className="flex-1 bg-slate-950 border border-slate-800 rounded-xl p-3 flex flex-col gap-2 min-h-[130px]">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span className="flex items-center gap-1.5 font-medium text-slate-300">
              <Terminal className="w-3.5 h-3.5 text-indigo-400" />
              本地 FFmpeg 流水线执行日志
            </span>
            {result?.error && <span className="text-rose-400">{result.error}</span>}
          </div>
          <pre className="flex-1 overflow-y-auto text-[11px] font-mono text-slate-300 bg-slate-900/60 p-2.5 rounded-lg whitespace-pre-wrap">
            {result?.logs?.length
              ? result.logs.join('\n')
              : '就绪：支持 3 档安全区蒙版、5 类零乱码贴片卡、GB 45438-2025 AI 标识与一键输出剪映六件套 (delivery/)。'}
          </pre>
        </div>
      </div>
    </div>
  );
};
