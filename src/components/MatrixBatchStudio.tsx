import React, { useState } from 'react';
import { CheckCircle2, FileJson, GitBranch, Plus, ShieldAlert, Sparkles, Trash2 } from 'lucide-react';
import type { AdProject, MatrixVariantItem } from '../../shared/types';
import { getBridge } from '../lib/bridge';

interface Props {
  project: AdProject;
  onToast: (msg: string) => void;
}

function evaluateVariant(v: Omit<MatrixVariantItem, 'passedAntiDupGate' | 'gateReasons'>): MatrixVariantItem {
  if (v.mode === 'hook-test') {
    const ok = Boolean(v.hookClipPath.trim());
    return {
      ...v,
      passedAntiDupGate: ok,
      gateReasons: ok ? ['轨 A（单号测 Hook）校验通过'] : ['请指定开场 Hook 素材路径'],
    };
  }
  const reasons: string[] = [];
  const ratio = v.totalMidClips > 0 ? v.midReplacedCount / v.totalMidClips : 0;
  if (ratio < 0.3) {
    reasons.push(`中段 B-roll 替换率 ${(ratio * 100).toFixed(0)}% < 30% 红线`);
  }
  const reordered = v.midOrder.join(',') !== '1,2,3';
  if (v.cutJitterSec < 0.15 && !reordered) {
    reasons.push(`切点抖动 ${v.cutJitterSec.toFixed(2)}s < 0.15s 且未重排中段镜头顺序`);
  }
  return {
    ...v,
    passedAntiDupGate: reasons.length === 0,
    gateReasons:
      reasons.length === 0
        ? [`轨 B 防判重门禁通过（中段替换 ${(ratio * 100).toFixed(0)}% · 抖动 ${v.cutJitterSec.toFixed(2)}s）`]
        : reasons,
  };
}

