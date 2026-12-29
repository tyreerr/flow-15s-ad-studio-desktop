import { contextBridge, ipcRenderer } from 'electron';
import type {
  AdProject,
  AppSettings,
  ArmedSlotTarget,
  AssemblyOptions,
  AssemblyResult,
  AuditReport,
  MarketPack,
  SkuProfile,
  WorkbenchJob,
} from '../shared/types';
import type { CapturedAssetEvent } from './services/flowBridge';

export interface AdStudioBridgeApi {
  getSettings: () => Promise<AppSettings>;
  saveSettings: (patch: Partial<AppSettings>) => Promise<AppSettings>;
  checkFfmpeg: () => Promise<{ available: boolean; version: string }>;

  listMarkets: () => Promise<MarketPack[]>;
  saveMarket: (id: string, rawMarkdown: string) => Promise<MarketPack>;

  listProjects: () => Promise<AdProject[]>;
  saveProject: (project: AdProject) => Promise<AdProject>;
  deleteProject: (projectId: string) => Promise<void>;

  generateScripts: (
    sku: SkuProfile,
    marketId: string
  ) => Promise<{ scripts: AdProject['scripts']; usedFallback: boolean; providerNote: string }>;
  buildSingleBeatPrompt: (sku: SkuProfile, beatIndex: 1 | 2 | 3 | 4, defectReason: string) => Promise<string>;
  exportHtmlWorkbench: (projectId: string) => Promise<{ filePath: string }>;

  saveUploadedImage: (
    projectId: string,
    slot: 'ref' | 'packshot',
    fileName: string,
    base64Data: string
  ) => Promise<{ savedPath: string; previewUrl: string }>;

  listJobs: () => Promise<WorkbenchJob[]>;
  clearFinishedJobs: () => Promise<WorkbenchJob[]>;
  enqueueBatchScripts: (projectIds: string[]) => Promise<WorkbenchJob[]>;
  enqueueAssemblyJob: (options: AssemblyOptions) => Promise<WorkbenchJob>;
  enqueueAuditJob: (projectId: string, scriptId: string) => Promise<WorkbenchJob>;
  onJobsUpdated: (cb: (jobs: WorkbenchJob[]) => void) => () => void;
  onProjectsUpdated: (cb: (projects: AdProject[]) => void) => () => void;

  armFlowSlot: (target: ArmedSlotTarget | null) => Promise<{ armed: ArmedSlotTarget | null; statusText: string }>;
  getFlowStatus: () => Promise<{ armed: ArmedSlotTarget | null; statusText: string }>;
  pickFile: (filters: Array<{ name: string; extensions: string[] }>) => Promise<string | null>;
  importAssetToSlot: (sourceFilePath: string, target: ArmedSlotTarget) => Promise<CapturedAssetEvent | null>;
  revealInExplorer: (filePath: string) => Promise<void>;
  openExternalUrl: (url: string) => Promise<void>;
  copyToClipboard: (text: string) => Promise<void>;

  runAssembly: (options: AssemblyOptions) => Promise<AssemblyResult>;
  runAudit: (projectId: string, scriptId: string) => Promise<AuditReport>;
  exportEvidenceHtml: (projectId: string, scriptId: string) => Promise<{ filePath: string }>;
  exportMatrixSpec: (
    projectId: string,
    matrixName: string,
    variants: import('../shared/types').MatrixVariantItem[]
  ) => Promise<{ filePath: string }>;

  getSidecarStatus: () => Promise<import('../shared/types').SidecarStatus>;
  runMatchVoText: (projectId: string, voCuesCsvPath: string) => Promise<import('../shared/types').SidecarRunResult>;
  runMatrixExpandPy: (projectId: string, specPath: string) => Promise<import('../shared/types').SidecarRunResult>;
  runChunkedLongformRender: (
    projectId: string,
    businessLine: import('../shared/types').BusinessLineId,
    clips: import('../shared/types').LongformClip[]
  ) => Promise<import('../shared/types').ChunkedRenderResult>;

  onAssetCaptured: (cb: (evt: CapturedAssetEvent) => void) => () => void;
}

