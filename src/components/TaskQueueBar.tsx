import React, { useState } from 'react';
import {
  Activity,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Loader2,
  Trash2,
  XCircle,
} from 'lucide-react';
import type { WorkbenchJob } from '../../shared/types';

interface Props {
  jobs: WorkbenchJob[];
  maxConcurrency: number;
  onJumpProject: (projectId: string, scriptId?: string) => void;
  onClearFinished: () => Promise<void>;
}

export const TaskQueueBar: React.FC<Props> = ({
  jobs,
  maxConcurrency,
  onJumpProject,
  onClearFinished,
}) => {
  const [expanded, setExpanded] = useState(false);

  const running = jobs.filter((j) => j.status === 'running').length;
  const queued = jobs.filter((j) => j.status === 'queued').length;
  const completed = jobs.filter((j) => j.status === 'completed').length;
  const failed = jobs.filter((j) => j.status === 'failed').length;

  return (
    <div className="border-t border-slate-800 bg-slate-900/95 shrink-0">
      {/* Compact Status Bar */}
      <div className="px-4 py-1.5 flex items-center justify-between text-xs">
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="flex items-center gap-3 text-slate-300 hover:text-white cursor-pointer"
        >
          <span className="flex items-center gap-1.5 font-semibold text-indigo-300">
            <Activity className={`w-3.5 h-3.5 ${running > 0 ? 'animate-pulse text-emerald-400' : ''}`} />
            多产品并行任务中心
          </span>
          <span className="text-[11px] px-2 py-0.5 rounded bg-slate-800 text-slate-300">
            并发槽位：{running} / {maxConcurrency}
          </span>
          {queued > 0 && (
            <span className="text-[11px] px-2 py-0.5 rounded bg-amber-500/15 text-amber-300">
              排队中 {queued}
            </span>
          )}
          {completed > 0 && (
            <span className="text-[11px] px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300">
              已完成 {completed}
            </span>
          )}
          {failed > 0 && (
            <span className="text-[11px] px-2 py-0.5 rounded bg-rose-500/15 text-rose-300">
              失败 {failed}
            </span>
          )}
          {expanded ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
        </button>

        <div className="flex items-center gap-2 text-[11px] text-slate-500">
          <span>切换产品或标签页不会中断后台并行任务</span>
          {(completed > 0 || failed > 0) && (
            <button
              type="button"
              onClick={onClearFinished}
              className="flex items-center gap-1 px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
            >
              <Trash2 className="w-3 h-3" />
              清理已结束
            </button>
          )}
        </div>
      </div>

      {/* Expandable Drawer */}
      {expanded && (
        <div className="border-t border-slate-800 max-h-52 overflow-y-auto p-3 space-y-2 bg-slate-950/90">
          {jobs.length === 0 ? (
            <div className="text-center text-xs text-slate-500 py-4">
              暂无并行任务。可在左侧勾选多个产品批量启动脚本生成，或在 Stage 4/5 将多个产品的剪辑与审核投入后台并行队列。
            </div>
          ) : (
            jobs.map((job) => (
              <div
                key={job.id}
                onClick={() => onJumpProject(job.projectId, job.scriptId)}
                className="p-2.5 rounded-lg bg-slate-900 border border-slate-800 hover:border-indigo-500/40 flex items-center justify-between gap-3 cursor-pointer"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  {job.status === 'running' ? (
                    <Loader2 className="w-4 h-4 text-indigo-400 animate-spin shrink-0" />
                  ) : job.status === 'queued' ? (
                    <Clock className="w-4 h-4 text-amber-400 shrink-0" />
                  ) : job.status === 'completed' ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  ) : (
                    <XCircle className="w-4 h-4 text-rose-400 shrink-0" />
                  )}
                  <div className="min-w-0">
                    <div className="text-xs font-medium text-slate-200 truncate">
                      [{job.projectName}] {job.label}
                    </div>
                    <div className="text-[11px] text-slate-400 truncate">{job.detail || job.error || '就绪'}</div>
                  </div>
                </div>
                <div className="w-32 shrink-0 flex items-center gap-2">
                  <div className="flex-1 h-1.5 rounded-full bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full transition-all ${
                        job.status === 'failed'
                          ? 'bg-rose-500'
                          : job.status === 'completed'
                            ? 'bg-emerald-500'
                            : 'bg-indigo-500'
                      }`}
                      style={{ width: `${job.progress}%` }}
                    />
                  </div>
                  <span className="text-[10px] font-mono text-slate-400 w-8 text-right">{job.progress}%</span>
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
};
