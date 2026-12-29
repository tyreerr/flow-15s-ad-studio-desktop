import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import type { AdProject, AppSettings } from '../../shared/types';

export interface StoreData {
  settings: AppSettings;
  projects: AdProject[];
}

export function getDefaultSettings(baseWorkDir?: string): AppSettings {
  const home = os.homedir();
  const workDir = baseWorkDir || path.join(home, 'FlowAdStudioWorkspace');
  return {
    llmProvider: 'gemini',
    llmApiKey: '',
    llmBaseUrl: 'https://generativelanguage.googleapis.com/v1beta',
    llmModel: 'gemini-2.5-flash',
    mediaProvider: 'flow-web-bridge',
    downloadsWatchDir: path.join(home, 'Downloads'),
    ffmpegPath: 'ffmpeg',
    ffprobePath: 'ffprobe',
    proxyUrl: '',
    workDir,
    maxConcurrency: 3,
  };
}

export class StoreService {
  private readonly filePath: string;
  private data: StoreData;

  constructor(userDataDir: string) {
    fs.mkdirSync(userDataDir, { recursive: true });
    this.filePath = path.join(userDataDir, 'adstudio-db.json');
    this.data = this.load();
  }

  private load(): StoreData {
    if (fs.existsSync(this.filePath)) {
      try {
        const parsed = JSON.parse(fs.readFileSync(this.filePath, 'utf-8')) as Partial<StoreData>;
        return {
          settings: { ...getDefaultSettings(), ...(parsed.settings || {}) },
          projects: Array.isArray(parsed.projects) ? parsed.projects : [],
        };
      } catch {
        // Fallback to clean state if corrupted
      }
    }
    return {
      settings: getDefaultSettings(),
      projects: [],
    };
  }

  private persist(): void {
    const tmpPath = `${this.filePath}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(this.data, null, 2), 'utf-8');
    fs.renameSync(tmpPath, this.filePath);
  }

  getSettings(): AppSettings {
    return { ...this.data.settings };
  }

  saveSettings(patch: Partial<AppSettings>): AppSettings {
    this.data.settings = { ...this.data.settings, ...patch };
    if (this.data.settings.workDir) {
      fs.mkdirSync(this.data.settings.workDir, { recursive: true });
    }
    this.persist();
    return this.getSettings();
  }

  listProjects(): AdProject[] {
    return this.data.projects.slice().sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }

  getProject(id: string): AdProject | undefined {
    return this.data.projects.find((p) => p.id === id);
  }

  saveProject(project: AdProject): AdProject {
    const now = new Date().toISOString();
    const updated: AdProject = { ...project, updatedAt: now };
    const idx = this.data.projects.findIndex((p) => p.id === project.id);
    if (idx >= 0) {
      this.data.projects[idx] = updated;
    } else {
      this.data.projects.unshift(updated);
    }
    this.persist();
    return updated;
  }

  deleteProject(id: string): void {
    this.data.projects = this.data.projects.filter((p) => p.id !== id);
    this.persist();
  }
}
