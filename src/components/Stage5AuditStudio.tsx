import React, { useState } from 'react';
import { AlertOctagon, AlertTriangle, ArrowUpRight, CheckCircle2, FileCode2, Info, ShieldCheck } from 'lucide-react';
import type { AdScript, AuditReport, AuditSeverity } from '../../shared/types';

interface Props {
  script: AdScript | undefined;
  onRunAudit: () => Promise<AuditReport | null>;
  onExportEvidenceHtml: () => Promise<void>;
  onJumpStage: (stage: 1 | 2 | 3 | 4) => void;
}

const SEVERITY_STYLE: Record<AuditSeverity, string> = {
  致命: 'bg-rose-500/20 text-rose-300 border-rose-500/40',
  中等: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
  轻微: 'bg-sky-500/20 text-sky-300 border-sky-500/40',
  正确: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
  风险提示: 'bg-purple-500/20 text-purple-300 border-purple-500/40',
};

export const Stage5AuditStudio: React.FC<Props> = ({ script, onRunAudit, onExportEvidenceHtml, onJumpStage }) => {
  const [auditing, setAuditing] = useState(false);

  if (!script) {
    return <div className="h-full flex items-center justify-center text-slate-400 text-sm">请先在 Stage 1 生成脚本。</div>;
  }

  const report = script.auditReport;

  const handleRun = async () => {
    setAuditing(true);
    try {
      await onRunAudit();
    } finally {
      setAuditing(false);
    }
  };

  return (
    <div className="h-full flex flex-col gap-4 overflow-hidden">
      {/* Top Action & Summary Bar */}
      <div className="bg-slate-900/70 border border-slate-800 rounded-xl p-4 flex items-center justify-between gap-4">
        <div>
          <h2 className="text-sm font-semibold text-slate-100 flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-indigo-400" />
            Stage 5：发布前六维度审核与合规门禁（含极限词 / AIGC 标识 / 证据化 HTML）
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            覆盖文案/SKU 一致性、大马/泰/印尼本土词库、物理去盖与接触表、口径自洽、1080×1920 规格安全区、广告法极限词与 GB 45438-2025 合规。
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {report && (
            <button
              type="button"
              onClick={onExportEvidenceHtml}
              className="px-3.5 py-2 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/40 text-emerald-300 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <FileCode2 className="w-3.5 h-3.5" />
              导出单文件证据化 HTML 报告
            </button>
          )}
          <button
            type="button"
            disabled={auditing}
            onClick={handleRun}
            className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs font-semibold cursor-pointer"
          >
            {auditing ? '正在运行六维体检...' : '运行六维发布前审核'}
          </button>
        </div>
      </div>

      {!report ? (
        <div className="flex-1 flex flex-col items-center justify-center bg-slate-900/40 border border-slate-800 rounded-xl text-slate-400 text-xs">
          点击右上角「运行六维发布前审核」即可生成分级证据报告（致命 / 中等 / 轻微 / 正确 / 风险提示）。
        </div>
      ) : (
        <div className="flex-1 grid grid-cols-12 gap-4 overflow-hidden">
          {/* Left: Severity Scorecard + Tech Specs */}
          <div className="col-span-4 space-y-3 overflow-y-auto">
            <div className="grid grid-cols-2 gap-2">
              {(['致命', '中等', '轻微', '风险提示', '正确'] as AuditSeverity[]).map((sev) => (
                <div key={sev} className={`p-3 rounded-xl border ${SEVERITY_STYLE[sev]}`}>
                  <div className="text-[11px] opacity-80">{sev}</div>
                  <div className="text-2xl font-bold mt-0.5">{report.counts[sev]}</div>
                </div>
              ))}
            </div>

            <div className="bg-slate-900/70 border border-slate-800 rounded-xl p-3.5 space-y-1.5 text-xs">
              <div className="font-semibold text-slate-200 mb-2">成片技术参数核验</div>
              <div className="flex justify-between text-slate-400">
                <span>分辨率</span>
                <span className="font-mono text-slate-200">
                  {report.techSpecs.width ? `${report.techSpecs.width}x${report.techSpecs.height}` : '未合成'}
                </span>
              </div>
              <div className="flex justify-between text-slate-400">
                <span>帧率 / 时长</span>
                <span className="font-mono text-slate-200">
                  {report.techSpecs.fps ? `${report.techSpecs.fps}fps / ${report.techSpecs.durationSec}s` : '—'}
                </span>
              </div>
              <div className="flex justify-between text-slate-400">
                <span>文件名</span>
                <span className="font-mono text-slate-200 truncate max-w-[180px]">
                  {report.techSpecs.outputFileName || '—'}
                </span>
              </div>
            </div>

            {script.contactSheetPath && (
              <div className="bg-slate-900/70 border border-slate-800 rounded-xl p-3 space-y-2">
                <div className="text-xs font-semibold text-slate-200">1fps 视觉接触表（肉眼快筛穿模）</div>
                <img
                  src={`file://${script.contactSheetPath}`}
                  alt="1fps contact sheet"
                  className="w-full rounded-lg border border-slate-800"
                />
              </div>
            )}
          </div>

          {/* Right: Detailed Findings with Jump-to-Fix */}
          <div className="col-span-8 bg-slate-900/70 border border-slate-800 rounded-xl p-4 overflow-y-auto space-y-2.5">
            {report.findings.map((f) => (
              <div key={f.id} className="p-3 rounded-lg bg-slate-950 border border-slate-800 flex items-start justify-between gap-3">
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className={`text-[11px] font-semibold px-2 py-0.5 rounded border ${SEVERITY_STYLE[f.severity]}`}>
                      {f.severity}
                    </span>
                    <span className="text-[11px] text-slate-500">
                      维度 {f.dimension} · {f.dimensionName}
                    </span>
                  </div>
                  <div className="text-xs font-semibold text-slate-100 flex items-center gap-1.5">
                    {f.severity === '致命' ? (
                      <AlertOctagon className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                    ) : f.severity === '正确' ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    ) : f.severity === '风险提示' ? (
                      <Info className="w-3.5 h-3.5 text-purple-400 shrink-0" />
                    ) : (
                      <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                    )}
                    {f.title}
                  </div>
                  <p className="text-[11px] text-slate-400">{f.detail}</p>
                  <p className="text-[11px] text-indigo-300/90">建议：{f.suggestion}</p>
                </div>
                {f.severity !== '正确' && (
                  <button
                    type="button"
                    onClick={() => onJumpStage(f.jumpToStage)}
                    className="shrink-0 flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] text-slate-200 cursor-pointer"
                  >
                    去 Stage {f.jumpToStage} 修复
                    <ArrowUpRight className="w-3 h-3" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