export const MatrixBatchStudio: React.FC<Props> = ({ project, onToast }) => {
  const [mode, setMode] = useState<'anti-dup-matrix' | 'hook-test'>('anti-dup-matrix');
  const [variants, setVariants] = useState<MatrixVariantItem[]>(() => [
    evaluateVariant({
      id: 'v01_hookA_midSwap1_upbeat',
      mode: 'anti-dup-matrix',
      hookClipPath: 'input/hooks/hook_01.mp4',
      midReplacedCount: 1,
      totalMidClips: 3,
      cutJitterSec: 0.2,
      midOrder: [1, 2, 3],
      captionStyle: 'pop',
      bgmMode: 'upbeat',
    }),
    evaluateVariant({
      id: 'v02_hookB_midSwap1_warm',
      mode: 'anti-dup-matrix',
      hookClipPath: 'input/hooks/hook_02.mp4',
      midReplacedCount: 1,
      totalMidClips: 3,
      cutJitterSec: 0.25,
      midOrder: [1, 3, 2],
      captionStyle: 'fade',
      bgmMode: 'warm',
    }),
    evaluateVariant({
      id: 'v03_hookC_midSwap2_asmr',
      mode: 'anti-dup-matrix',
      hookClipPath: 'input/hooks/hook_03.mp4',
      midReplacedCount: 2,
      totalMidClips: 3,
      cutJitterSec: 0.35,
      midOrder: [3, 1, 2],
      captionStyle: 'slide',
      bgmMode: 'asmr-no-bgm',
    }),
  ]);

  const switchMode = (nextMode: 'anti-dup-matrix' | 'hook-test') => {
    setMode(nextMode);
    setVariants((prev) => prev.map((v) => evaluateVariant({ ...v, mode: nextMode })));
  };

  const updateVariant = (idx: number, patch: Partial<MatrixVariantItem>) => {
    setVariants((prev) =>
      prev.map((v, i) => (i === idx ? evaluateVariant({ ...v, ...patch }) : v))
    );
  };

  const addVariant = () => {
    const n = variants.length + 1;
    setVariants((prev) => [
      ...prev,
      evaluateVariant({
        id: `v0${n}_variant`,
        mode,
        hookClipPath: `input/hooks/hook_0${n}.mp4`,
        midReplacedCount: mode === 'anti-dup-matrix' ? 1 : 0,
        totalMidClips: 3,
        cutJitterSec: mode === 'anti-dup-matrix' ? 0.2 : 0,
        midOrder: n % 2 === 0 ? [1, 3, 2] : [2, 1, 3],
        captionStyle: (['pop', 'fade', 'slide'] as const)[n % 3],
        bgmMode: (['upbeat', 'warm', 'asmr-no-bgm'] as const)[n % 3],
      }),
    ]);
  };

  const passedCount = variants.filter((v) => v.passedAntiDupGate).length;

  const handleExportSpec = async () => {
    if (passedCount < variants.length) {
      onToast('存在未通过防判重门禁的变体，请先修正红色告警项（替换率 >=30% 且抖动 >=0.15s）');
      return;
    }
    const bridge = getBridge();
    if (!bridge) {
      onToast('已校验通过全部变体（请在 Electron 桌面端导出 matrix-variants.spec.json）');
      return;
    }
    const res = await bridge.exportMatrixSpec(
      project.id,
      `${project.sku.skuCode || 'sku'}_${mode}_v1`,
      variants
    );
    onToast(`已导出 N×M 矩阵批处理配置：${res.filePath.split(/[\\/]/).pop()}`);
  };

  return (
    <div className="h-full flex flex-col gap-4 overflow-hidden">
      {/* Header & Dual-Track Switch */}
      <div className="bg-slate-900/70 border border-slate-800 rounded-xl p-4 flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h2 className="text-sm font-semibold text-slate-100 flex items-center gap-2">
            <GitBranch className="w-4 h-4 text-indigo-400" />
            N×M 变体矩阵防判重裂变工坊（{project.name}）
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            内置跨账号去重铁律：中段 B-roll 替换率 ≥30%、中段切点抖动 ≥0.15s 或镜头重排、字幕动效与 BGM/ASMR 轮换。
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex bg-slate-950 p-1 rounded-lg border border-slate-800 text-xs">
            <button
              type="button"
              onClick={() => switchMode('anti-dup-matrix')}
              className={`px-3 py-1.5 rounded-md font-medium cursor-pointer ${
                mode === 'anti-dup-matrix' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              轨 B：跨号防判重矩阵
            </button>
            <button
              type="button"
              onClick={() => switchMode('hook-test')}
              className={`px-3 py-1.5 rounded-md font-medium cursor-pointer ${
                mode === 'hook-test' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              轨 A：单号付费测 Hook
            </button>
          </div>
          <button
            type="button"
            onClick={addVariant}
            className="px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 flex items-center gap-1 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            新增变体
          </button>
          <button
            type="button"
            onClick={handleExportSpec}
            className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <FileJson className="w-3.5 h-3.5" />
            导出 matrix-variants.spec.json ({passedCount}/{variants.length})
          </button>
        </div>
      </div>

      {/* Variants List */}
      <div className="flex-1 overflow-y-auto space-y-3 pr-1">
        {variants.map((v, idx) => (
          <div
            key={v.id}
            className={`p-4 rounded-xl border transition ${
              v.passedAntiDupGate
                ? 'bg-slate-900/70 border-slate-800'
                : 'bg-rose-950/20 border-rose-500/40'
            }`}
          >
            <div className="flex items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-indigo-400" />
                <input
                  className="bg-slate-950 border border-slate-700 rounded px-2 py-1 text-xs font-mono text-slate-100"
                  value={v.id}
                  onChange={(e) => updateVariant(idx, { id: e.target.value })}
                />
                {v.passedAntiDupGate ? (
                  <span className="flex items-center gap-1 text-[11px] px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                    <CheckCircle2 className="w-3 h-3" />
                    {v.gateReasons[0]}
                  </span>
                ) : (
                  <span className="flex items-center gap-1 text-[11px] px-2 py-0.5 rounded bg-rose-500/20 text-rose-300 border border-rose-500/40">
                    <ShieldAlert className="w-3 h-3" />
                    {v.gateReasons.join('；')}
                  </span>
                )}
              </div>
              {variants.length > 1 && (
                <button
                  type="button"
                  onClick={() => setVariants((prev) => prev.filter((_, i) => i !== idx))}
                  className="p-1.5 rounded bg-slate-800 hover:bg-rose-500/20 text-slate-400 hover:text-rose-300 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="grid grid-cols-5 gap-3 text-xs">
              <label className="block col-span-2">
                <span className="text-slate-400 text-[11px]">开场 Hook 素材路径 (clips[0])</span>
                <input
                  className="mt-1 w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs font-mono text-slate-200"
                  value={v.hookClipPath}
                  onChange={(e) => updateVariant(idx, { hookClipPath: e.target.value })}
                />
              </label>

              <label className="block">
                <span className="text-slate-400 text-[11px]">中段替换镜头数 (共 3 段)</span>
                <input
                  type="number"
                  min="0"
                  max="3"
                  className="mt-1 w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-slate-200"
                  value={v.midReplacedCount}
                  onChange={(e) => updateVariant(idx, { midReplacedCount: Number(e.target.value) })}
                />
              </label>

              <label className="block">
                <span className="text-slate-400 text-[11px]">切点抖动 cut_jitter_s (≥0.15s)</span>
                <input
                  type="number"
                  step="0.05"
                  min="0"
                  max="1.0"
                  className="mt-1 w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-slate-200"
                  value={v.cutJitterSec}
                  onChange={(e) => updateVariant(idx, { cutJitterSec: Number(e.target.value) })}
                />
              </label>

              <label className="block">
                <span className="text-slate-400 text-[11px]">BGM / 声场轮换</span>
                <select
                  className="mt-1 w-full bg-slate-950 border border-slate-700 rounded-lg px-2 py-1.5 text-xs text-slate-200"
                  value={v.bgmMode}
                  onChange={(e) =>
                    updateVariant(idx, { bgmMode: e.target.value as MatrixVariantItem['bgmMode'] })
                  }
                >
                  <option value="upbeat">轻快节奏 Upbeat</option>
                  <option value="warm">温暖原声 Warm Acoustic</option>
                  <option value="asmr-no-bgm">纯人声 / ASMR（无 BGM）</option>
                </select>
              </label>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
