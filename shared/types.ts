export type ScriptAngle = 'A' | 'B' | 'C';

export type AestheticTrack = 'track-b-ugc' | 'track-a-polished';

export type PlatformSafeZonePreset = 'tiktok-shop-35' | 'reels-32' | 'feed-22';

export type OverlayCardKind = 'none' | 'price-drop' | 'spec-bullets' | 'before-after' | 'countdown-bar' | 'cta-pill';

export type AuditSeverity = '致命' | '中等' | '轻微' | '正确' | '风险提示';

export type MediaProviderMode = 'flow-web-bridge' | 'gemini-veo-api';

export type LlmProviderMode = 'gemini' | 'openai-compatible';

export type JobKind = 'stage1-scripts' | 'stage4-assembly' | 'stage5-audit' | 'matrix-batch';

export type JobStatus = 'queued' | 'running' | 'completed' | 'failed';

export interface WorkbenchJob {
  id: string;
  projectId: string;
  projectName: string;
  scriptId?: string;
  scriptAngle?: ScriptAngle;
  kind: JobKind;
  label: string;
  status: JobStatus;
  progress: number; // 0..100
  createdAt: string;
  startedAt?: string;
  finishedAt?: string;
  detail?: string;
  error?: string;
}

export interface MarketPack {
  id: string; // e.g. 'malaysia'
  name: string;
  filePath: string;
  languageCode: string; // e.g. 'MY', 'ID', 'TH', 'ZH'
  defaultVoice: string; // e.g. 'ms-MY-YasminNeural'
  rawMarkdown: string;
  slots: {
    climatePain: string;
    microScenes: string;
    visualAnchors: string;
    slangLexicon: string;
    complianceRules: string;
    seasonalNodes: string;
  };
}

export interface SkuProfile {
  skuCode: string;
  productName: string;
  category: string;
  concentrationOrSpec: string; // e.g. "Luxe Parfum Mist 236ml"
  keyNotesOrIngredients: string; // e.g. "Pear, Mandarin Orange, Jasmine"
  sellingPoints: string;
  complianceNotes: string; // e.g. "No Halal cert yet; longevity claim: Tahan 6-8 jam"
  isUncappedContainer: boolean;
  aestheticTrack: AestheticTrack; // Track B (Anti-Polished UGC default) vs Track A (Polished)
  refImagePath: string; // 1 clean SKU ref image
  refImagePreviewUrl?: string; // data URL or file URL for instant thumbnail preview
  packshotImagePath: string; // HD packshot for CTA endcard
  packshotPreviewUrl?: string;
  targetMarketId: string; // e.g. 'malaysia'
}

export interface KeyframeCard {
  index: 1 | 2 | 3 | 4;
  label: string;
  timeRange: string;
  prompt: string;
  physicalLockBadge?: string;
  realShotAnchor?: boolean;
  assetPath?: string;
  status: 'pending' | 'armed' | 'ready';
}

export interface VideoBeat {
  index: 1 | 2 | 3 | 4;
  timeRange: string;
  startSec: number;
  durationSec: number;
  genDurationRange?: string; // e.g. "Gen: 4-8s"
  editKeepRange?: string; // e.g. "Edit Keep: 1.5-2.5s"
  realShotAnchor?: boolean;
  actionSummary: string;
  foleyAudio: string;
  assetPath?: string;
  isReplacedBeat?: boolean;
  status: 'pending' | 'armed' | 'ready';
}

export interface SubtitleLine {
  id: string;
  startSec: number;
  endSec: number;
  text: string;
  ttsText: string;
  style: 'main' | 'eyebrow';
}

export interface AuditFinding {
  id: string;
  dimension: 1 | 2 | 3 | 4 | 5 | 6;
  dimensionName: string;
  severity: AuditSeverity;
  title: string;
  detail: string;
  suggestion: string;
  jumpToStage: 1 | 2 | 3 | 4;
}

export interface VideoTechSpecs {
  width?: number;
  height?: number;
  fps?: number;
  durationSec?: number;
  audioLufs?: number;
  truePeakDbfs?: number;
  fileSizeMb?: number;
  outputFileName?: string;
}

export interface AuditReport {
  scriptId: string;
  generatedAt: string;
  techSpecs: VideoTechSpecs;
  findings: AuditFinding[];
  counts: Record<AuditSeverity, number>;
  evidenceHtmlPath?: string;
}

export interface OverlayCardConfig {
  kind: OverlayCardKind;
  title: string;
  subtitle: string;
  originalPrice?: string;
  salePrice?: string;
  bullets?: string[];
  countdownText?: string;
  buttonText: string;
}

