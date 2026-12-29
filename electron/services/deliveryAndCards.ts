import fs from 'node:fs';
import path from 'node:path';
import type {
  AdScript,
  AuditReport,
  MarketPack,
  OverlayCardConfig,
  SkuProfile,
  SubtitleLine,
} from '../../shared/types';
import { sanitizeGlyphs } from './ffmpegPipeline';

function escXml(s: string): string {
  return sanitizeGlyphs(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatSrtTime(sec: number): string {
  const c = Math.max(0, sec);
  const h = Math.floor(c / 3600);
  const m = Math.floor((c % 3600) / 60);
  const s = Math.floor(c % 60);
  const ms = Math.round((c - Math.floor(c)) * 1000);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')},${String(ms).padStart(3, '0')}`;
}

export function generateSrtSubtitles(subtitles: SubtitleLine[]): string {
  return (
    subtitles
      .map(
        (sub, idx) =>
          `${idx + 1}\n${formatSrtTime(sub.startSec)} --> ${formatSrtTime(sub.endSec)}\n${sanitizeGlyphs(sub.text)}\n`
      )
      .join('\n') + '\n'
  );
}

/**
 * Deterministic code-rendered SVG for all 5 e-commerce overlay cards (zero AI garbled text, safe-zone aware):
 * 1. price-drop (划线价降价卡)
 * 2. spec-bullets (卖点参数条)
 * 3. before-after (对比标签)
 * 4. countdown-bar (限时进度条)
 * 5. cta-pill (行动号召胶囊按钮)
 */
export function buildOverlayCardSvg(
  card: OverlayCardConfig,
  sku: SkuProfile,
  packshotDataUri?: string
): string {
  const title = escXml(card.title || sku.productName);
  const subtitle = escXml(card.subtitle || sku.concentrationOrSpec);
  const btn = escXml(card.buttonText || 'Klik Beg Kuning >');

  let innerBlock = '';
  if (card.kind === 'price-drop') {
    innerBlock = `
      <rect x="110" y="790" width="860" height="210" rx="28" fill="#fff1f2" stroke="#fda4af" stroke-width="3"/>
      <text x="540" y="858" font-family="Noto Sans, sans-serif" font-size="36" fill="#9f1239" text-anchor="middle" text-decoration="line-through">${escXml(card.originalPrice || 'RM 89.00')}</text>
      <text x="540" y="955" font-family="Noto Sans, sans-serif" font-size="78" font-weight="800" fill="#e11d48" text-anchor="middle">${escXml(card.salePrice || 'RM 39.90')}</text>`;
  } else if (card.kind === 'spec-bullets') {
    const bullets = (card.bullets && card.bullets.length > 0 ? card.bullets : sku.sellingPoints.split(/[，,]/).slice(0, 3))
      .map((b) => b.trim())
      .filter(Boolean);
    innerBlock = bullets
      .map(
        (b, i) => `
      <rect x="120" y="${785 + i * 74}" width="840" height="58" rx="16" fill="#eef2ff"/>
      <text x="160" y="${825 + i * 74}" font-family="Noto Sans, sans-serif" font-size="32" font-weight="600" fill="#1e1b4b">✓ ${escXml(b)}</text>`
      )
      .join('');
  } else if (card.kind === 'before-after') {
    innerBlock = `
      <rect x="110" y="800" width="410" height="170" rx="24" fill="#fef2f2" stroke="#fca5a5" stroke-width="2"/>
      <text x="315" y="860" font-family="Noto Sans, sans-serif" font-size="32" font-weight="700" fill="#b91c1c" text-anchor="middle">BEFORE</text>
      <text x="315" y="920" font-family="Noto Sans, sans-serif" font-size="28" fill="#7f1d1d" text-anchor="middle">闷热异味 / 刺鼻发晕</text>
      <rect x="560" y="800" width="410" height="170" rx="24" fill="#ecfdf5" stroke="#6ee7b7" stroke-width="2"/>
      <text x="765" y="860" font-family="Noto Sans, sans-serif" font-size="32" font-weight="700" fill="#047857" text-anchor="middle">AFTER</text>
      <text x="765" y="920" font-family="Noto Sans, sans-serif" font-size="28" fill="#065f46" text-anchor="middle">清透柔香 6-8 小时</text>`;
  } else if (card.kind === 'countdown-bar') {
    innerBlock = `
      <rect x="110" y="805" width="860" height="165" rx="26" fill="#fffbeb" stroke="#fcd34d" stroke-width="3"/>
      <text x="540" y="868" font-family="Noto Sans, sans-serif" font-size="36" font-weight="700" fill="#b45309" text-anchor="middle">${escXml(card.countdownText || 'Payday Flash Sale · 限时特惠')}</text>
      <rect x="160" y="902" width="760" height="28" rx="14" fill="#fde68a"/>
      <rect x="160" y="902" width="590" height="28" rx="14" fill="#d97706"/>`;
  } else {
    // cta-pill / default
    innerBlock = `
      <text x="540" y="860" font-family="Noto Sans, sans-serif" font-size="52" font-weight="700" fill="#0f172a" text-anchor="middle">${title}</text>
      <text x="540" y="930" font-family="Noto Sans, sans-serif" font-size="34" fill="#475569" text-anchor="middle">${subtitle}</text>`;
  }

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1920" viewBox="0 0 1080 1920">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#f8fafc"/>
      <stop offset="65%" stop-color="#eef2ff"/>
      <stop offset="100%" stop-color="#e2e8f0"/>
    </linearGradient>
  </defs>
  <rect width="1080" height="1920" fill="url(#bg)"/>
  <rect x="76" y="130" width="928" height="1010" rx="44" fill="#ffffff" stroke="#e2e8f0" stroke-width="3"/>
  ${
    packshotDataUri
      ? `<image href="${packshotDataUri}" x="190" y="175" width="700" height="560" preserveAspectRatio="xMidYMid meet"/>`
      : `<rect x="290" y="210" width="500" height="480" rx="32" fill="#f1f5f9"/><text x="540" y="470" font-family="Noto Sans, sans-serif" font-size="40" fill="#64748b" text-anchor="middle">${title}</text>`
  }
  ${innerBlock}
  <rect x="210" y="1015" width="660" height="96" rx="48" fill="#4f46e5"/>
  <text x="540" y="1077" font-family="Noto Sans, sans-serif" font-size="40" font-weight="700" fill="#ffffff" text-anchor="middle">${btn}</text>
</svg>`;
}

/**
 * Exports the standard Jianying / CapCut 6-Pack Delivery folder (delivery/):
 * 01_preview_burned.mp4
 * 02_clean_master_no_sub.mp4
 * 03_stems/
 * 04_subtitles/{aligned_captions.srt, styled_safezone.ass}
 * 05_timeline/{project.json, selection-log.csv, vo-cues.csv}
 * 06_qa/{look_contact_sheet.jpg, check_report.json, reshoot_list.md}
 */
export function writeSixPackDelivery(params: {
  baseOutDir: string;
  script: AdScript;
  sku: SkuProfile;
  market: MarketPack;
  burnedVideoPath?: string;
  cleanMasterPath?: string;
  assContent: string;
  contactSheetPath?: string;
  auditReport?: AuditReport;
  bgmPath?: string;
}): string {
  const deliveryDir = path.join(params.baseOutDir, 'delivery');
  const stemsDir = path.join(deliveryDir, '03_stems');
  const subDir = path.join(deliveryDir, '04_subtitles');
  const timelineDir = path.join(deliveryDir, '05_timeline');
  const qaDir = path.join(deliveryDir, '06_qa');

  [deliveryDir, stemsDir, subDir, timelineDir, qaDir].forEach((d) => fs.mkdirSync(d, { recursive: true }));

  if (params.burnedVideoPath && fs.existsSync(params.burnedVideoPath)) {
    fs.copyFileSync(params.burnedVideoPath, path.join(deliveryDir, '01_preview_burned.mp4'));
  }
  if (params.cleanMasterPath && fs.existsSync(params.cleanMasterPath)) {
    fs.copyFileSync(params.cleanMasterPath, path.join(deliveryDir, '02_clean_master_no_sub.mp4'));
  }

  // 03_stems
  if (params.bgmPath && fs.existsSync(params.bgmPath)) {
    fs.copyFileSync(params.bgmPath, path.join(stemsDir, `bgm_stem${path.extname(params.bgmPath)}`));
  }
  fs.writeFileSync(
    path.join(stemsDir, 'stems_manifest.txt'),
    [
      'Three-Layer Audio Stems Manifest (48kHz Stereo)',
      `- VO Voice Target: ${params.script.voiceName}`,
      `- BGM Track: ${params.bgmPath ? path.basename(params.bgmPath) : 'None (native/clean voice)'}`,
      '- Foley/Ambience: Denoised + Room-Tone grounded in clean master',
    ].join('\n'),
    'utf-8'
  );

  // 04_subtitles
  fs.writeFileSync(path.join(subDir, 'aligned_captions.srt'), generateSrtSubtitles(params.script.subtitles), 'utf-8');
  fs.writeFileSync(path.join(subDir, 'styled_safezone.ass'), params.assContent, 'utf-8');

  // 05_timeline (compatible with pc_dev_pack templates)
  const projectJson = {
    project_name: `${params.sku.skuCode}_${params.sku.productName}_${params.market.languageCode}`,
    aspect_ratio: '9:16',
    resolution: '1080x1920',
    fps: 30,
    aesthetic_track: params.script.aestheticTrack || 'track-b-ugc',
    clips: params.script.beats.map((b) => ({
      shot_id: b.index,
      src: b.assetPath || params.script.rawVideoPath || '',
      start_s: b.startSec,
      duration_s: b.durationSec,
      gen_range: b.genDurationRange || 'Gen: 4-8s',
      edit_keep: b.editKeepRange || `Keep: ${b.durationSec}s`,
      real_shot_anchor: Boolean(b.realShotAnchor),
    })),
  };
  fs.writeFileSync(path.join(timelineDir, 'project.json'), JSON.stringify(projectJson, null, 2), 'utf-8');

  const selectionCsv = [
    'shot_id,source_file,source_in,source_out,speed,target_start,target_end,status,note',
    ...params.script.beats.map(
      (b) =>
        `${b.index},"${b.assetPath || params.script.rawVideoPath || ''}",${b.startSec.toFixed(2)},${(b.startSec + b.durationSec).toFixed(2)},1.0,${b.startSec.toFixed(2)},${(b.startSec + b.durationSec).toFixed(2)},${b.isReplacedBeat ? 'replaced' : 'keep'},"${b.actionSummary.replace(/"/g, '""')}"`
    ),
  ].join('\n');
  fs.writeFileSync(path.join(timelineDir, 'selection-log.csv'), selectionCsv + '\n', 'utf-8');

  const voCuesCsv = [
    'shot_id,voice_name,text_display,text_tts,max_duration_s',
    ...params.script.subtitles.map(
      (s, i) =>
        `${i + 1},${params.script.voiceName},"${s.text.replace(/"/g, '""')}","${s.ttsText.replace(/"/g, '""')}",${(s.endSec - s.startSec).toFixed(2)}`
    ),
  ].join('\n');
  fs.writeFileSync(path.join(timelineDir, 'vo-cues.csv'), voCuesCsv + '\n', 'utf-8');

  // 06_qa
  if (params.contactSheetPath && fs.existsSync(params.contactSheetPath)) {
    fs.copyFileSync(params.contactSheetPath, path.join(qaDir, 'look_contact_sheet.jpg'));
  }
  if (params.auditReport) {
    fs.writeFileSync(path.join(qaDir, 'check_report.json'), JSON.stringify(params.auditReport, null, 2), 'utf-8');
  }
  const reshootItems = params.script.beats.filter((b) => b.status !== 'ready' && !params.script.rawVideoPath);
  const reshootMd =
    reshootItems.length === 0
      ? '# 补镜清单 (Reshoot List)\n\n无硬伤补镜项（所有 Beat 已就绪）。\n'
      : `# 补镜清单 (Reshoot List)\n\n${reshootItems.map((b) => `- **Beat ${b.index} (${b.timeRange})**：${b.actionSummary}（建议采用双图条件局部替换）`).join('\n')}\n`;
  fs.writeFileSync(path.join(qaDir, 'reshoot_list.md'), reshootMd, 'utf-8');

  return deliveryDir;
}
