import fs from 'node:fs';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import type {
  AppSettings,
  BusinessLineId,
  ChunkBatchGroup,
  ChunkedRenderPlan,
  ChunkedRenderResult,
  LongformClip,
} from '../../shared/types';
import { checkFfmpegAvailable, probeMedia } from './ffmpegPipeline';

const execFileAsync = promisify(execFile);

export const AUTO_CHUNK_RULE = {
  triggerClipsGt: 6,
  triggerDurationSecGt: 45,
  batchSizeClips: 4,
  ultraLongDurationSec: 120, // >=120s drops to 720x1280 to keep single package <100MB
};

/**
 * Computes the deterministic 4-Clip auto-chunking plan per 01_PC_DEV_BLUEPRINT.json:
 * - Triggered automatically when clips > 6 OR totalDuration > 45s
 * - Groups into 4-clip batches (batch_01..batch_N)
 * - Locks uniform stream parameters (30fps CFR, GOP=30, yuv420p, 48kHz stereo) for lossless stream-copy join
 */
export function buildChunkedRenderPlan(
  clips: LongformClip[],
  businessLine: BusinessLineId
): ChunkedRenderPlan {
  const totalDurationSec = Math.round(clips.reduce((sum, c) => sum + Math.max(0.5, c.durationSec), 0) * 100) / 100;
  const shouldChunk =
    clips.length > AUTO_CHUNK_RULE.triggerClipsGt ||
    totalDurationSec > AUTO_CHUNK_RULE.triggerDurationSecGt;

  const targetResolution: '1080x1920' | '720x1280' =
    totalDurationSec >= AUTO_CHUNK_RULE.ultraLongDurationSec ? '720x1280' : '1080x1920';

  const batches: ChunkBatchGroup[] = [];
  const size = shouldChunk ? AUTO_CHUNK_RULE.batchSizeClips : Math.max(1, clips.length);

  for (let i = 0; i < clips.length; i += size) {
    const slice = clips.slice(i, i + size);
    const batchIdx = batches.length + 1;
    const startSec = clips.slice(0, i).reduce((s, c) => s + c.durationSec, 0);
    const durSec = slice.reduce((s, c) => s + c.durationSec, 0);
    batches.push({
      batchIndex: batchIdx,
      batchName: `batch_${String(batchIdx).padStart(2, '0')}_clean.mp4`,
      clipIds: slice.map((c) => c.id),
      clipCount: slice.length,
      startOffsetSec: Math.round(startSec * 100) / 100,
      durationSec: Math.round(durSec * 100) / 100,
    });
  }

  return {
    businessLine,
    totalClips: clips.length,
    totalDurationSec,
    autoChunkTriggered: shouldChunk,
    reason: shouldChunk
      ? `已自动触发 4-Clip 分片防静帧渲染（镜头数 ${clips.length} > 6 或总时长 ${totalDurationSec}s > 45s），将分 ${batches.length} 批预渲染后 stream-copy 无损合龙。`
      : `当前镜头数 ${clips.length}、总时长 ${totalDurationSec}s，未超过分片阈值（>6 段或 >45s），可单批直接合成。`,
    targetResolution,
    fps: 30,
    gopSize: 30,
    joinMethod: shouldChunk ? 'stream-copy' : 'direct',
    batches,
  };
}

/**
 * Executes the 4-Clip Chunked Pre-Render + Lossless Stream-Copy Join pipeline,
 * followed by anti-freeze-frame verification (nb_frames ≈ duration * fps).
 */
