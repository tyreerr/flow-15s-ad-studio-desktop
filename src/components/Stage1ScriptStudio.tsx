import React, { useState } from 'react';
import { Check, Copy, Download, FileCode2, Layers, ShieldAlert, Sparkles } from 'lucide-react';
import type { AdProject, AdScript, MarketPack, SkuProfile } from '../../shared/types';
import { copyText, getBridge } from '../lib/bridge';
import { RefImageUploadZone } from './RefImageUploadZone';

interface Props {
  project: AdProject;
  markets: MarketPack[];
  activeScriptIdx: number;
  onSelectScriptIdx: (idx: number) => void;
  onUpdateSku: (patch: Partial<SkuProfile>) => void;
  onGenerateScripts: () => Promise<void>;
  onUpdateScript: (scriptId: string, updater: (s: AdScript) => AdScript) => void;
  generating: boolean;
  statusNote: string;
}

export const Stage1ScriptStudio: React.FC<Props> = ({
  project,
  markets,
  activeScriptIdx,
  onSelectScriptIdx,
  onUpdateSku,
  onGenerateScripts,
  onUpdateScript,
  generating,
  statusNote,
}) => {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const activeScript = project.scripts[activeScriptIdx];
  const currentMarket = markets.find((m) => m.id === project.sku.targetMarketId);

  const handleCopy = async (key: string, text: string) => {
    await copyText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1600);
  };

  const handleCopyAll = async (script: AdScript) => {
    const bundle = [
      `=== ${script.angleTitle} ===`,
      `Persona: ${script.persona}`,
      `Lighting: ${script.lightingAndCamera}`,
      '',
      ...script.keyframes.map(
        (kf) => `[Keyframe ${kf.index} - ${kf.timeRange} (${kf.physicalLockBadge || ''})]\n${kf.prompt}`
      ),
      '',
      `[15s Flow / Omni Video Prompt]\n${script.videoPrompt}`,
      '',
      `[Subtitles & TTS VO (${script.voiceName})]`,
      ...script.subtitles.map(
        (s) => `${s.startSec.toFixed(1)}s-${s.endSec.toFixed(1)}s | SUB: ${s.text} | TTS: ${s.ttsText}`
      ),
    ].join('\n\n');
    await handleCopy(`all-${script.id}`, bundle);
  };

  const handleCopyKeyframesOnly = async (script: AdScript) => {
    const bundle = script.keyframes
      .map((kf) => `[KF${kf.index} · ${kf.timeRange}]\n${kf.prompt}`)
      .join('\n\n');
    await handleCopy(`kfs-${script.id}`, bundle);
  };

  const handleExportHtml = async () => {
    const bridge = getBridge();
    if (!bridge) return;
    await bridge.exportHtmlWorkbench(project.id);
  };

  return (
    <div className="grid grid-cols-12 gap-4 h-full overflow-hidden">
      {/* Left: Reference Image Upload Area + SKU & Culture Pack Config */}
      <div className="col-span-4 bg-slate-900/70 border border-slate-800 rounded-xl p-4 overflow-y-auto space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-100 flex items-center gap-2">
            <Layers className="w-4 h-4 text-indigo-400" />
            参考图上传区 & SKU 权威档案
          </h2>
          <span className="text-[10px] px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
            支持多产品并行
          </span>
        </div>

        {/* Dedicated Visual Reference Image Upload Area */}
        <div className="grid grid-cols-1 gap-2.5">
          <RefImageUploadZone
            projectId={project.id}
            slot="ref"
            title="产品白底参考图（生图/视频主参考）"
            badgeText="1 Clean SKU Ref"
            hint="推荐 1 张干净白底/纯色图，避免杂乱贴纸与拼接图"
            imagePath={project.sku.refImagePath}
            previewUrl={project.sku.refImagePreviewUrl}
            onUploaded={(savedPath, previewUrl) =>
              onUpdateSku({ refImagePath: savedPath, refImagePreviewUrl: previewUrl })
            }
            onClear={() => onUpdateSku({ refImagePath: '', refImagePreviewUrl: '' })}
          />
          <RefImageUploadZone
            projectId={project.id}
            slot="packshot"
            title="高清产品包装图（Stage 4 CTA 尾卡专用）"
            badgeText="HD Packshot"
            hint="用于 1080×1920 尾卡真实叠加，彻底告别 AI 包装乱码"
            imagePath={project.sku.packshotImagePath}
            previewUrl={project.sku.packshotPreviewUrl}
            onUploaded={(savedPath, previewUrl) =>
              onUpdateSku({ packshotImagePath: savedPath, packshotPreviewUrl: previewUrl })
            }
            onClear={() => onUpdateSku({ packshotImagePath: '', packshotPreviewUrl: '' })}
          />
        </div>

        <div className="grid grid-cols-2 gap-2.5 pt-1 border-t border-slate-800/80">
          <label className="block">
            <span className="text-xs text-slate-400">目标市场文化包</span>
            <select
              className="mt-1 w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-slate-100"
              value={project.sku.targetMarketId}
              onChange={(e) => onUpdateSku({ targetMarketId: e.target.value })}
            >
              {markets.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="text-xs text-slate-400">SKU 编码</span>
            <input
              className="mt-1 w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-slate-100"
              value={project.sku.skuCode}
              onChange={(e) => onUpdateSku({ skuCode: e.target.value })}
              placeholder="如 M10"
            />
          </label>
        </div>

        <label className="block">
          <span className="text-xs text-slate-400">产品名称</span>
          <input
            className="mt-1 w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-slate-100"
            value={project.sku.productName}
            onChange={(e) => onUpdateSku({ productName: e.target.value })}
            placeholder="如 Luxe Parfum Mist"
          />
        </label>

        <div className="grid grid-cols-2 gap-2.5">
          <label className="block">
            <span className="text-xs text-slate-400">规格 / 浓度（严格匹配瓶身）</span>
            <input
              className="mt-1 w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-slate-100"
              value={project.sku.concentrationOrSpec}
              onChange={(e) => onUpdateSku({ concentrationOrSpec: e.target.value })}
              placeholder="Parfum Mist 236ml"
            />
          </label>
          <label className="block">
            <span className="text-xs text-slate-400">核心香调 / 成分</span>
            <input
              className="mt-1 w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-slate-100"
              value={project.sku.keyNotesOrIngredients}
              onChange={(e) => onUpdateSku({ keyNotesOrIngredients: e.target.value })}
              placeholder="Pear, Orange, Jasmine"
            />
          </label>
        </div>

        <label className="block">
          <span className="text-xs text-slate-400">核心卖点</span>
          <textarea
            rows={2}
            className="mt-1 w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-slate-100"
            value={project.sku.sellingPoints}
            onChange={(e) => onUpdateSku({ sellingPoints: e.target.value })}
            placeholder="清爽不呛鼻、留香 6-8 小时、通勤约会急救"
          />
        </label>

        <label className="block">
          <span className="text-xs text-slate-400">合规边界备注（喂 Stage 5 审核）</span>
          <input
            className="mt-1 w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-slate-100"
            value={project.sku.complianceNotes}
            onChange={(e) => onUpdateSku({ complianceNotes: e.target.value })}
            placeholder="未获 Halal 认证；留香统一写 Tahan 6-8 jam"
          />
        </label>

        <label className="block">
          <span className="text-xs text-slate-400">美学双轨制（V2.5 规范）</span>
          <select
            className="mt-1 w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-slate-100"
            value={project.sku.aestheticTrack || 'track-b-ugc'}
            onChange={(e) =>
              onUpdateSku({ aestheticTrack: e.target.value as SkuProfile['aestheticTrack'] })
            }
          >
            <option value="track-b-ugc">Track B：反精致原生 UGC 轨（默认 · 手机感/禁电影滤镜）</option>
            <option value="track-a-polished">Track A：精致商业质感轨（微距/高客单）</option>
          </select>
        </label>

        <label className="flex items-start gap-2.5 p-2.5 rounded-lg bg-amber-500/10 border border-amber-500/30 cursor-pointer">
          <input
            type="checkbox"
            className="mt-0.5 accent-amber-500"
            checked={project.sku.isUncappedContainer}
            onChange={(e) => onUpdateSku({ isUncappedContainer: e.target.checked })}
          />
          <div className="text-xs">
            <div className="font-medium text-amber-300 flex items-center gap-1">
              <ShieldAlert className="w-3.5 h-3.5" />
              带盖 / 喷雾容器（强制 ALREADY UNCAPPED 锁）
            </div>
            <div className="text-[11px] text-amber-200/70 mt-0.5">
              自动在 KF2 与视频 Prompt 锁定去盖裸露喷头，杜绝隔盖喷雾穿模。
            </div>
          </div>
        </label>

        {currentMarket && (
          <div className="p-2.5 rounded-lg bg-slate-950/80 border border-slate-800 text-[11px] text-slate-400">
            <div className="font-medium text-slate-300 mb-1">
              已注入文化包：{currentMarket.name}（TTS: {currentMarket.defaultVoice}）
            </div>
            <div className="line-clamp-2 whitespace-pre-line">{currentMarket.slots.climatePain}</div>
          </div>
        )}

        <button
          type="button"
          disabled={generating}
          onClick={onGenerateScripts}
          className="w-full py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs font-semibold flex items-center justify-center gap-2 shadow-lg shadow-indigo-950/50 cursor-pointer"
        >
          <Sparkles className="w-4 h-4" />
          {generating ? '已投入并行队列生成中（可切换其他产品）...' : '并行生成 3 套正交脚本 + Prompt 复制区'}
        </button>

        {statusNote && <p className="text-[11px] text-slate-400 leading-relaxed">{statusNote}</p>}
      </div>

      {/* Right: Dedicated Generated Prompt One-Click Copy Hub */}
      <div className="col-span-8 flex flex-col bg-slate-900/70 border border-slate-800 rounded-xl overflow-hidden">
        {project.scripts.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center text-slate-500 p-8 text-center">
            <Sparkles className="w-10 h-10 text-indigo-500/40 mb-3" />
            <div className="text-sm font-medium text-slate-300">Prompt 一键复制专区待生成</div>
            <p className="text-xs mt-1 max-w-md">
              在左侧上传产品白底参考图并填写卖点，点击「并行生成 3 套正交脚本」。支持在后台生成的同时切换左侧其他产品继续配置，互不阻塞。
            </p>
          </div>
        ) : (
          <>
            {/* Top Script Tabs + One-Click Bulk Copy Action Bar */}
            <div className="px-4 py-2.5 border-b border-slate-800 bg-slate-950/70 space-y-2">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-1.5">
                  {project.scripts.map((s, idx) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => onSelectScriptIdx(idx)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer ${
                        idx === activeScriptIdx
                          ? 'bg-indigo-600 text-white'
                          : 'bg-slate-800/80 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {s.angleTitle}
                    </button>
                  ))}
                </div>

                {activeScript && (
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <button
                      type="button"
                      onClick={() => handleCopyKeyframesOnly(activeScript)}
                      className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] cursor-pointer"
                    >
                      {copiedKey === `kfs-${activeScript.id}` ? (
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                      ) : (
                        <Copy className="w-3.5 h-3.5 text-indigo-400" />
                      )}
                      {copiedKey === `kfs-${activeScript.id}` ? '已复制 4 帧!' : '复制 4 帧 Prompt'}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleCopy(`vp-top-${activeScript.id}`, activeScript.videoPrompt)}
                      className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] cursor-pointer"
                    >
                      {copiedKey === `vp-top-${activeScript.id}` ? (
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                      ) : (
                        <Copy className="w-3.5 h-3.5 text-emerald-400" />
                      )}
                      {copiedKey === `vp-top-${activeScript.id}` ? '已复制视频词!' : '复制 15s 视频词'}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleCopyAll(activeScript)}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-semibold cursor-pointer"
                    >
                      {copiedKey === `all-${activeScript.id}` ? (
                        <Check className="w-3.5 h-3.5" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      {copiedKey === `all-${activeScript.id}` ? 'Copied All!' : 'Copy All 整套复制'}
                    </button>
                    {getBridge() && (
                      <button
                        type="button"
                        onClick={handleExportHtml}
                        className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-indigo-500/15 hover:bg-indigo-500/25 border border-indigo-500/30 text-indigo-300 text-[11px] cursor-pointer"
                        title="导出单文件离线 HTML 复制工作台发给团队"
                      >
                        <FileCode2 className="w-3.5 h-3.5" />
                        导出 HTML
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>

            {activeScript && (
              <div className="flex-1 overflow-y-auto p-4 space-y-4">
                {/* Angle Summary */}
                <div className="grid grid-cols-3 gap-2 text-xs bg-slate-950/70 p-3 rounded-lg border border-slate-800">
                  <div>
                    <span className="text-slate-500 block text-[11px]">人物 Persona</span>
                    <span className="text-slate-200">{activeScript.persona}</span>
                  </div>
                  <div>
                    <span className="text-slate-500 block text-[11px]">光线与机位</span>
                    <span className="text-slate-200">{activeScript.lightingAndCamera}</span>
                  </div>
                  <div>
                    <span className="text-slate-500 block text-[11px]">0–2.5s 冲突钩子</span>
                    <span className="text-slate-200">{activeScript.hookAction}</span>
                  </div>
                </div>

                {/* 4 Keyframes One-Click Copy Cards */}
                <div>
                  <h3 className="text-xs font-semibold text-slate-300 mb-2">
                    4 张 9:16 关键帧 Prompt（单卡一键复制 / 支持实时微调）
                  </h3>
                  <div className="grid grid-cols-2 gap-3">
                    {activeScript.keyframes.map((kf) => (
                      <div key={kf.index} className="bg-slate-950 border border-slate-800 rounded-lg p-3 flex flex-col gap-2">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-xs font-semibold text-indigo-300">{kf.label}</span>
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-300">
                              {kf.timeRange}
                            </span>
                            {kf.physicalLockBadge && (
                              <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/30">
                                {kf.physicalLockBadge}
                              </span>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => handleCopy(`kf-${kf.index}`, kf.prompt)}
                            className={`shrink-0 flex items-center gap-1 px-2.5 py-1 rounded text-[11px] font-medium cursor-pointer transition ${
                              copiedKey === `kf-${kf.index}`
                                ? 'bg-emerald-600 text-white'
                                : 'bg-indigo-600/20 hover:bg-indigo-600/40 border border-indigo-500/40 text-indigo-200'
                            }`}
                          >
                            {copiedKey === `kf-${kf.index}` ? (
                              <Check className="w-3 h-3" />
                            ) : (
                              <Copy className="w-3 h-3" />
                            )}
                            {copiedKey === `kf-${kf.index}` ? 'Copied!' : '一键复制'}
                          </button>
                        </div>
                        <textarea
                          rows={4}
                          className="w-full bg-slate-900/70 border border-slate-800 rounded p-2 text-[11px] text-slate-300 leading-relaxed focus:outline-none focus:border-indigo-500"
                          value={kf.prompt}
                          onChange={(e) =>
                            onUpdateScript(activeScript.id, (s) => ({
                              ...s,
                              keyframes: s.keyframes.map((k) =>
                                k.index === kf.index ? { ...k, prompt: e.target.value } : k
                              ),
                            }))
                          }
                        />
                      </div>
                    ))}
                  </div>
                </div>

                {/* 15s Flow / Omni Video Prompt */}
                <div className="bg-slate-950 border border-slate-800 rounded-lg p-3 space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-emerald-300">
                        15s Flow / Omni 一步成片视频 Prompt
                      </span>
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-300">
                        0-2.5s / 2.5-6.5s / 6.5-11s / 11-15s
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleCopy(`vp-${activeScript.id}`, activeScript.videoPrompt)}
                      className={`flex items-center gap-1 px-2.5 py-1 rounded text-[11px] font-medium cursor-pointer transition ${
                        copiedKey === `vp-${activeScript.id}`
                          ? 'bg-emerald-600 text-white'
                          : 'bg-emerald-600/20 hover:bg-emerald-600/40 border border-emerald-500/40 text-emerald-200'
                      }`}
                    >
                      {copiedKey === `vp-${activeScript.id}` ? (
                        <Check className="w-3 h-3" />
                      ) : (
                        <Copy className="w-3 h-3" />
                      )}
                      {copiedKey === `vp-${activeScript.id}` ? 'Copied!' : '一键复制'}
                    </button>
                  </div>
                  <textarea
                    rows={7}
                    className="w-full bg-slate-900/70 border border-slate-800 rounded p-2.5 text-[11px] font-mono text-slate-300 leading-relaxed focus:outline-none focus:border-indigo-500"
                    value={activeScript.videoPrompt}
                    onChange={(e) =>
                      onUpdateScript(activeScript.id, (s) => ({ ...s, videoPrompt: e.target.value }))
                    }
                  />
                </div>

                {/* 1080x1920 Safe-Zone Subtitles & TTS Table */}
                <div className="bg-slate-950 border border-slate-800 rounded-lg p-3 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-sky-300">
                      1080×1920 安全区字幕与 TTS 口播表（MarginV=680–700 · {activeScript.voiceName}）
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCopy(`vo-${activeScript.id}`, activeScript.voFullText)}
                      className="flex items-center gap-1 px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-[11px] text-slate-200 cursor-pointer"
                    >
                      {copiedKey === `vo-${activeScript.id}` ? (
                        <Check className="w-3 h-3 text-emerald-400" />
                      ) : (
                        <Download className="w-3 h-3 text-sky-400" />
                      )}
                      {copiedKey === `vo-${activeScript.id}` ? 'Copied VO!' : '复制完整口播稿'}
                    </button>
                  </div>
                  <div className="space-y-1.5">
                    {activeScript.subtitles.map((sub) => (
                      <div key={sub.id} className="grid grid-cols-12 gap-2 items-center text-xs">
                        <div className="col-span-2 text-[11px] text-slate-400 font-mono">
                          {sub.startSec.toFixed(1)}s - {sub.endSec.toFixed(1)}s
                        </div>
                        <input
                          className="col-span-5 bg-slate-900 border border-slate-800 rounded px-2 py-1 text-xs text-slate-200"
                          value={sub.text}
                          onChange={(e) =>
                            onUpdateScript(activeScript.id, (s) => ({
                              ...s,
                              subtitles: s.subtitles.map((x) =>
                                x.id === sub.id ? { ...x, text: e.target.value } : x
                              ),
                            }))
                          }
                          placeholder="画面字幕"
                        />
                        <input
                          className="col-span-5 bg-slate-900 border border-slate-800 rounded px-2 py-1 text-xs text-slate-300"
                          value={sub.ttsText}
                          onChange={(e) =>
                            onUpdateScript(activeScript.id, (s) => {
                              const nextSubs = s.subtitles.map((x) =>
                                x.id === sub.id ? { ...x, ttsText: e.target.value } : x
                              );
                              return { ...s, subtitles: nextSubs, voFullText: nextSubs.map((x) => x.ttsText).join(' ') };
                            })
                          }
                          placeholder="TTS 读音文本（数字写全称）"
                        />
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};
