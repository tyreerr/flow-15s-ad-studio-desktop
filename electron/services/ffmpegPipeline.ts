import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import type {
  AdScript,
  AppSettings,
  AssemblyOptions,
  AssemblyResult,
  MarketPack,
  SkuProfile,
  SubtitleLine,
  VideoTechSpecs,
} from '../../shared/types';
import { buildOverlayCardSvg, writeSixPackDelivery } from './deliveryAndCards';

const execFileAsync = promisify(execFile);

export function formatAssTimestamp(totalSeconds: number): string {
  const clamped = Math.max(0, totalSeconds);
  const hours = Math.floor(clamped / 3600);
  const mins = Math.floor((clamped % 3600) / 60);
  const secs = Math.floor(clamped % 60);
  const cs = Math.min(99, Math.round((clamped - Math.floor(clamped)) * 100));
  return `${hours}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(cs).padStart(2, '0')}`;
}

export function sanitizeGlyphs(text: string): string {
  return text.replace(/[▸▶►]/g, '>').replace(/\r?\n/g, '\\N');
}

/**
 * Generates exact 1080x1920 safe-zone ASS subtitles:
 * - PlayResX: 1080, PlayResY: 1920
 * - Supports 3-tier platform safe zones (Feed 22%, Reels 32%, TikTok Shop 35% -> MarginV 680-700)
 * - Auto-selects NotoSansThai for Thai market to prevent □ tofu boxes
 * - Optional GB 45438-2025 top-left AIGC badge (>=2.5s)
 */
export function generateSafeZoneAss(
  subtitles: SubtitleLine[],
  options: { marginV?: number; eyebrowText?: string; fontName?: string; enableAigcBadge?: boolean } = {}
): string {
  const marginV = Math.max(400, Math.min(760, options.marginV ?? 690));
  const fontName = options.fontName || 'Noto Sans';

  const header = `[Script Info]
ScriptType: v4.00+
PlayResX: 1080
PlayResY: 1920
WrapStyle: 0
ScaledBorderAndShadow: yes

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Main,${fontName},60,&H00FFFFFF,&H0000FFFF,&H00121212,&H80000000,-1,0,0,0,100,100,0,0,1,5,2,2,64,64,${marginV},1
Style: Eyebrow,${fontName},40,&H00E2E8F0,&H0000FFFF,&H00121212,&H90000000,-1,0,0,0,100,100,0,0,1,4,2,8,64,64,120,1
Style: AigcBadge,${fontName},30,&H00CBD5E1,&H0000FFFF,&H000F172A,&H90000000,0,0,0,0,100,100,0,0,1,3,1,7,48,48,56,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text`;

  const lines: string[] = [header];

  if (options.enableAigcBadge) {
    lines.push('Dialogue: 2,0:00:00.00,0:00:03.00,AigcBadge,,0,0,0,,内容由 AI 生成');
  }

  if (options.eyebrowText?.trim()) {
    lines.push(
      `Dialogue: 1,0:00:00.00,0:00:15.00,Eyebrow,,0,0,0,,${sanitizeGlyphs(options.eyebrowText.trim())}`
    );
  }

  for (const sub of subtitles) {
    const styleName = sub.style === 'eyebrow' ? 'Eyebrow' : 'Main';
    lines.push(
      `Dialogue: 0,${formatAssTimestamp(sub.startSec)},${formatAssTimestamp(sub.endSec)},${styleName},,0,0,0,,${sanitizeGlyphs(sub.text)}`
    );
  }

  return lines.join('\n') + '\n';
}