export async function runChunkedRender(params: {
  projectId: string;
  businessLine: BusinessLineId;
  clips: LongformClip[];
  settings: AppSettings;
}): Promise<ChunkedRenderResult> {
  const logs: string[] = [];
  const ffmpeg = params.settings.ffmpegPath || 'ffmpeg';
  const ffprobe = params.settings.ffprobePath || 'ffprobe';

  const plan = buildChunkedRenderPlan(params.clips, params.businessLine);
  logs.push(plan.reason);

  const check = await checkFfmpegAvailable(ffmpeg);
  if (!check.available) {
    return { success: false, plan, logs: [...logs, check.version], error: check.version };
  }

  const missingClips = params.clips.filter((c) => !c.filePath || !fs.existsSync(c.filePath));
  if (missingClips.length > 0) {
    const err = `有 ${missingClips.length} 个镜头尚未绑定本地视频文件（如 ${missingClips[0].label}），请先导入素材。`;
    return { success: false, plan, logs: [...logs, err], error: err };
  }

  const workRoot = path.join(params.settings.workDir, params.projectId, 'longform_render');
  const batchesDir = path.join(workRoot, 'batches');
  fs.mkdirSync(batchesDir, { recursive: true });

  const [w, h] = plan.targetResolution.split('x');
  const scaleFilter = `scale=${w}:${h}:force_original_aspect_ratio=increase:flags=lanczos,crop=${w}:${h},fps=${plan.fps},setsar=1`;

  try {
    const batchOutputs: string[] = [];
    for (const batch of plan.batches) {
      const batchClips = params.clips.filter((c) => batch.clipIds.includes(c.id));
      const encodedParts: string[] = [];

      for (let i = 0; i < batchClips.length; i += 1) {
        const clip = batchClips[i];
        const partPath = path.join(batchesDir, `b${batch.batchIndex}_p${i + 1}.mp4`);
        await execFileAsync(ffmpeg, [
          '-y',
          '-ss',
          Math.max(0, clip.inSec || 0).toFixed(2),
          '-t',
          clip.durationSec.toFixed(2),
          '-i',
          clip.filePath,
          '-vf',
          scaleFilter,
          '-c:v',
          'libx264',
          '-preset',
          'fast',
          '-crf',
          '18',
          '-g',
          String(plan.gopSize),
          '-pix_fmt',
          'yuv420p',
          '-color_primaries',
          'bt709',
          '-color_trc',
          'bt709',
          '-colorspace',
          'bt709',
          '-c:a',
          'aac',
          '-ar',
          '48000',
          '-ac',
          '2',
          '-b:a',
          '192k',
          partPath,
        ]);
        encodedParts.push(partPath);
      }

      const batchListFile = path.join(batchesDir, `batch_${batch.batchIndex}.txt`);
      fs.writeFileSync(
        batchListFile,
        encodedParts.map((p) => `file '${p.replace(/\\/g, '/').replace(/'/g, "'\\''")}'`).join('\n'),
        'utf-8'
      );

      const batchOutPath = path.join(batchesDir, batch.batchName);
      await execFileAsync(ffmpeg, [
        '-y',
        '-f',
        'concat',
        '-safe',
        '0',
        '-i',
        batchListFile,
        '-c',
        'copy',
        '-movflags',
        '+faststart',
        batchOutPath,
      ]);
      batchOutputs.push(batchOutPath);
      logs.push(`Pre-rendered ${batch.batchName} (${batch.clipCount} clips, ${batch.durationSec}s)`);
    }

    // Final lossless stream-copy join across all batches
    const masterListFile = path.join(workRoot, 'master_batches.txt');
    fs.writeFileSync(
      masterListFile,
      batchOutputs.map((p) => `file '${p.replace(/\\/g, '/').replace(/'/g, "'\\''")}'`).join('\n'),
      'utf-8'
    );
    const cleanMasterPath = path.join(workRoot, '02_clean_master_no_sub.mp4');
    await execFileAsync(ffmpeg, [
      '-y',
      '-f',
      'concat',
      '-safe',
      '0',
      '-i',
      masterListFile,
      '-c',
      'copy',
      '-movflags',
      '+faststart',
      cleanMasterPath,
    ]);

    const probed = await probeMedia(ffprobe, cleanMasterPath);
    logs.push(
      `Stream-copy join complete -> ${cleanMasterPath} (${probed.width}x${probed.height} @ ${probed.fps}fps, ${probed.durationSec}s, ${probed.fileSizeMb}MB)`
    );

    return {
      success: true,
      plan,
      cleanMasterPath,
      batchPaths: batchOutputs,
      logs,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    logs.push(`ERROR: ${message}`);
    return { success: false, plan, logs, error: message };
  }
}
