import React, { useState } from 'react';
import {
  CheckCircle2,
  ExternalLink,
  FolderOpen,
  Globe,
  Radio,
  RefreshCw,
  Send,
  Upload,
  Wrench,
} from 'lucide-react';
import type { AdProject, AdScript, ArmedSlotTarget } from '../../shared/types';
import { copyText, getBridge, isElectron } from '../lib/bridge';

interface Props {
  project: AdProject;
  script: AdScript | undefined;
  armedTarget: ArmedSlotTarget | null;
  watcherStatus: string;
  onArmSlot: (target: ArmedSlotTarget | null, promptToCopy?: string) => Promise<void>;
  onManualImport: (target: ArmedSlotTarget, mediaType: 'image' | 'video') => Promise<void>;
}

export const Stage23FlowStudio: React.FC<Props> = ({
  project,
  script,
  armedTarget,
  watcherStatus,
  onArmSlot,
  onManualImport,
}) => {
  const [showWebview, setShowWebview] = useState(true);
  const [beatReplaceModal, setBeatReplaceModal] = useState<{
    beatIndex: 1 | 2 | 3 | 4;
    reason: string;
    prompt: string;
  } | null>(null);

  if (!script) {
    return (
      <div className="h-full flex items-center justify-center text-slate-400 text-sm">
        请先在 Stage 1 生成脚本。
      </div>
    );
  }

  const isArmed = (kind: ArmedSlotTarget['kind'], index?: number) =>
    armedTarget?.scriptId === script.id && armedTarget.kind === kind && armedTarget.index === index;

  const openBeatReplace = async (beatIndex: 1 | 2 | 3 | 4) => {
    const reason = '隔盖喷雾 / 手部穿模 / 动作漂移';
    const bridge = getBridge();
    const prompt = bridge
      ? await bridge.buildSingleBeatPrompt(project.sku, beatIndex, reason)
      : `[SINGLE-BEAT REPLACEMENT — BEAT ${beatIndex}] Fix ${reason}`;
    setBeatReplaceModal({ beatIndex, reason, prompt });
  };

  return (
    <div className="grid grid-cols-12 gap-4 h-full overflow-hidden">
      {/* Left: 4 Keyframes + 15s Video / Single-Beat Slot Manager */}
      <div className={`${showWebview ? 'col-span-5' : 'col-span-12'} flex flex-col gap-3 overflow-y-auto pr-1`}>
        {/* Watcher Status Banner */}
        <div className="p-3 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs">
            <Radio className={`w-4 h-4 ${armedTarget ? 'text-emerald-400 animate-pulse' : 'text-slate-500'}`} />
            <div>
              <div className="font-medium text-slate-200">Flow 网页下载自动捕获引擎</div>
              <div className="text-[11px] text-slate-400">{watcherStatus || '就绪：点击任意槽位「发送到 Flow」即可自动捕获下载素材'}</div>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            {armedTarget && (
              <button
                type="button"
                onClick={() => onArmSlot(null)}
                className="px-2 py-1 rounded bg-slate-800 text-[11px] text-slate-300 hover:bg-slate-700 cursor-pointer"
              >
                取消锁定
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowWebview((v) => !v)}
              className="px-2.5 py-1 rounded bg-indigo-600/20 border border-indigo-500/40 text-indigo-300 text-[11px] cursor-pointer"
            >
              {showWebview ? '收起 Flow 浏览器' : '展开 Flow 浏览器'}
            </button>
          </div>
        </div>

        {/* Reference Image Quick Access */}
        <div className="p-2.5 rounded-lg bg-slate-900/60 border border-slate-800 flex items-center justify-between text-xs">
          <span className="text-slate-400 truncate">
            白底参考图：{project.sku.refImagePath || '未选择（可在 Stage 1 设置）'}
          </span>
          {project.sku.refImagePath && (
            <button
              type="button"
              onClick={() => getBridge()?.revealInExplorer(project.sku.refImagePath)}
              className="shrink-0 flex items-center gap-1 px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-[11px] text-slate-200 cursor-pointer"
            >
              <FolderOpen className="w-3 h-3" />
              定位文件
            </button>
          )}
        </div>

        {/* Stage 2: 4 Keyframes */}
        <div className="bg-slate-900/70 border border-slate-800 rounded-xl p-3 space-y-2.5">
          <h3 className="text-xs font-semibold text-indigo-300">Stage 2：4 张 9:16 关键帧槽位</h3>
          <div className="grid grid-cols-2 gap-2.5">
            {script.keyframes.map((kf) => {
              const armed = isArmed('keyframe', kf.index);
              return (
                <div
                  key={kf.index}
                  className={`p-2.5 rounded-lg border transition ${
                    armed
                      ? 'bg-emerald-950/40 border-emerald-500'
                      : kf.assetPath
                        ? 'bg-slate-950 border-emerald-500/40'
                        : 'bg-slate-950 border-slate-800'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-xs font-semibold text-slate-200">{kf.label}</span>
                    {kf.assetPath ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                    ) : armed ? (
                      <span className="text-[10px] text-emerald-300 font-medium">等待下载...</span>
                    ) : (
                      <span className="text-[10px] text-slate-500">待生成</span>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-400 line-clamp-2 mb-2">{kf.prompt}</p>
                  {kf.assetPath && (
                    <div className="text-[10px] text-emerald-300/80 truncate mb-2" title={kf.assetPath}>
                      已归档: {kf.assetPath.split(/[\\/]/).pop()}
                    </div>
                  )}
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        onArmSlot(
                          { projectId: project.id, scriptId: script.id, kind: 'keyframe', index: kf.index },
                          kf.prompt
                        )
                      }
                      className="flex-1 flex items-center justify-center gap-1 py-1.5 rounded bg-indigo-600 hover:bg-indigo-500 text-white text-[11px] font-medium cursor-pointer"
                    >
                      <Send className="w-3 h-3" />
                      发送到 Flow
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onManualImport(
                          { projectId: project.id, scriptId: script.id, kind: 'keyframe', index: kf.index },
                          'image'
                        )
                      }
                      className="px-2 py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 text-[11px] cursor-pointer"
                      title="手动导入本地图片"
                    >
                      <Upload className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Stage 3: 15s One-Shot Video + Single-Beat Replacement */}
        <div className="bg-slate-900/70 border border-slate-800 rounded-xl p-3 space-y-2.5">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold text-emerald-300">Stage 3：15s 一步成片 & 单 Beat 局部替换</h3>
            {script.rawVideoPath && (
              <span className="text-[10px] px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300">
                已就绪: {script.rawVideoPath.split(/[\\/]/).pop()}
              </span>
            )}
          </div>

          <div
            className={`p-3 rounded-lg border ${
              isArmed('rawVideo') ? 'bg-emerald-950/40 border-emerald-500' : 'bg-slate-950 border-slate-800'
            }`}
          >
            <div className="text-xs text-slate-200 font-medium mb-1">完整 15s Flow / Omni 一步生成槽位</div>
            <p className="text-[11px] text-slate-400 line-clamp-2 mb-2.5">{script.videoPrompt}</p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() =>
                  onArmSlot({ projectId: project.id, scriptId: script.id, kind: 'rawVideo' }, script.videoPrompt)
                }
                className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-medium cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                复制 15s Prompt 并监听 Flow 下载
              </button>
              <button
                type="button"
                onClick={() =>
                  onManualImport({ projectId: project.id, scriptId: script.id, kind: 'rawVideo' }, 'video')
                }
                className="px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs flex items-center gap-1 cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                导入视频
              </button>
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="text-[11px] text-slate-400">
              单段穿模局部替换（仅重拍出问题的 1 个 Beat，绝不重摇整条 15s）：
            </div>
            {script.beats.map((beat) => (
              <div
                key={beat.index}
                className="flex items-center justify-between gap-2 p-2 rounded-lg bg-slate-950 border border-slate-800 text-xs"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="font-mono text-indigo-300">Beat {beat.index}</span>
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-300">
                      {beat.timeRange}
                    </span>
                    {beat.assetPath && (
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300">
                        已挂替换片段
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-slate-400 truncate mt-0.5">{beat.actionSummary}</div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => openBeatReplace(beat.index)}
                    className="px-2 py-1 rounded bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 text-amber-300 text-[11px] flex items-center gap-1 cursor-pointer"
                  >
                    <Wrench className="w-3 h-3" />
                    补拍 Prompt
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onManualImport(
                        { projectId: project.id, scriptId: script.id, kind: 'beat', index: beat.index },
                        'video'
                      )
                    }
                    className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 text-[11px] cursor-pointer"
                  >
                    导入替换
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Right: Embedded https://flow.google.com/ Workspace */}
      {showWebview && (
        <div className="col-span-7 flex flex-col bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
          <div className="px-3 py-2 bg-slate-950 border-b border-slate-800 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs text-slate-300">
              <Globe className="w-4 h-4 text-indigo-400" />
              <span className="font-mono text-[11px]">https://flow.google.com/</span>
              <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-400">
                持久化登录态 · 下载自动入库
              </span>
            </div>
            <button
              type="button"
              onClick={() => getBridge()?.openExternalUrl('https://flow.google.com/')}
              className="flex items-center gap-1 px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-[11px] text-slate-300 cursor-pointer"
            >
              <ExternalLink className="w-3 h-3" />
              系统浏览器打开
            </button>
          </div>
          {isElectron() ? (
            <webview
              src="https://flow.google.com/"
              partition="persist:google-flow"
              allowpopups={true}
              className="flex-1 w-full h-full bg-white"
            />
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-slate-400 space-y-3">
              <RefreshCw className="w-8 h-8 text-indigo-400/50" />
              <div className="text-sm font-medium text-slate-200">Electron 桌面端专属内嵌 Flow 视图</div>
              <p className="text-xs max-w-md leading-relaxed">
                在 Windows 桌面端运行（<code>npm run dev</code> 或打包后的 <code>.exe</code>）时，此处会直接加载持久化登录的{' '}
                <code>https://flow.google.com/</code>，你只需正常点击生成并下载，工作台会自动捕获并归档至左侧对应槽位。
              </p>
            </div>
          )}
        </div>
      )}

      {/* Single-Beat Replacement Prompt Modal */}
      {beatReplaceModal && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4">
          <div className="bg-slate-900 border border-slate-700 rounded-xl max-w-xl w-full p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-amber-300">
                单 Beat 局部双图补拍提示词（Beat {beatReplaceModal.beatIndex}）
              </h3>
              <button
                type="button"
                onClick={() => setBeatReplaceModal(null)}
                className="text-xs text-slate-400 hover:text-slate-200 cursor-pointer"
              >
                关闭
              </button>
            </div>
            <textarea
              rows={7}
              className="w-full bg-slate-950 border border-slate-800 rounded-lg p-3 text-xs font-mono text-slate-200"
              value={beatReplaceModal.prompt}
              onChange={(e) => setBeatReplaceModal({ ...beatReplaceModal, prompt: e.target.value })}
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={async () => {
                  await copyText(beatReplaceModal.prompt);
                  await onArmSlot(
                    {
                      projectId: project.id,
                      scriptId: script.id,
                      kind: 'beat',
                      index: beatReplaceModal.beatIndex,
                    },
                    beatReplaceModal.prompt
                  );
                  setBeatReplaceModal(null);
                }}
                className="px-4 py-2 rounded-lg bg-amber-600 hover:bg-amber-500 text-white text-xs font-semibold cursor-pointer"
              >
                复制 Prompt 并锁定 Beat {beatReplaceModal.beatIndex} 等待下载
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
