import React, { useState } from 'react';
import { CheckCircle2, Globe2, Plus, Save, Settings, X } from 'lucide-react';
import type { AppSettings, MarketPack } from '../../shared/types';

interface Props {
  mode: 'markets' | 'settings';
  markets: MarketPack[];
  settings: AppSettings;
  ffmpegStatus: { available: boolean; version: string } | null;
  onClose: () => void;
  onSaveMarket: (id: string, rawMarkdown: string) => Promise<void>;
  onSaveSettings: (patch: Partial<AppSettings>) => Promise<void>;
}

export const MarketsAndSettingsModal: React.FC<Props> = ({
  mode,
  markets,
  settings,
  ffmpegStatus,
  onClose,
  onSaveMarket,
  onSaveSettings,
}) => {
  const [selectedMarketId, setSelectedMarketId] = useState(markets[0]?.id || 'malaysia');
  const currentMarket = markets.find((m) => m.id === selectedMarketId);
  const [markdownDraft, setMarkdownDraft] = useState(currentMarket?.rawMarkdown || '');
  const [newMarketId, setNewMarketId] = useState('');
  const [settingsDraft, setSettingsDraft] = useState<AppSettings>(settings);
  const [savedNotice, setSavedNotice] = useState('');

  const selectMarket = (m: MarketPack) => {
    setSelectedMarketId(m.id);
    setMarkdownDraft(m.rawMarkdown);
    setSavedNotice('');
  };

  const handleSaveCurrentMarket = async () => {
    await onSaveMarket(selectedMarketId, markdownDraft);
    setSavedNotice(`已保存 markets/${selectedMarketId}.md`);
  };

  const handleCreateMarket = async () => {
    const clean = newMarketId.trim().toLowerCase().replace(/[^a-z0-9_-]/g, '');
    if (!clean) return;
    const template = `# ${clean.toUpperCase()} Market Culture Pack\n\n## 1. 气候与体感痛点槽位\n- \n\n## 2. 高频微场景槽位\n- \n\n## 3. 视觉空间与服饰锚点\n- \n\n## 4. 本土地道口语词库\n- \n\n## 5. 礼仪与合规红线\n- \n\n## 6. 营销节点日历\n- \n`;
    await onSaveMarket(clean, template);
    setSelectedMarketId(clean);
    setMarkdownDraft(template);
    setNewMarketId('');
    setSavedNotice(`已新建 markets/${clean}.md`);
  };

  const handleSaveSettings = async () => {
    await onSaveSettings(settingsDraft);
    setSavedNotice('设置已保存到本地');
  };

  return (
    <div className="fixed inset-0 bg-black/75 flex items-center justify-center z-50 p-6">
      <div className="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-4xl max-h-[85vh] flex flex-col overflow-hidden shadow-2xl">
        <div className="px-5 py-3.5 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-100">
            {mode === 'markets' ? (
              <>
                <Globe2 className="w-4 h-4 text-indigo-400" />
                国家文化数据包管理（markets/*.md · 6 槽位标准模板）
              </>
            ) : (
              <>
                <Settings className="w-4 h-4 text-indigo-400" />
                Windows 工作台设置（模型 API / Flow 监听目录 / FFmpeg / 代理）
              </>
            )}
          </div>
          <button type="button" onClick={onClose} className="text-slate-400 hover:text-slate-200 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        {mode === 'markets' ? (
          <div className="flex-1 grid grid-cols-12 overflow-hidden">
            <div className="col-span-4 border-r border-slate-800 p-3 space-y-2 overflow-y-auto">
              {markets.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => selectMarket(m)}
                  className={`w-full text-left px-3 py-2 rounded-lg text-xs cursor-pointer ${
                    m.id === selectedMarketId
                      ? 'bg-indigo-600 text-white'
                      : 'bg-slate-950 text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  <div className="font-medium">{m.id}.md</div>
                  <div className="text-[10px] opacity-75 truncate">{m.name}</div>
                </button>
              ))}
              <div className="pt-2 border-t border-slate-800 flex gap-1.5">
                <input
                  className="flex-1 bg-slate-950 border border-slate-700 rounded px-2 py-1 text-xs text-slate-200"
                  placeholder="新建如 thailand"
                  value={newMarketId}
                  onChange={(e) => setNewMarketId(e.target.value)}
                />
                <button
                  type="button"
                  onClick={handleCreateMarket}
                  className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  新建
                </button>
              </div>
            </div>
            <div className="col-span-8 p-4 flex flex-col gap-2 overflow-hidden">
              <textarea
                className="flex-1 w-full bg-slate-950 border border-slate-800 rounded-xl p-3 text-xs font-mono text-slate-200 leading-relaxed resize-none"
                value={markdownDraft}
                onChange={(e) => setMarkdownDraft(e.target.value)}
              />
              <div className="flex items-center justify-between">
                <span className="text-xs text-emerald-400">{savedNotice}</span>
                <button
                  type="button"
                  onClick={handleSaveCurrentMarket}
                  className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  保存文化包
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="flex-1 p-5 overflow-y-auto space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-3">
              <label className="block">
                <span className="text-slate-400">Stage 1 大模型引擎</span>
                <select
                  className="mt-1 w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-slate-100"
                  value={settingsDraft.llmProvider}
                  onChange={(e) =>
                    setSettingsDraft({
                      ...settingsDraft,
                      llmProvider: e.target.value as AppSettings['llmProvider'],
                    })
                  }
                >
                  <option value="gemini">Google Gemini API（默认推荐）</option>
                  <option value="openai-compatible">OpenAI 兼容接口（OpenAI / DeepSeek / 通义千问）</option>
                </select>
              </label>
              <label className="block">
                <span className="text-slate-400">模型名称</span>
                <input
                  className="mt-1 w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-slate-100"
                  value={settingsDraft.llmModel}
                  onChange={(e) => setSettingsDraft({ ...settingsDraft, llmModel: e.target.value })}
                  placeholder="gemini-2.5-flash / deepseek-chat"
                />
              </label>
              <label className="block">
                <span className="text-slate-400">API Key（留空则启用离线高标准模板）</span>
                <input
                  type="password"
                  className="mt-1 w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-slate-100"
                  value={settingsDraft.llmApiKey}
                  onChange={(e) => setSettingsDraft({ ...settingsDraft, llmApiKey: e.target.value })}
                  placeholder="AIza... 或 sk-..."
                />
              </label>
              <label className="block">
                <span className="text-slate-400">API Base URL</span>
                <input
                  className="mt-1 w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-slate-100"
                  value={settingsDraft.llmBaseUrl}
                  onChange={(e) => setSettingsDraft({ ...settingsDraft, llmBaseUrl: e.target.value })}
                />
              </label>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-800">
              <label className="block">
                <span className="text-slate-400">Flow 网页下载监听目录（默认 Windows Downloads）</span>
                <input
                  className="mt-1 w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-slate-100 font-mono"
                  value={settingsDraft.downloadsWatchDir}
                  onChange={(e) => setSettingsDraft({ ...settingsDraft, downloadsWatchDir: e.target.value })}
                />
              </label>
              <label className="block">
                <span className="text-slate-400">本地项目工作区目录</span>
                <input
                  className="mt-1 w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-slate-100 font-mono"
                  value={settingsDraft.workDir}
                  onChange={(e) => setSettingsDraft({ ...settingsDraft, workDir: e.target.value })}
                />
              </label>
              <label className="block">
                <span className="text-slate-400">FFmpeg 可执行文件路径</span>
                <input
                  className="mt-1 w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-slate-100 font-mono"
                  value={settingsDraft.ffmpegPath}
                  onChange={(e) => setSettingsDraft({ ...settingsDraft, ffmpegPath: e.target.value })}
                />
              </label>
              <label className="block">
                <span className="text-slate-400">Windows 代理地址（如 http://127.0.0.1:7890）</span>
                <input
                  className="mt-1 w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-slate-100 font-mono"
                  value={settingsDraft.proxyUrl}
                  onChange={(e) => setSettingsDraft({ ...settingsDraft, proxyUrl: e.target.value })}
                  placeholder="留空则使用系统默认网络"
                />
              </label>
              <label className="block">
                <span className="text-slate-400">多产品最大并行任务数（默认 3 路并行）</span>
                <input
                  type="number"
                  min="1"
                  max="8"
                  className="mt-1 w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-slate-100 font-mono"
                  value={settingsDraft.maxConcurrency || 3}
                  onChange={(e) =>
                    setSettingsDraft({
                      ...settingsDraft,
                      maxConcurrency: Math.max(1, Math.min(8, Number(e.target.value) || 3)),
                    })
                  }
                />
              </label>
            </div>

            {ffmpegStatus && (
              <div
                className={`p-3 rounded-lg border flex items-center gap-2 ${
                  ffmpegStatus.available
                    ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                    : 'bg-amber-500/10 border-amber-500/30 text-amber-300'
                }`}
              >
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{ffmpegStatus.version}</span>
              </div>
            )}

            <div className="flex items-center justify-between pt-2">
              <span className="text-emerald-400">{savedNotice}</span>
              <button
                type="button"
                onClick={handleSaveSettings}
                className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                保存设置
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
