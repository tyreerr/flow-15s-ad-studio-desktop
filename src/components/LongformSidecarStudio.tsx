import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Cpu,
  Film,
  Mic2,
  Play,
  Plus,
  Terminal,
  Trash2,
  Upload,
} from 'lucide-react';
import type {
  AdProject,
  BusinessLineId,
  LongformClip,
  SidecarStatus,
} from '../../shared/types';
import { getBridge } from '../lib/bridge';

interface Props {
  project: AdProject;
  onUpdateProject: (updated: AdProject) => void;
  onToast: (msg: string) => void;
}

const BUSINESS_LINES: Array<{ id: BusinessLineId; label: string; desc: string }> = [
  { id: '15s-fast-ad', label: '15s 极速带货', desc: 'Flow/Omni 4 Beat' },
  { id: 'ugc-pro-ad', label: '精品带货 / UGC (30-60s)', desc: '8-12 镜 · 4-Clip 自动分片' },
  { id: 'short-drama-dub', label: 'AI 短剧与出海翻配', desc: 'vo-cues 音文配对 + 0.5s 缓冲' },
  { id: 'music-mv', label: '音乐 MV (60s / 180s)', desc: '节拍分节 · ≥120s 自动 720p 防超 100MB' },
];

function createSampleClips(count: number, durEach: number, prefix: string): LongformClip[] {
  return Array.from({ length: count }, (_, i) => ({
    id: `clip-${Date.now().toString(36)}-${i + 1}`,
    label: `${prefix} ${String(i + 1).padStart(2, '0')}`,
    filePath: '',
    inSec: 0,
    durationSec: durEach,
    sectionTag: i === 0 ? 'Hook' : `Part ${Math.floor(i / 4) + 1}`,
  }));
}

