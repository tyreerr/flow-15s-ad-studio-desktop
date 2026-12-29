import crypto from 'node:crypto';
import type { JobKind, ScriptAngle, WorkbenchJob } from '../../shared/types';

interface QueuedTask {
  job: WorkbenchJob;
  runner: (updateProgress: (progress: number, detail?: string) => void) => Promise<string | void>;
}

/**
 * Bounded-concurrency multi-product job queue.
 * Allows multiple SKUs/products to run Stage 1 / Stage 4 / Stage 5 concurrently
 * without blocking UI navigation or other projects.
 */
export class ParallelJobQueue {
  private maxConcurrency: number;
  private runningCount = 0;
  private pending: QueuedTask[] = [];
  private jobs: WorkbenchJob[] = [];
  private onChange?: (jobs: WorkbenchJob[]) => void;

  constructor(maxConcurrency = 3, onChange?: (jobs: WorkbenchJob[]) => void) {
    this.maxConcurrency = Math.max(1, Math.min(8, maxConcurrency));
    this.onChange = onChange;
  }

  setMaxConcurrency(limit: number): void {
    this.maxConcurrency = Math.max(1, Math.min(8, limit));
    this.drain();
  }

  listJobs(): WorkbenchJob[] {
    return this.jobs.slice(0, 60);
  }

  clearFinished(): WorkbenchJob[] {
    this.jobs = this.jobs.filter((j) => j.status === 'queued' || j.status === 'running');
    this.emit();
    return this.listJobs();
  }

  enqueue(params: {
    projectId: string;
    projectName: string;
    scriptId?: string;
    scriptAngle?: ScriptAngle;
    kind: JobKind;
    label: string;
    runner: (updateProgress: (progress: number, detail?: string) => void) => Promise<string | void>;
  }): WorkbenchJob {
    const job: WorkbenchJob = {
      id: `job-${crypto.randomUUID().slice(0, 8)}`,
      projectId: params.projectId,
      projectName: params.projectName,
      scriptId: params.scriptId,
      scriptAngle: params.scriptAngle,
      kind: params.kind,
      label: params.label,
      status: 'queued',
      progress: 0,
      createdAt: new Date().toISOString(),
      detail: '排队等待空闲并发槽位...',
    };
    this.jobs.unshift(job);
    this.pending.push({ job, runner: params.runner });
    this.emit();
    this.drain();
    return job;
  }

  private emit(): void {
    this.onChange?.(this.listJobs());
  }

  private drain(): void {
    while (this.runningCount < this.maxConcurrency && this.pending.length > 0) {
      const next = this.pending.shift()!;
      this.runningCount += 1;
      next.job.status = 'running';
      next.job.progress = 12;
      next.job.startedAt = new Date().toISOString();
      next.job.detail = '正在并行执行...';
      this.emit();

      const updateProgress = (progress: number, detail?: string) => {
        next.job.progress = Math.max(0, Math.min(99, Math.round(progress)));
        if (detail) next.job.detail = detail;
        this.emit();
      };

      void next
        .runner(updateProgress)
        .then((summary) => {
          next.job.status = 'completed';
          next.job.progress = 100;
          next.job.finishedAt = new Date().toISOString();
          if (summary) next.job.detail = summary;
        })
        .catch((err) => {
          next.job.status = 'failed';
          next.job.finishedAt = new Date().toISOString();
          next.job.error = err instanceof Error ? err.message : String(err);
          next.job.detail = `执行失败：${next.job.error}`;
        })
        .finally(() => {
          this.runningCount -= 1;
          this.emit();
          this.drain();
        });
    }
  }
}