export interface MatrixVariantItem {
  id: string;
  mode: 'hook-test' | 'anti-dup-matrix';
  hookClipPath: string;
  midReplacedCount: number; // number of mid beats swapped (out of 3)
  totalMidClips: number;
  cutJitterSec: number; // >= 0.15s required for anti-dup
  midOrder: number[]; // e.g. [1, 2, 3] or [1, 3, 2]
  captionStyle: 'pop' | 'fade' | 'slide';
  bgmMode: 'upbeat' | 'warm' | 'asmr-no-bgm';
  passedAntiDupGate: boolean;
  gateReasons: string[];
}

export interface AdScript {
  id: string;
  angle: ScriptAngle;
  angleTitle: string;
  aestheticTrack?: AestheticTrack;
  persona: string;
  lightingAndCamera: string;
  hookAction: string;
  keyframes: KeyframeCard[];
  videoPrompt: string;
  beats: VideoBeat[];
  subtitles: SubtitleLine[];
  voFullText: string;
  voiceName: string;
  rawVideoPath?: string;
  bgmPath?: string;
  endcardPath?: string;
  assembledVideoPath?: string;
  cleanMasterPath?: string;
  deliveryDir?: string;
  contactSheetPath?: string;
  auditReport?: AuditReport;
}

export interface AdProject {
  id: string;
  name: string;
  businessLine?: BusinessLineId;
  createdAt: string;
  updatedAt: string;
  sku: SkuProfile;
  scripts: AdScript[];
  longformClips?: LongformClip[];
}

export interface AppSettings {
  llmProvider: LlmProviderMode;
  llmApiKey: string;
  llmBaseUrl: string;
  llmModel: string;
  mediaProvider: MediaProviderMode;
  downloadsWatchDir: string;
  ffmpegPath: string;
  ffprobePath: string;
  proxyUrl: string;
  workDir: string;
  maxConcurrency: number;
}

export interface ArmedSlotTarget {
  projectId: string;
  scriptId: string;
  kind: 'keyframe' | 'beat' | 'rawVideo';
  index?: 1 | 2 | 3 | 4;
}

export interface AssemblyOptions {
  projectId: string;
  scriptId: string;
  safeZonePreset: PlatformSafeZonePreset;
  trimStartSec: number;
  enableTailLoopCut: boolean;
  endcardDurationSec: number;
  enableDenoise: boolean;
  enableRoomToneBed: boolean; // Voice Grounding (-28dB continuous room tone)
  enableAigcBadge: boolean; // GB 45438-2025 "内容由 AI 生成" top-left >=2s badge
  exportSixPackDelivery: boolean; // 80% auto + 20% Jianying/CapCut 6-pack delivery/
  enableTts: boolean;
  ttsRate: string;
  bgmPath?: string;
  bgmVolume: number;
  marginV: number;
  eyebrowText: string;
  ctaHeadline: string;
  ctaSubtext: string;
  ctaButtonText: string;
  overlayCard: OverlayCardConfig;
}

export type BusinessLineId = '15s-fast-ad' | 'ugc-pro-ad' | 'short-drama-dub' | 'music-mv';

export interface SidecarStatus {
  pythonAvailable: boolean;
  pythonCommand: string;
  pythonVersion: string;
  scriptsDir: string;
  availableScripts: string[];
}

export interface SidecarRunResult {
  success: boolean;
  scriptName: string;
  stdout: string;
  stderr: string;
  error?: string;
}

export interface LongformClip {
  id: string;
  label: string;
  filePath: string;
  inSec: number;
  durationSec: number;
  sectionTag?: string; // e.g. "Hook", "Verse 1", "Chorus", "Scene 3"
}

export interface ChunkBatchGroup {
  batchIndex: number;
  batchName: string;
  clipIds: string[];
  clipCount: number;
  startOffsetSec: number;
  durationSec: number;
}

export interface ChunkedRenderPlan {
  businessLine: BusinessLineId;
  totalClips: number;
  totalDurationSec: number;
  autoChunkTriggered: boolean;
  reason: string;
  targetResolution: '1080x1920' | '720x1280';
  fps: number;
  gopSize: number;
  joinMethod: 'stream-copy' | 'direct';
  batches: ChunkBatchGroup[];
}

export interface ChunkedRenderResult {
  success: boolean;
  plan: ChunkedRenderPlan;
  cleanMasterPath?: string;
  batchPaths?: string[];
  logs: string[];
  error?: string;
}

export interface AssemblyResult {
  success: boolean;
  outputVideoPath?: string;
  cleanMasterPath?: string;
  deliveryDir?: string;
  endcardPath?: string;
  contactSheetPath?: string;
  assSubtitlePath?: string;
  ttsFallbackUsed?: boolean;
  logs: string[];
  error?: string;
}