export const LongformSidecarStudio: React.FC<Props> = ({ project, onUpdateProject, onToast }) => {
  const [sidecarStatus, setSidecarStatus] = useState<SidecarStatus | null>(null);
  const [voCuesPath, setVoCuesPath] = useState('');
  const [runningRender, setRunningRender] = useState(false);
  const [runningSidecar, setRunningSidecar] = useState(false);
  const [consoleLogs, setConsoleLogs] = useState<string[]>([]);

  const businessLine: BusinessLineId = project.businessLine || 'ugc-pro-ad';
  const clips: LongformClip[] = project.longformClips || createSampleClips(8, 6.5, 'Shot');

  useEffect(() => {
    const bridge = getBridge();
    if (!bridge) return;
    void bridge.getSidecarStatus().then(setSidecarStatus);
  }, []);

  const totalDuration = Math.round(clips.reduce((s, c) => s + Math.max(0.5, c.durationSec), 0) * 100) / 100;
  const autoChunkTriggered = clips.length > 6 || totalDuration > 45;
  const targetRes = totalDuration >= 120 ? '720x1280' : '1080x1920';
  const batchCount = autoChunkTriggered ? Math.ceil(clips.length / 4) : 1;

  const setClips = (nextClips: LongformClip[]) => {
    onUpdateProject({ ...project, businessLine, longformClips: nextClips });
  };

  const setBusinessLine = (nextLine: BusinessLineId) => {
    onUpdateProject({ ...project, businessLine: nextLine, longformClips: clips });
  };

  const pickClipFile = async (idx: number) => {
    const bridge = getBridge();
    if (!bridge) return;
    const picked = await bridge.pickFile([{ name: 'Videos', extensions: ['mp4', 'mov', 'webm', 'mkv'] }]);
    if (!picked) return;
    setClips(clips.map((c, i) => (i === idx ? { ...c, filePath: picked } : c)));
  };

  const handleRunChunkedRender = async () => {
    const bridge = getBridge();
    if (!bridge) {
      onToast('请在 Windows Electron 桌面端运行 4-Clip 分片渲染引擎');
      return;
    }
    setRunningRender(true);
    try {
      const res = await bridge.runChunkedLongformRender(project.id, businessLine, clips);
      setConsoleLogs(res.logs);
      if (res.success) {
        onToast(`4-Clip 分片预渲染与 stream-copy 合龙完成！`);
      } else {
        onToast(res.error || '分片渲染失败');
      }
    } finally {
      setRunningRender(false);
    }
  };

  const handlePickVoCues = async () => {
    const bridge = getBridge();
    if (!bridge) return;
    const picked = await bridge.pickFile([{ name: 'CSV', extensions: ['csv'] }]);
    if (picked) setVoCuesPath(picked);
  };

  const handleRunMatchVo = async () => {
    const bridge = getBridge();
    if (!bridge) {
      onToast('请在 Windows Electron 桌面端调用 Python Sidecar');
      return;
    }
    if (!voCuesPath) {
      onToast('请先选择 vo-cues.csv 台词语音表');
      return;
    }
    setRunningSidecar(true);
    try {
      const res = await bridge.runMatchVoText(project.id, voCuesPath);
      setConsoleLogs([
        `[Python Sidecar] ${res.scriptName}`,
        res.stdout || '(no stdout)',
        res.stderr ? `STDERR: ${res.stderr}` : '',
      ].filter(Boolean));
      onToast(res.success ? 'match_vo_text.py 音文自动配对完成！' : `执行失败：${res.error}`);
    } finally {
      setRunningSidecar(false);
    }
  };

  return (
    <div className="grid grid-cols-12 gap-4 h-full overflow-hidden">
      {/* Left: 4 Business Lines + 4-Clip Auto-Chunking Planner */}
      <div className="col-span-7 flex flex-col gap-3 overflow-hidden">
        {/* 4 Business Lines Switcher */}
        <div className="bg-slate-900/70 border border-slate-800 rounded-xl p-3.5 space-y-2.5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-100 flex items-center gap-2">
              <Film className="w-4 h-4 text-indigo-400" />
              4 条业务主线 & 4-Clip 自动分片防静帧引擎
            </h2>
            <div className="flex gap-1.5">
              <button
                type="button"
                onClick={() => setClips(createSampleClips(8, 6.5, 'UGC Shot'))}
                className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-[10px] text-slate-300 cursor-pointer"
              >
                载入 8 镜 52s 模板
              </button>
              <button
                type="button"
                onClick={() => setClips(createSampleClips(16, 9.0, 'MV Beat'))}
                className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-[10px] text-slate-300 cursor-pointer"
              >
                载入 16 镜 144s MV
              </button>
            </div>
          </div>

          <div className="grid grid-cols-4 gap-2">
            {BUSINESS_LINES.map((bl) => (
              <button
                key={bl.id}
                type="button"
                onClick={() => setBusinessLine(bl.id)}
                className={`p-2 rounded-lg border text-left transition cursor-pointer ${
                  businessLine === bl.id
                    ? 'bg-indigo-600/20 border-indigo-500 text-indigo-200'
                    : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                }`}
              >
                <div className="text-xs font-semibold truncate">{bl.label}</div>
                <div className="text-[10px] opacity-75 truncate mt-0.5">{bl.desc}</div>
              </button>
            ))}
          </div>

          {/* Live Auto-Chunk Trigger Banner */}
          <div
            className={`p-2.5 rounded-lg border text-xs flex items-center justify-between gap-2 ${
              autoChunkTriggered
                ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                : 'bg-slate-950 border-slate-800 text-slate-400'
            }`}
          >
            <div>
              <div className="font-semibold">
                {autoChunkTriggered
                  ? `已自动启用 4-Clip 分片防静帧模式（共 ${batchCount} 批 · stream-copy 无损合龙）`
                  : `常规单批模式（${clips.length} 镜 · ${totalDuration}s，超过 6 段或 45s 自动分片）`}
              </div>
              <div className="text-[11px] opacity-80 mt-0.5">
                锁定输出流参数：{targetRes} · 30fps CFR · GOP=30 · SDR Rec.709 · AAC 48kHz
              </div>
            </div>
            <button
              type="button"
              onClick={() =>
                setClips([
                  ...clips,
                  {
                    id: `clip-${Date.now().toString(36)}`,
                    label: `Shot ${String(clips.length + 1).padStart(2, '0')}`,
                    filePath: '',
                    inSec: 0,
                    durationSec: 5.0,
                    sectionTag: `Part ${Math.floor(clips.length / 4) + 1}`,
                  },
                ])
              }
              className="shrink-0 px-2.5 py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              加镜头
            </button>
          </div>
        </div>

        {/* Clips Table */}
        <div className="flex-1 bg-slate-900/70 border border-slate-800 rounded-xl p-3 overflow-y-auto space-y-1.5">
          {clips.map((clip, idx) => (
            <div
              key={clip.id}
              className="grid grid-cols-12 gap-2 items-center p-2 rounded-lg bg-slate-950 border border-slate-800 text-xs"
            >
              <span className="col-span-2 font-mono text-[11px] text-indigo-300">
                B{Math.floor(idx / 4) + 1} · #{idx + 1}
              </span>
              <input
                className="col-span-3 bg-slate-900 border border-slate-800 rounded px-2 py-1 text-xs text-slate-200"
                value={clip.label}
                onChange={(e) =>
                  setClips(clips.map((c, i) => (i === idx ? { ...c, label: e.target.value } : c)))
                }
              />
              <input
                type="number"
                step="0.5"
                min="0.5"
                className="col-span-2 bg-slate-900 border border-slate-800 rounded px-2 py-1 text-xs text-slate-200"
                value={clip.durationSec}
                onChange={(e) =>
                  setClips(clips.map((c, i) => (i === idx ? { ...c, durationSec: Number(e.target.value) } : c)))
                }
                title="时长(秒)"
              />
              <div className="col-span-4 flex items-center gap-1 min-w-0">
                <span className="text-[10px] text-slate-400 truncate flex-1" title={clip.filePath}>
                  {clip.filePath ? clip.filePath.split(/[\\/]/).pop() : '未绑定视频'}
                </span>
                <button
                  type="button"
                  onClick={() => pickClipFile(idx)}
                  className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-[10px] text-slate-200 flex items-center gap-0.5 cursor-pointer shrink-0"
                >
                  <Upload className="w-3 h-3" />
                  选片
                </button>
              </div>
              <button
                type="button"
                onClick={() => setClips(clips.filter((_, i) => i !== idx))}
                className="col-span-1 flex justify-center text-slate-500 hover:text-rose-400 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>

        <button
          type="button"
          disabled={runningRender}
          onClick={handleRunChunkedRender}
          className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer"
        >
          <Play className="w-4 h-4" />
          {runningRender
            ? '正在执行 4-Clip 分片预渲染与 stream-copy 合龙...'
            : `执行 ${autoChunkTriggered ? `4-Clip (${batchCount} 批) 分片预渲染 + 无损合龙` : '长片无字幕干净母版渲染'}`}
        </button>
      </div>

      {/* Right: Python Sidecar Engine (match_vo_text.py / build_matrix_variants.py / batch.py) */}
      <div className="col-span-5 flex flex-col gap-3 overflow-hidden">
        <div className="bg-slate-900/70 border border-slate-800 rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-100 flex items-center gap-2">
              <Cpu className="w-4 h-4 text-sky-400" />
              内置 Python Sidecar 脚本内核
            </h3>
            <span
              className={`text-[10px] px-2 py-0.5 rounded border ${
                sidecarStatus?.pythonAvailable
                  ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                  : 'bg-amber-500/15 text-amber-300 border-amber-500/30'
              }`}
            >
              {sidecarStatus?.pythonAvailable ? sidecarStatus.pythonVersion : '待检测 Python 3'}
            </span>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {(sidecarStatus?.availableScripts || ['match_vo_text.py', 'build_matrix_variants.py', 'batch.py']).map(
              (sc) => (
                <span
                  key={sc}
                  className="text-[11px] font-mono px-2 py-1 rounded bg-slate-950 border border-slate-800 text-indigo-300 flex items-center gap-1"
                >
                  <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                  {sc}
                </span>
              )
            )}
          </div>

          <div className="pt-2 border-t border-slate-800 space-y-2">
            <div className="text-xs font-semibold text-sky-300 flex items-center gap-1.5">
              <Mic2 className="w-3.5 h-3.5" />
              AV-Text 音文自动配对（`match_vo_text.py`）
            </div>
            <p className="text-[11px] text-slate-400">
              自动测每段语音真实时长、按 `shot_id` 对齐生成 `aligned_captions.srt` 与 `vo_merged.wav`，严格锁定带货语速窗 `1.10x–1.18x` 防失真。
            </p>
            <div className="flex gap-2">
              <input
                className="flex-1 bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs font-mono text-slate-200"
                value={voCuesPath}
                onChange={(e) => setVoCuesPath(e.target.value)}
                placeholder="选择 vo-cues.csv 路径..."
              />
              <button
                type="button"
                onClick={handlePickVoCues}
                className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 cursor-pointer"
              >
                浏览 CSV
              </button>
            </div>
            <button
              type="button"
              disabled={runningSidecar}
              onClick={handleRunMatchVo}
              className="w-full py-2 rounded-lg bg-sky-600 hover:bg-sky-500 disabled:opacity-50 text-white text-xs font-semibold cursor-pointer"
            >
              {runningSidecar ? '正在运行 match_vo_text.py...' : '运行音文自动配对 (match_vo_text.py)'}
            </button>
          </div>
        </div>

        {/* Sidecar & Chunked Render Console */}
        <div className="flex-1 bg-slate-950 border border-slate-800 rounded-xl p-3 flex flex-col gap-2 min-h-[180px]">
          <div className="text-xs font-medium text-slate-300 flex items-center gap-1.5">
            <Terminal className="w-3.5 h-3.5 text-indigo-400" />
            Sidecar & 4-Clip 渲染控制台输出
          </div>
          <pre className="flex-1 overflow-y-auto text-[11px] font-mono text-slate-300 bg-slate-900/60 p-2.5 rounded-lg whitespace-pre-wrap">
            {consoleLogs.length > 0
              ? consoleLogs.join('\n')
              : '就绪：支持 60s 精品带货 / 短剧翻配 / 180s MV 四段自动分片渲染，以及内置 Python 脚本内核直接调用。'}
          </pre>
        </div>
      </div>
    </div>
  );
};