export function escapeFfmpegFilterPath(filePath: string): string {
  return filePath.replace(/\\/g, '/').replace(/^([A-Za-z]):/, '$1\\:').replace(/'/g, "\\'");
}

export function buildCanonicalMasterFilename(sku: SkuProfile, market: MarketPack, version = 1): string {
  const clean = (s: string) => s.replace(/[^A-Za-z0-9]+/g, '_').replace(/^_+|_+$/g, '') || 'Item';
  return `${clean(sku.skuCode)}_${clean(sku.productName)}_${market.languageCode}_v${version}.mp4`;
}

export async function probeMedia(ffprobePath: string, filePath: string): Promise<VideoTechSpecs> {
  if (!fs.existsSync(filePath)) return {};
  try {
    const { stdout } = await execFileAsync(ffprobePath, [
      '-v',
      'error',
      '-print_format',
      'json',
      '-show_format',
      '-show_streams',
      filePath,
    ]);
    const parsed = JSON.parse(stdout) as {
      format?: { duration?: string; size?: string };
      streams?: Array<{ codec_type?: string; width?: number; height?: number; r_frame_rate?: string }>;
    };
    const vStream = parsed.streams?.find((s) => s.codec_type === 'video');
    let fps: number | undefined;
    if (vStream?.r_frame_rate) {
      const [num, den] = vStream.r_frame_rate.split('/').map(Number);
      if (num && den) fps = Math.round((num / den) * 100) / 100;
    }
    const sizeBytes = Number(parsed.format?.size || fs.statSync(filePath).size);
    return {
      width: vStream?.width,
      height: vStream?.height,
      fps,
      durationSec: parsed.format?.duration ? Math.round(Number(parsed.format.duration) * 100) / 100 : undefined,
      fileSizeMb: Math.round((sizeBytes / (1024 * 1024)) * 100) / 100,
      outputFileName: path.basename(filePath),
    };
  } catch {
    return { outputFileName: path.basename(filePath) };
  }
}

export async function checkFfmpegAvailable(ffmpegPath: string): Promise<{ available: boolean; version: string }> {
  try {
    const { stdout } = await execFileAsync(ffmpegPath, ['-version']);
    const firstLine = stdout.split(/\r?\n/)[0] || 'ffmpeg detected';
    return { available: true, version: firstLine.trim() };
  } catch {
    return { available: false, version: '未检测到 FFmpeg（请在设置中指定 ffmpeg.exe 路径或加入系统 PATH）' };
  }
}

/**
 * Runs the Stage 4 Segmented FFmpeg Assembly Pipeline:
 * 1. Encodes each beat independently to 1080x1920 30fps setsar=1 (avoiding FFmpeg 5.x [0:v] buffer bug)
 * 2. Renders deterministic code-based e-commerce overlay card (price-drop / spec-bullets / before-after / countdown-bar / cta-pill)
 * 3. Outputs two-stage masters: 02_clean_master_no_sub.mp4 + 01_preview_burned.mp4 (with ASS + optional GB 45438-2025 AIGC badge)
 * 4. Generates 1fps 5x3 visual contact sheet & Jianying/CapCut 6-Pack delivery/ folder
 */
export async function runSegmentedAssembly(
  script: AdScript,
  sku: SkuProfile,
  market: MarketPack,
  options: AssemblyOptions,
  settings: AppSettings
): Promise<AssemblyResult> {
  const logs: string[] = [];
  const ffmpeg = settings.ffmpegPath || 'ffmpeg';
  const ffprobe = settings.ffprobePath || 'ffprobe';

  const check = await checkFfmpegAvailable(ffmpeg);
  if (!check.available) {
    return { success: false, logs: [check.version], error: check.version };
  }
  logs.push(`FFmpeg ready: ${check.version}`);

  const outDir = path.join(settings.workDir, options.projectId, script.id, 'output');
  const segDir = path.join(outDir, 'segments');
  fs.mkdirSync(segDir, { recursive: true });

  const fontName = market.id === 'thailand' ? 'Noto Sans Thai' : 'Noto Sans';
  const assContent = generateSafeZoneAss(script.subtitles, {
    marginV: options.marginV,
    eyebrowText: options.eyebrowText,
    fontName,
    enableAigcBadge: options.enableAigcBadge,
  });
  const localAssPath = path.join(outDir, `subtitles_${market.languageCode.toLowerCase()}.ass`);
  fs.writeFileSync(localAssPath, assContent, 'utf-8');
  const tmpAssPath = path.join(os.tmpdir(), `flow_ad_${script.id.replace(/[^a-zA-Z0-9]/g, '')}.ass`);
  fs.writeFileSync(tmpAssPath, assContent, 'utf-8');
  logs.push(
    `Generated safe-zone ASS (Preset=${options.safeZonePreset}, MarginV=${options.marginV}, Font=${fontName}, AIGC=${options.enableAigcBadge})`
  );

  const beatFiles = script.beats.filter((b) => b.assetPath && fs.existsSync(b.assetPath));
  const hasRawVideo = Boolean(script.rawVideoPath && fs.existsSync(script.rawVideoPath));

  if (beatFiles.length === 0 && !hasRawVideo) {
    return {
      success: false,
      assSubtitlePath: localAssPath,
      logs,
      error: '尚未导入 15s 原始视频或分段 Beat 视频素材，请先在 Stage 2-3 导入或从 Flow 下载素材。',
    };
  }

  const segmentPaths: string[] = [];
  const scaleFilter = 'scale=1080:1920:force_original_aspect_ratio=increase:flags=lanczos,crop=1080:1920,fps=30,setsar=1';
  const audioHygiene = options.enableDenoise ? 'highpass=f=240,afftdn=nf=-26' : 'anull';

  try {
    if (hasRawVideo && script.rawVideoPath) {
      const trimStart = Math.max(0, options.trimStartSec || 0);
      const endcardDur = options.enableTailLoopCut ? Math.max(2.0, Math.min(3.0, options.endcardDurationSec || 2.5)) : 0;
      const maxMainEnd = 15.0 - endcardDur;

      for (const beat of script.beats) {
        const segOut = path.join(segDir, `seg${beat.index}.mp4`);
        const segStart = beat.index === 1 ? Math.max(beat.startSec, trimStart) : beat.startSec;
        const remaining = maxMainEnd - segStart;
        if (remaining <= 0.2) continue;
        const segDur = Math.min(beat.durationSec, remaining);

        const sourceInput = beat.assetPath && fs.existsSync(beat.assetPath) ? beat.assetPath : script.rawVideoPath;
        const inputSeek = beat.assetPath && fs.existsSync(beat.assetPath) ? 0 : segStart;

        logs.push(
          `Encoding seg${beat.index} (${segDur.toFixed(2)}s) from ${beat.assetPath ? 'REPLACED BEAT' : 'raw video'}...`
        );
        await execFileAsync(ffmpeg, [
          '-y',
          '-ss',
          inputSeek.toFixed(2),
          '-t',
          segDur.toFixed(2),
          '-i',
          sourceInput,
          '-vf',
          scaleFilter,
          '-af',
          audioHygiene,
          '-c:v',
          'libx264',
          '-preset',
          'fast',
          '-crf',
          '16',
          '-pix_fmt',
          'yuv420p',
          '-c:a',
          'aac',
          '-ar',
          '48000',
          '-ac',
          '2',
          '-b:a',
          '192k',
          segOut,
        ]);
        segmentPaths.push(segOut);
      }
    } else {
      for (const beat of beatFiles) {
        const segOut = path.join(segDir, `seg${beat.index}.mp4`);
        logs.push(`Encoding independent beat seg${beat.index} (${beat.durationSec.toFixed(2)}s)...`);
        await execFileAsync(ffmpeg, [
          '-y',
          '-t',
          beat.durationSec.toFixed(2),
          '-i',
          beat.assetPath!,
          '-vf',
          scaleFilter,
          '-af',
          audioHygiene,
          '-c:v',
          'libx264',
          '-preset',
          'fast',
          '-crf',
          '16',
          '-pix_fmt',
          'yuv420p',
          '-c:a',
          'aac',
          '-ar',
          '48000',
          '-ac',
          '2',
          '-b:a',
          '192k',
          segOut,
        ]);
        segmentPaths.push(segOut);
      }
    }

    // Deterministic Code-Rendered E-Commerce Overlay / CTA Endcard
    let endcardPath: string | undefined;
    if (options.enableTailLoopCut && options.endcardDurationSec > 0) {
      let packshotDataUri: string | undefined;
      const imgSource = sku.packshotImagePath || sku.refImagePath;
      if (imgSource && fs.existsSync(imgSource)) {
        const ext = path.extname(imgSource).toLowerCase().replace('.', '') || 'png';
        const mime = ext === 'jpg' ? 'jpeg' : ext;
        packshotDataUri = `data:image/${mime};base64,${fs.readFileSync(imgSource).toString('base64')}`;
      }
      const svgPath = path.join(outDir, 'endcard_cta.svg');
      const pngPath = path.join(outDir, 'endcard_cta.png');
      fs.writeFileSync(
        svgPath,
        buildOverlayCardSvg(
          options.overlayCard || {
            kind: 'cta-pill',
            title: options.ctaHeadline || sku.productName,
            subtitle: options.ctaSubtext || sku.concentrationOrSpec,
            buttonText: options.ctaButtonText || 'Klik Beg Kuning >',
          },
          sku,
          packshotDataUri
        ),
        'utf-8'
      );

      try {
        await execFileAsync(ffmpeg, ['-y', '-i', svgPath, pngPath]);
        endcardPath = pngPath;
      } catch {
        logs.push('FFmpeg build lacks librsvg; falling back to clean packshot CTA endcard.');
        if (imgSource && fs.existsSync(imgSource)) {
          await execFileAsync(ffmpeg, [
            '-y',
            '-i',
            imgSource,
            '-vf',
            'scale=820:820:force_original_aspect_ratio=decrease,pad=1080:1920:(ow-iw)/2:220:color=#f8fafc',
            pngPath,
          ]);
          endcardPath = pngPath;
        }
      }

      if (endcardPath && fs.existsSync(endcardPath)) {
        const endcardSeg = path.join(segDir, 'seg_endcard.mp4');
        await execFileAsync(ffmpeg, [
          '-y',
          '-loop',
          '1',
          '-t',
          options.endcardDurationSec.toFixed(2),
          '-i',
          endcardPath,
          '-f',
          'lavfi',
          '-t',
          options.endcardDurationSec.toFixed(2),
          '-i',
          'anullsrc=r=48000:cl=stereo',
          '-vf',
          'scale=1080:1920,fps=30,setsar=1',
          '-c:v',
          'libx264',
          '-preset',
          'fast',
          '-crf',
          '16',
          '-pix_fmt',
          'yuv420p',
          '-c:a',
          'aac',
          '-ar',
          '48000',
          '-ac',
          '2',
          '-b:a',
          '192k',
          '-shortest',
          endcardSeg,
        ]);
        segmentPaths.push(endcardSeg);
        logs.push(`Appended ${options.endcardDurationSec.toFixed(2)}s deterministic ${options.overlayCard?.kind || 'cta-pill'} endcard.`);
      }
    }

    for (const seg of segmentPaths) {
      const info = await probeMedia(ffprobe, seg);
      logs.push(`Verified ${path.basename(seg)}: ${info.width}x${info.height} @ ${info.fps}fps, ${info.durationSec}s`);
    }

    const concatInputs: string[] = [];
    const concatStreamRefs: string[] = [];
    segmentPaths.forEach((seg, idx) => {
      concatInputs.push('-i', seg);
      concatStreamRefs.push(`[${idx}:v][${idx}:a]`);
    });

    const hasBgm = Boolean(options.bgmPath && fs.existsSync(options.bgmPath));
    if (hasBgm && options.bgmPath) {
      concatInputs.push('-stream_loop', '-1', '-i', options.bgmPath);
    }

    const bgmInputIdx = segmentPaths.length;
    const audioMixExpr = hasBgm
      ? `[${bgmInputIdx}:a]volume=${options.bgmVolume ?? 0.16}[bgm];[ac][bgm]amix=inputs=2:duration=first:dropout_transition=2,loudnorm=I=-14.5:TP=-1.5:LRA=8[aout]`
      : `[ac]loudnorm=I=-14.5:TP=-1.5:LRA=8[aout]`;

    // Two-stage master: first export clean master (no subtitles) if 6-pack delivery is requested
    let cleanMasterPath: string | undefined;
    if (options.exportSixPackDelivery) {
      cleanMasterPath = path.join(outDir, 'clean_master_no_sub.mp4');
      logs.push('Exporting Stage-1 Clean Master (no subtitles) for Jianying/CapCut 6-pack...');
      await execFileAsync(ffmpeg, [
        '-y',
        ...concatInputs,
        '-filter_complex',
        `${concatStreamRefs.join('')}concat=n=${segmentPaths.length}:v=1:a=1[vc][ac];${audioMixExpr}`,
        '-map',
        '[vc]',
        '-map',
        '[aout]',
        '-c:v',
        'libx264',
        '-preset',
        'medium',
        '-crf',
        '18',
        '-pix_fmt',
        'yuv420p',
        '-movflags',
        '+faststart',
        '-c:a',
        'aac',
        '-ar',
        '48000',
        '-ac',
        '2',
        '-b:a',
        '192k',
        '-t',
        '15.00',
        cleanMasterPath,
      ]);
    }

    // Burned preview master
    const masterFileName = buildCanonicalMasterFilename(sku, market, 1);
    const finalPath = path.join(outDir, masterFileName);
    const assEscaped = escapeFfmpegFilterPath(tmpAssPath);

    logs.push(`Concatenating ${segmentPaths.length} segments + burning ASS + loudnorm (-14.5 LUFS)...`);
    await execFileAsync(ffmpeg, [
      '-y',
      ...concatInputs,
      '-filter_complex',
      `${concatStreamRefs.join('')}concat=n=${segmentPaths.length}:v=1:a=1[vc][ac];[vc]ass='${assEscaped}'[vout];${audioMixExpr}`,
      '-map',
      '[vout]',
      '-map',
      '[aout]',
      '-c:v',
      'libx264',
      '-preset',
      'medium',
      '-crf',
      '18',
      '-pix_fmt',
      'yuv420p',
      '-movflags',
      '+faststart',
      '-c:a',
      'aac',
      '-ar',
      '48000',
      '-ac',
      '2',
      '-b:a',
      '192k',
      '-t',
      '15.00',
      finalPath,
    ]);
    logs.push(`Master video exported -> ${finalPath}`);

    const contactSheetPath = path.join(outDir, 'contact_sheet_1fps.jpg');
    await execFileAsync(ffmpeg, [
      '-y',
      '-i',
      finalPath,
      '-vf',
      'fps=1,scale=270:480,tile=5x3',
      '-frames:v',
      '1',
      contactSheetPath,
    ]);
    logs.push(`Generated 1fps contact sheet -> ${contactSheetPath}`);

    let deliveryDir: string | undefined;
    if (options.exportSixPackDelivery) {
      deliveryDir = writeSixPackDelivery({
        baseOutDir: outDir,
        script,
        sku,
        market,
        burnedVideoPath: finalPath,
        cleanMasterPath,
        assContent,
        contactSheetPath,
        auditReport: script.auditReport,
        bgmPath: options.bgmPath,
      });
      logs.push(`Packaged Jianying/CapCut 6-Pack delivery -> ${deliveryDir}`);
    }

    return {
      success: true,
      outputVideoPath: finalPath,
      cleanMasterPath,
      deliveryDir,
      endcardPath,
      contactSheetPath,
      assSubtitlePath: localAssPath,
      ttsFallbackUsed: options.enableTts,
      logs,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    logs.push(`ERROR: ${message}`);
    return {
      success: false,
      assSubtitlePath: localAssPath,
      logs,
      error: message,
    };
  }
}
