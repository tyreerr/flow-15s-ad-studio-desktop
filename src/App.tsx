import React, { useEffect, useState } from 'react';
import {
  Clapperboard,
  Cpu,
  Film,
  FolderPlus,
  GitBranch,
  Globe2,
  Loader2,
  PlayCircle,
  Settings,
  ShieldCheck,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type {
  AdProject,
  AdScript,
  AppSettings,
  ArmedSlotTarget,
  AssemblyOptions,
  AssemblyResult,
  AuditReport,
  MarketPack,
  SkuProfile,
  WorkbenchJob,
} from '../shared/types';
import { copyText, getBridge } from './lib/bridge';
import { Stage1ScriptStudio } from './components/Stage1ScriptStudio';
import { Stage23FlowStudio } from './components/Stage23FlowStudio';
import { Stage4AssemblyStudio } from './components/Stage4AssemblyStudio';
import { Stage5AuditStudio } from './components/Stage5AuditStudio';
import { MatrixBatchStudio } from './components/MatrixBatchStudio';
import { LongformSidecarStudio } from './components/LongformSidecarStudio';
import { MarketsAndSettingsModal } from './components/MarketsAndSettingsModal';
import { TaskQueueBar } from './components/TaskQueueBar';

type StageTab = 1 | 2 | 4 | 5 | 6 | 7;

function createEmptyProject(index = 1): AdProject {
  const now = new Date().toISOString();
  return {
    id: `proj-${Date.now().toString(36)}-${index}`,
    name: index === 1 ? 'M10 Luxe Parfum Mist (MY)' : `新品 SKU-${index}`,
    createdAt: now,
    updatedAt: now,
    sku: {
      skuCode: index === 1 ? 'M10' : `SKU${index}`,
      productName: index === 1 ? 'Luxe Parfum Mist' : `Product ${index}`,
      category: 'Fragrance / Body Mist',
      concentrationOrSpec: 'Luxe Parfum Mist 236ml',
      keyNotesOrIngredients: 'Pear, Mandarin Orange, Jasmine',
      sellingPoints: 'Wangi lembut tak pening kepala, tahan 6-8 jam, mesra kulit',
      complianceNotes: '未获 Halal 认证，禁写 Halal；留香口径统一写 Tahan 6-8 jam',
      isUncappedContainer: true,
      aestheticTrack: 'track-b-ugc',
      refImagePath: '',
      packshotImagePath: '',
      targetMarketId: 'malaysia',
    },
    scripts: [],
  };
}

const DEFAULT_FALLBACK_MARKET: MarketPack = {
  id: 'malaysia',
  name: 'Malaysia (TikTok Shop MY)',
  filePath: 'markets/malaysia.md',
  languageCode: 'MY',
  defaultVoice: 'ms-MY-YasminNeural',
  rawMarkdown: '# Malaysia Market Culture Pack',
  slots: {
    climatePain: 'panas terik / bau mamak / turun Grab masuk aircond',
    microScenes: '办公桌补喷 / Grab 车内急救 / 喷在 tudung',
    visualAnchors: 'Hijab / modest pastel blouse / iced kopi',
    slangLexicon: 'Wangi lembut / Confirm tahan / Beg kuning',
    complianceRules: '禁未经认证宣称 Halal；禁印尼语串词',
    seasonalNodes: 'Raya / Merdeka / Payday Sale',
  },
};

const DEFAULT_SETTINGS: AppSettings = {
  llmProvider: 'gemini',
  llmApiKey: '',
  llmBaseUrl: 'https://generativelanguage.googleapis.com/v1beta',
  llmModel: 'gemini-2.5-flash',
  mediaProvider: 'flow-web-bridge',
  downloadsWatchDir: 'C:\\Users\\User\\Downloads',
  ffmpegPath: 'ffmpeg',
  ffprobePath: 'ffprobe',
  proxyUrl: '',
  workDir: 'C:\\Users\\User\\FlowAdStudioWorkspace',
  maxConcurrency: 3,
};

export default function App() {
  const [projects, setProjects] = useState<AdProject[]>([]);
  const [selectedBatchIds, setSelectedBatchIds] = useState<string[]>([]);
  const [activeProjectId, setActiveProjectId] = useState<string>('');
  const [activeStage, setActiveStage] = useState<StageTab>(1);
  const [activeScriptIdx, setActiveScriptIdx] = useState<number>(0);

  const [markets, setMarkets] = useState<MarketPack[]>([DEFAULT_FALLBACK_MARKET]);
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [ffmpegStatus, setFfmpegStatus] = useState<{ available: boolean; version: string } | null>(null);
  const [modalMode, setModalMode] = useState<'markets' | 'settings' | null>(null);

  const [jobs, setJobs] = useState<WorkbenchJob[]>([]);
  const [statusNote, setStatusNote] = useState('');
  const [armedTarget, setArmedTarget] = useState<ArmedSlotTarget | null>(null);
  const [watcherStatus, setWatcherStatus] = useState('');
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  useEffect(() => {
    const bridge = getBridge();
    if (!bridge) {
      const initial = [createEmptyProject(1), createEmptyProject(2)];
      setProjects(initial);
      setActiveProjectId(initial[0].id);
      return;
    }

    const init = async () => {
      const [loadedSettings, loadedMarkets, loadedProjects, ffStatus, flowStatus, loadedJobs] = await Promise.all([
        bridge.getSettings(),
        bridge.listMarkets(),
        bridge.listProjects(),
        bridge.checkFfmpeg(),
        bridge.getFlowStatus(),
        bridge.listJobs(),
      ]);
      setSettings(loadedSettings);
      if (loadedMarkets.length > 0) setMarkets(loadedMarkets);
      setFfmpegStatus(ffStatus);
      setArmedTarget(flowStatus.armed);
      setWatcherStatus(flowStatus.statusText);
      setJobs(loadedJobs);

      if (loadedProjects.length > 0) {
        setProjects(loadedProjects);
        setActiveProjectId(loadedProjects[0].id);
      } else {
        const created = await bridge.saveProject(createEmptyProject(1));
        setProjects([created]);
        setActiveProjectId(created.id);
      }
    };
    void init();

    const unsubAsset = bridge.onAssetCaptured(async (evt) => {
      const status = await bridge.getFlowStatus();
      setArmedTarget(status.armed);
      setWatcherStatus(status.statusText);
      showToast(`已自动捕获 Flow 素材：${evt.originalFileName}`);
    });
    const unsubJobs = bridge.onJobsUpdated((updatedJobs) => setJobs(updatedJobs));
    const unsubProjects = bridge.onProjectsUpdated((updatedProjects) => setProjects(updatedProjects));

    return () => {
      unsubAsset();
      unsubJobs();
      unsubProjects();
    };
  }, []);

  const activeProject = projects.find((p) => p.id === activeProjectId) || projects[0];
  const activeScript = activeProject?.scripts[activeScriptIdx];

  const isProjectRunning = (projectId: string) =>
    jobs.some((j) => j.projectId === projectId && (j.status === 'running' || j.status === 'queued'));

  const persistProject = async (updated: AdProject) => {
    setProjects((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
    const bridge = getBridge();
    if (bridge) {
      await bridge.saveProject(updated);
    }
  };

  const handleNewProject = async () => {
    const next = createEmptyProject(projects.length + 1);
    const bridge = getBridge();
    const saved = bridge ? await bridge.saveProject(next) : next;
    setProjects((prev) => [saved, ...prev]);
    setActiveProjectId(saved.id);
    setActiveScriptIdx(0);
    setActiveStage(1);
  };

  const handleDeleteProject = async (id: string) => {
    if (projects.length <= 1) return;
    const bridge = getBridge();
    if (bridge) await bridge.deleteProject(id);
    const remaining = projects.filter((p) => p.id !== id);
    setProjects(remaining);
    setSelectedBatchIds((prev) => prev.filter((x) => x !== id));
    if (activeProjectId === id) setActiveProjectId(remaining[0].id);
  };

  const toggleBatchSelect = (id: string) => {
    setSelectedBatchIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleBatchGenerateScripts = async () => {
    const targetIds = selectedBatchIds.length > 0 ? selectedBatchIds : activeProject ? [activeProject.id] : [];
    if (targetIds.length === 0) return;
    const bridge = getBridge();
    if (!bridge) {
      showToast('请在 Electron 桌面端运行以启用多产品后台并行引擎');
      return;
    }
    await bridge.enqueueBatchScripts(targetIds);
    showToast(`已将 ${targetIds.length} 个产品的脚本生成任务投入并行队列！可继续自由操作其他产品`);
  };

  const handleUpdateSku = (patch: Partial<SkuProfile>) => {
    if (!activeProject) return;
    const nextSku = { ...activeProject.sku, ...patch };
    const nextName = `${nextSku.skuCode || 'SKU'} ${nextSku.productName || 'Ad'}`.trim();
    void persistProject({ ...activeProject, name: nextName, sku: nextSku });
  };

  const handleUpdateScript = (scriptId: string, updater: (s: AdScript) => AdScript) => {
    if (!activeProject) return;
    const nextScripts = activeProject.scripts.map((s) => (s.id === scriptId ? updater(s) : s));
    void persistProject({ ...activeProject, scripts: nextScripts });
  };

  const handleGenerateScripts = async () => {
    if (!activeProject) return;
    const bridge = getBridge();
    if (!bridge) {
      showToast('请在 Electron 桌面端运行以启用本地脚本与并行队列引擎');
      return;
    }
    await bridge.enqueueBatchScripts([activeProject.id]);
    setStatusNote(`已将 [${activeProject.name}] 加入并行生成队列，你可以立即切换到其他产品继续编辑！`);
    showToast(`[${activeProject.name}] 已加入并行队列生成 3 套脚本`);
  };

  const handleArmSlot = async (target: ArmedSlotTarget | null, promptToCopy?: string) => {
    if (promptToCopy) await copyText(promptToCopy);
    const bridge = getBridge();
    if (!bridge) {
      setArmedTarget(target);
      showToast(target ? '已复制 Prompt（请粘贴到 flow.google.com）' : '已取消槽位锁定');
      return;
    }
    const res = await bridge.armFlowSlot(target);
    setArmedTarget(res.armed);
    setWatcherStatus(res.statusText);
    if (target) showToast('已复制 Prompt 并锁定下载监听：在右侧 Flow 生成下载后将自动入库');
  };

  const handleManualImport = async (target: ArmedSlotTarget, mediaType: 'image' | 'video') => {
    const bridge = getBridge();
    if (!bridge) return;
    const filters =
      mediaType === 'image'
        ? [{ name: 'Images', extensions: ['png', 'jpg', 'jpeg', 'webp'] }]
        : [{ name: 'Videos', extensions: ['mp4', 'mov', 'webm', 'mkv'] }];
    const picked = await bridge.pickFile(filters);
    if (!picked) return;
    await bridge.importAssetToSlot(picked, target);
    showToast('本地素材已归档到项目槽位');
  };

  const handleRunAssembly = async (options: AssemblyOptions): Promise<AssemblyResult> => {
    const bridge = getBridge();
    if (!bridge) {
      return { success: false, logs: ['Browser preview mode'], error: '请在 Windows Electron 桌面端执行本地 FFmpeg 合成' };
    }
    const res = await bridge.runAssembly(options);
    if (res.success) showToast('分段 FFmpeg 合成与 1fps 接触表已完成！');
    return res;
  };

  const handleEnqueueAssembly = async (options: AssemblyOptions): Promise<void> => {
    const bridge = getBridge();
    if (!bridge) {
      showToast('请在 Windows Electron 桌面端启用并行 FFmpeg 渲染队列');
      return;
    }
    await bridge.enqueueAssemblyJob(options);
    showToast('已加入后台并行 FFmpeg 渲染队列，可切换其他产品继续制作！');
  };

  const handleRunAudit = async (): Promise<AuditReport | null> => {
    const bridge = getBridge();
    if (!bridge || !activeProject || !activeScript) return null;
    const report = await bridge.runAudit(activeProject.id, activeScript.id);
    showToast('六维发布前审核报告已生成');
    return report;
  };

  const handleExportEvidenceHtml = async (): Promise<void> => {
    const bridge = getBridge();
    if (!bridge || !activeProject || !activeScript) {
      showToast('请在 Windows Electron 桌面端导出单文件证据化 HTML 报告');
      return;
    }
    const res = await bridge.exportEvidenceHtml(activeProject.id, activeScript.id);
    showToast(`已导出单文件证据化审核报告：${res.filePath.split(/[\\/]/).pop()}`);
  };

  const stages: Array<{ id: StageTab; label: string; sub: string; icon: React.ReactNode }> = [
    { id: 1, label: 'Stage 1 参考图 & 脚本', sub: '双轨美学 / Prompt 复制区', icon: <Sparkles className="w-4 h-4" /> },
    { id: 2, label: 'Stage 2–3 Flow 协同', sub: '关键帧 / 15s / 单段替换', icon: <Film className="w-4 h-4" /> },
    { id: 4, label: 'Stage 4 短视频剪辑台', sub: '3 档安全区 / 5 贴片 / 六件套', icon: <Clapperboard className="w-4 h-4" /> },
    { id: 6, label: '矩阵裂变 (N×M)', sub: '测 Hook / 防判重门禁', icon: <GitBranch className="w-4 h-4" /> },
    { id: 7, label: '长片分片 & Sidecar', sub: '4 主线 / 4-Clip / 音文配对', icon: <Cpu className="w-4 h-4" /> },
    { id: 5, label: 'Stage 5 审片与合规', sub: '六维门禁 / HTML 证据报告', icon: <ShieldCheck className="w-4 h-4" /> },
  ];

  return (
    <div className="h-screen w-screen flex bg-slate-950 text-slate-100 overflow-hidden">
      {/* Multi-Product Concurrent Sidebar */}
      <aside className="w-64 bg-slate-900/90 border-r border-slate-800 flex flex-col shrink-0">
        <div className="px-4 py-3.5 border-b border-slate-800">
          <div className="text-sm font-bold tracking-tight text-white">Flow 15s Ad Studio</div>
          <div className="text-[10px] text-indigo-400 font-medium mt-0.5">多产品并行 · 短视频制作工作台</div>
        </div>

        <div className="p-3 flex-1 overflow-y-auto space-y-2">
          <div className="flex items-center justify-between px-1">
            <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
              产品矩阵 ({projects.length})
            </span>
            <button
              type="button"
              onClick={handleNewProject}
              className="flex items-center gap-1 px-2 py-1 rounded bg-indigo-600/20 hover:bg-indigo-600/30 text-indigo-300 text-[11px] cursor-pointer"
              title="新建产品项目"
            >
              <FolderPlus className="w-3.5 h-3.5" />
              新建产品
            </button>
          </div>

          {selectedBatchIds.length > 0 && (
            <button
              type="button"
              onClick={handleBatchGenerateScripts}
              className="w-full py-1.5 px-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <PlayCircle className="w-3.5 h-3.5" />
              并行生成已选 {selectedBatchIds.length} 个产品脚本
            </button>
          )}

          {projects.map((p) => {
            const busy = isProjectRunning(p.id);
            const checked = selectedBatchIds.includes(p.id);
            const assembledCount = p.scripts.filter((s) => Boolean(s.assembledVideoPath)).length;
            return (
              <div
                key={p.id}
                onClick={() => {
                  setActiveProjectId(p.id);
                  setActiveScriptIdx(0);
                }}
                className={`group flex items-start gap-2 px-2.5 py-2 rounded-lg text-xs cursor-pointer transition ${
                  p.id === activeProject?.id
                    ? 'bg-indigo-600/20 text-indigo-200 border border-indigo-500/40'
                    : 'text-slate-400 hover:bg-slate-800/70 hover:text-slate-200 border border-transparent'
                }`}
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onClick={(e) => e.stopPropagation()}
                  onChange={() => toggleBatchSelect(p.id)}
                  className="mt-1 accent-emerald-500 cursor-pointer"
                  title="勾选参与多产品并行批量生成"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    {busy && <Loader2 className="w-3 h-3 text-emerald-400 animate-spin shrink-0" />}
                    <span className="font-medium truncate">{p.name}</span>
                  </div>
                  <div className="text-[10px] text-slate-500 flex items-center gap-1.5 mt-0.5">
                    <span>{p.sku.targetMarketId.toUpperCase()}</span>
                    <span>· {p.scripts.length} 脚本</span>
                    {assembledCount > 0 && <span className="text-emerald-400">· {assembledCount} 成片</span>}
                  </div>
                </div>
                {projects.length > 1 && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      void handleDeleteProject(p.id);
                    }}
                    className="opacity-0 group-hover:opacity-100 p-1 text-slate-500 hover:text-rose-400 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            );
          })}
        </div>

        <div className="p-3 border-t border-slate-800 space-y-1.5">
          <button
            type="button"
            onClick={() => setModalMode('markets')}
            className="w-full flex items-center gap-2 px-3 py-2 rounded-lg bg-slate-950 hover:bg-slate-800 text-xs text-slate-300 border border-slate-800 cursor-pointer"
          >
            <Globe2 className="w-3.5 h-3.5 text-indigo-400" />
            国家文化包 ({markets.length})
          </button>
          <button
            type="button"
            onClick={() => setModalMode('settings')}
            className="w-full flex items-center gap-2 px-3 py-2 rounded-lg bg-slate-950 hover:bg-slate-800 text-xs text-slate-300 border border-slate-800 cursor-pointer"
          >
            <Settings className="w-3.5 h-3.5 text-slate-400" />
            模型 / 并发数 ({settings.maxConcurrency}) / FFmpeg
          </button>
        </div>
      </aside>

      {/* Main Content + Bottom Parallel Task Center */}
      <main className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <header className="px-4 py-2.5 bg-slate-900/60 border-b border-slate-800 flex items-center justify-between gap-3 shrink-0 overflow-x-auto">
          <div className="flex items-center gap-1.5">
            {stages.map((st) => (
              <button
                key={st.id}
                type="button"
                onClick={() => setActiveStage(st.id)}
                className={`flex items-center gap-2 px-3 py-2 rounded-xl text-left transition cursor-pointer border shrink-0 ${
                  activeStage === st.id
                    ? 'bg-indigo-600 text-white border-indigo-500 shadow-lg shadow-indigo-950/50'
                    : 'bg-slate-950/70 text-slate-400 border-slate-800 hover:text-slate-200'
                }`}
              >
                {st.icon}
                <div>
                  <div className="text-xs font-semibold leading-none">{st.label}</div>
                  <div className={`text-[10px] mt-0.5 ${activeStage === st.id ? 'text-indigo-100/80' : 'text-slate-500'}`}>
                    {st.sub}
                  </div>
                </div>
              </button>
            ))}
          </div>

          {activeProject && activeProject.scripts.length > 0 && activeStage !== 1 && activeStage !== 6 && (
            <div className="flex items-center gap-1 bg-slate-950 p-1 rounded-lg border border-slate-800 shrink-0">
              {activeProject.scripts.map((s, idx) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setActiveScriptIdx(idx)}
                  className={`px-2.5 py-1 rounded text-[11px] font-medium cursor-pointer ${
                    idx === activeScriptIdx ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Script {s.angle}
                </button>
              ))}
            </div>
          )}
        </header>

        <section className="flex-1 p-4 overflow-hidden">
          {activeProject && activeStage === 1 && (
            <Stage1ScriptStudio
              project={activeProject}
              markets={markets}
              activeScriptIdx={activeScriptIdx}
              onSelectScriptIdx={setActiveScriptIdx}
              onUpdateSku={handleUpdateSku}
              onGenerateScripts={handleGenerateScripts}
              onUpdateScript={handleUpdateScript}
              generating={isProjectRunning(activeProject.id)}
              statusNote={statusNote}
            />
          )}
          {activeProject && activeStage === 2 && (
            <Stage23FlowStudio
              project={activeProject}
              script={activeScript}
              armedTarget={armedTarget}
              watcherStatus={watcherStatus}
              onArmSlot={handleArmSlot}
              onManualImport={handleManualImport}
            />
          )}
          {activeProject && activeStage === 4 && (
            <Stage4AssemblyStudio
              project={activeProject}
              script={activeScript}
              onRunAssembly={handleRunAssembly}
              onEnqueueAssembly={handleEnqueueAssembly}
            />
          )}
          {activeProject && activeStage === 6 && (
            <MatrixBatchStudio project={activeProject} onToast={showToast} />
          )}
          {activeProject && activeStage === 7 && (
            <LongformSidecarStudio
              project={activeProject}
              onUpdateProject={(updated) => void persistProject(updated)}
              onToast={showToast}
            />
          )}
          {activeProject && activeStage === 5 && (
            <Stage5AuditStudio
              script={activeScript}
              onRunAudit={handleRunAudit}
              onExportEvidenceHtml={handleExportEvidenceHtml}
              onJumpStage={(st) => setActiveStage(st === 3 ? 2 : st)}
            />
          )}
        </section>

        {/* Bottom Parallel Multi-Product Task Center */}
        <TaskQueueBar
          jobs={jobs}
          maxConcurrency={settings.maxConcurrency || 3}
          onJumpProject={(projectId, scriptId) => {
            setActiveProjectId(projectId);
            const targetProj = projects.find((p) => p.id === projectId);
            if (targetProj && scriptId) {
              const sIdx = targetProj.scripts.findIndex((s) => s.id === scriptId);
              if (sIdx >= 0) setActiveScriptIdx(sIdx);
            }
          }}
          onClearFinished={async () => {
            const bridge = getBridge();
            if (bridge) setJobs(await bridge.clearFinishedJobs());
          }}
        />
      </main>

      {modalMode && (
        <MarketsAndSettingsModal
          mode={modalMode}
          markets={markets}
          settings={settings}
          ffmpegStatus={ffmpegStatus}
          onClose={() => setModalMode(null)}
          onSaveMarket={async (id, raw) => {
            const bridge = getBridge();
            if (!bridge) return;
            await bridge.saveMarket(id, raw);
            setMarkets(await bridge.listMarkets());
          }}
          onSaveSettings={async (patch) => {
            const bridge = getBridge();
            if (!bridge) {
              setSettings((s) => ({ ...s, ...patch }));
              return;
            }
            const saved = await bridge.saveSettings(patch);
            setSettings(saved);
            setFfmpegStatus(await bridge.checkFfmpeg());
            const fs = await bridge.getFlowStatus();
            setWatcherStatus(fs.statusText);
          }}
        />
      )}

      {toast && (
        <div className="fixed bottom-12 right-5 z-50 px-4 py-2.5 rounded-xl bg-slate-800 border border-indigo-500/50 text-xs text-slate-100 shadow-2xl">
          {toast}
        </div>
      )}
    </div>
  );
}