const api: AdStudioBridgeApi = {
  getSettings: () => ipcRenderer.invoke('settings:get'),
  saveSettings: (patch) => ipcRenderer.invoke('settings:save', patch),
  checkFfmpeg: () => ipcRenderer.invoke('ffmpeg:check'),

  listMarkets: () => ipcRenderer.invoke('markets:list'),
  saveMarket: (id, rawMarkdown) => ipcRenderer.invoke('markets:save', id, rawMarkdown),

  listProjects: () => ipcRenderer.invoke('projects:list'),
  saveProject: (project) => ipcRenderer.invoke('projects:save', project),
  deleteProject: (projectId) => ipcRenderer.invoke('projects:delete', projectId),

  generateScripts: (sku, marketId) => ipcRenderer.invoke('stage1:generateScripts', sku, marketId),
  buildSingleBeatPrompt: (sku, beatIndex, defectReason) =>
    ipcRenderer.invoke('stage3:singleBeatPrompt', sku, beatIndex, defectReason),
  exportHtmlWorkbench: (projectId) => ipcRenderer.invoke('stage1:exportHtmlWorkbench', projectId),

  saveUploadedImage: (projectId, slot, fileName, base64Data) =>
    ipcRenderer.invoke('files:saveUploadedImage', projectId, slot, fileName, base64Data),

  listJobs: () => ipcRenderer.invoke('jobs:list'),
  clearFinishedJobs: () => ipcRenderer.invoke('jobs:clearFinished'),
  enqueueBatchScripts: (projectIds) => ipcRenderer.invoke('jobs:enqueueBatchScripts', projectIds),
  enqueueAssemblyJob: (options) => ipcRenderer.invoke('jobs:enqueueAssembly', options),
  enqueueAuditJob: (projectId, scriptId) => ipcRenderer.invoke('jobs:enqueueAudit', projectId, scriptId),
  onJobsUpdated: (cb) => {
    const listener = (_event: Electron.IpcRendererEvent, payload: WorkbenchJob[]) => cb(payload);
    ipcRenderer.on('jobs:updated', listener);
    return () => ipcRenderer.removeListener('jobs:updated', listener);
  },
  onProjectsUpdated: (cb) => {
    const listener = (_event: Electron.IpcRendererEvent, payload: AdProject[]) => cb(payload);
    ipcRenderer.on('projects:updated', listener);
    return () => ipcRenderer.removeListener('projects:updated', listener);
  },

  armFlowSlot: (target) => ipcRenderer.invoke('flow:armSlot', target),
  getFlowStatus: () => ipcRenderer.invoke('flow:status'),
  pickFile: (filters) => ipcRenderer.invoke('dialog:pickFile', filters),
  importAssetToSlot: (sourceFilePath, target) => ipcRenderer.invoke('flow:importAsset', sourceFilePath, target),
  revealInExplorer: (filePath) => ipcRenderer.invoke('shell:reveal', filePath),
  openExternalUrl: (url) => ipcRenderer.invoke('shell:openExternal', url),
  copyToClipboard: (text) => ipcRenderer.invoke('clipboard:writeText', text),

  runAssembly: (options) => ipcRenderer.invoke('stage4:assemble', options),
  runAudit: (projectId, scriptId) => ipcRenderer.invoke('stage5:audit', projectId, scriptId),
  exportEvidenceHtml: (projectId, scriptId) => ipcRenderer.invoke('stage5:exportEvidenceHtml', projectId, scriptId),
  exportMatrixSpec: (projectId, matrixName, variants) =>
    ipcRenderer.invoke('matrix:exportSpec', projectId, matrixName, variants),

  getSidecarStatus: () => ipcRenderer.invoke('sidecar:status'),
  runMatchVoText: (projectId, voCuesCsvPath) => ipcRenderer.invoke('sidecar:matchVoText', projectId, voCuesCsvPath),
  runMatrixExpandPy: (projectId, specPath) => ipcRenderer.invoke('sidecar:expandMatrix', projectId, specPath),
  runChunkedLongformRender: (projectId, businessLine, clips) =>
    ipcRenderer.invoke('longform:chunkedRender', projectId, businessLine, clips),

  onAssetCaptured: (cb) => {
    const listener = (_event: Electron.IpcRendererEvent, payload: CapturedAssetEvent) => cb(payload);
    ipcRenderer.on('flow:assetCaptured', listener);
    return () => ipcRenderer.removeListener('flow:assetCaptured', listener);
  },
};

contextBridge.exposeInMainWorld('adStudio', api);
