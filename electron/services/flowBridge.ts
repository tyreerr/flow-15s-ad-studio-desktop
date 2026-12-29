import fs from 'node:fs';
import path from 'node:path';
import chokidar, { type FSWatcher } from 'chokidar';
import type { ArmedSlotTarget, MediaProviderMode } from '../../shared/types';

const IMAGE_EXTS = new Set(['.png', '.jpg', '.jpeg', '.webp']);
const VIDEO_EXTS = new Set(['.mp4', '.mov', '.webm', '.mkv']);

export interface CapturedAssetEvent {
  target: ArmedSlotTarget;
  savedPath: string;
  originalFileName: string;
  mediaType: 'image' | 'video';
}

export interface MediaProviderAdapter {
  readonly mode: MediaProviderMode;
  readonly label: string;
  describeStatus(): string;
}

export class FlowWebBridgeService implements MediaProviderAdapter {
  readonly mode: MediaProviderMode = 'flow-web-bridge';
  readonly label = 'Google Flow 网页协同引擎 (flow.google.com)';

  private watcher: FSWatcher | null = null;
  private watchDir = '';
  private workDir = '';
  private armedTarget: ArmedSlotTarget | null = null;
  private onCaptured: ((evt: CapturedAssetEvent) => void) | null = null;
  private recentlyHandled = new Set<string>();

  configure(options: {
    watchDir: string;
    workDir: string;
    onCaptured: (evt: CapturedAssetEvent) => void;
  }): void {
    this.workDir = options.workDir;
    this.onCaptured = options.onCaptured;
    if (options.watchDir && options.watchDir !== this.watchDir) {
      this.startWatching(options.watchDir);
    }
  }

  describeStatus(): string {
    if (!this.watcher) return '下载监听未启动';
    return this.armedTarget
      ? `正在监听 ${this.watchDir}（已锁定槽位：${this.armedTarget.kind}${this.armedTarget.index ? ` #${this.armedTarget.index}` : ''}）`
      : `正在监听 ${this.watchDir}（等待锁定目标槽位）`;
  }

  armSlot(target: ArmedSlotTarget | null): ArmedSlotTarget | null {
    this.armedTarget = target;
    return this.armedTarget;
  }

  getArmedSlot(): ArmedSlotTarget | null {
    return this.armedTarget;
  }

  startWatching(dirPath: string): void {
    this.stopWatching();
    if (!dirPath || !fs.existsSync(dirPath)) {
      this.watchDir = dirPath;
      return;
    }
    this.watchDir = dirPath;
    this.watcher = chokidar.watch(dirPath, {
      ignoreInitial: true,
      depth: 0,
      awaitWriteFinish: {
        stabilityThreshold: 800,
        pollInterval: 150,
      },
    });

    this.watcher.on('add', (filePath: string) => {
      this.handleIncomingFile(filePath);
    });
  }

  stopWatching(): void {
    if (this.watcher) {
      void this.watcher.close();
      this.watcher = null;
    }
  }

  /**
   * Archives a downloaded or manually selected asset into the project's canonical folder.
   */
  archiveAssetToProject(sourceFilePath: string, target: ArmedSlotTarget): CapturedAssetEvent | null {
    if (!fs.existsSync(sourceFilePath)) return null;
    const ext = path.extname(sourceFilePath).toLowerCase();
    const isImage = IMAGE_EXTS.has(ext);
    const isVideo = VIDEO_EXTS.has(ext);

    if (target.kind === 'keyframe' && !isImage) return null;
    if ((target.kind === 'beat' || target.kind === 'rawVideo') && !isVideo) return null;

    const projectDir = path.join(this.workDir, target.projectId, target.scriptId, 'assets');
    fs.mkdirSync(projectDir, { recursive: true });

    const prefix =
      target.kind === 'keyframe'
        ? `kf${target.index || 1}`
        : target.kind === 'beat'
          ? `beat${target.index || 1}`
          : 'raw_15s';
    const destPath = path.join(projectDir, `${prefix}_${Date.now()}${ext}`);
    fs.copyFileSync(sourceFilePath, destPath);

    return {
      target,
      savedPath: destPath,
      originalFileName: path.basename(sourceFilePath),
      mediaType: isImage ? 'image' : 'video',
    };
  }

  private handleIncomingFile(filePath: string): void {
    if (!this.armedTarget) return;
    const ext = path.extname(filePath).toLowerCase();
    // Ignore Chrome / Edge partial downloads
    if (ext === '.crdownload' || ext === '.tmp' || ext === '.part') return;
    if (this.recentlyHandled.has(filePath)) return;

    const evt = this.archiveAssetToProject(filePath, this.armedTarget);
    if (!evt) return;

    this.recentlyHandled.add(filePath);
    setTimeout(() => this.recentlyHandled.delete(filePath), 15_000);
    // Clear armed target after capture to prevent accidental overwrites
    this.armedTarget = null;
    this.onCaptured?.(evt);
  }
}
