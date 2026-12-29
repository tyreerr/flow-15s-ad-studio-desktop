import fs from 'node:fs';
import path from 'node:path';
import type { MatrixVariantItem } from '../../shared/types';

export const ANTI_DUP_RULES = {
  minMidSwapRatio: 0.3, // >= 30% mid B-roll swapped
  minCutJitterSec: 0.15, // >= 0.15s cut timing jitter
};

/**
 * Audits a matrix variant against the 3 hard cross-account anti-duplication rules
 * from ai-ad-video-editor-student & 01_PC_DEV_BLUEPRINT.json.
 */
export function auditMatrixVariant(
  item: Omit<MatrixVariantItem, 'passedAntiDupGate' | 'gateReasons'>
): MatrixVariantItem {
  const reasons: string[] = [];

  if (item.mode === 'hook-test') {
    if (!item.hookClipPath.trim()) {
      reasons.push('请指定开场 Hook 视频文件（clips[0]）');
    }
    return {
      ...item,
      passedAntiDupGate: reasons.length === 0,
      gateReasons: reasons.length === 0 ? ['轨 A（单号测 Hook）校验通过'] : reasons,
    };
  }

  // Track B: Cross-account anti-duplication strict checks
  const swapRatio = item.totalMidClips > 0 ? item.midReplacedCount / item.totalMidClips : 0;
  if (swapRatio < ANTI_DUP_RULES.minMidSwapRatio) {
    reasons.push(
      `中段 B-roll 替换率 ${(swapRatio * 100).toFixed(0)}% < 30% 红线（至少替换 1/3 中段镜头防平台判重）`
    );
  }

  const orderReordered = item.midOrder.join(',') !== '1,2,3';
  if (item.cutJitterSec < ANTI_DUP_RULES.minCutJitterSec && !orderReordered) {
    reasons.push(
      `中段切点抖动 ${item.cutJitterSec.toFixed(2)}s < 0.15s 且未重排中段顺序，易命中固定节拍指纹`
    );
  }

  if (reasons.length === 0) {
    reasons.push(
      `轨 B 防判重门禁通过（中段替换 ${(swapRatio * 100).toFixed(0)}% · 抖动 ${item.cutJitterSec.toFixed(2)}s · ${item.bgmMode}）`
    );
  }

  return {
    ...item,
    passedAntiDupGate: reasons.length === 1 && reasons[0].startsWith('轨 B 防判重门禁通过'),
    gateReasons: reasons,
  };
}

export function buildDefaultMatrixVariants(mode: 'hook-test' | 'anti-dup-matrix'): MatrixVariantItem[] {
  if (mode === 'hook-test') {
    return [
      auditMatrixVariant({
        id: 'v01_hookA_workplace',
        mode,
        hookClipPath: 'input/hooks/hook_01.mp4',
        midReplacedCount: 0,
        totalMidClips: 3,
        cutJitterSec: 0,
        midOrder: [1, 2, 3],
        captionStyle: 'pop',
        bgmMode: 'upbeat',
      }),
      auditMatrixVariant({
        id: 'v02_hookB_car_rescue',
        mode,
        hookClipPath: 'input/hooks/hook_02.mp4',
        midReplacedCount: 0,
        totalMidClips: 3,
        cutJitterSec: 0,
        midOrder: [1, 2, 3],
        captionStyle: 'pop',
        bgmMode: 'upbeat',
      }),
      auditMatrixVariant({
        id: 'v03_hookC_skeptic',
        mode,
        hookClipPath: 'input/hooks/hook_03.mp4',
        midReplacedCount: 0,
        totalMidClips: 3,
        cutJitterSec: 0,
        midOrder: [1, 2, 3],
        captionStyle: 'pop',
        bgmMode: 'upbeat',
      }),
    ];
  }

  return [
    auditMatrixVariant({
      id: 'v01_hookA_midSwap1_upbeat',
      mode,
      hookClipPath: 'input/hooks/hook_01.mp4',
      midReplacedCount: 1,
      totalMidClips: 3,
      cutJitterSec: 0.2,
      midOrder: [1, 2, 3],
      captionStyle: 'pop',
      bgmMode: 'upbeat',
    }),
    auditMatrixVariant({
      id: 'v02_hookB_midSwap1_warm',
      mode,
      hookClipPath: 'input/hooks/hook_02.mp4',
      midReplacedCount: 1,
      totalMidClips: 3,
      cutJitterSec: 0.25,
      midOrder: [1, 3, 2],
      captionStyle: 'fade',
      bgmMode: 'warm',
    }),
    auditMatrixVariant({
      id: 'v03_hookC_midSwap2_asmr',
      mode,
      hookClipPath: 'input/hooks/hook_03.mp4',
      midReplacedCount: 2,
      totalMidClips: 3,
      cutJitterSec: 0.35,
      midOrder: [3, 1, 2],
      captionStyle: 'slide',
      bgmMode: 'asmr-no-bgm',
    }),
  ];
}

export function exportMatrixSpecFile(outDir: string, matrixName: string, variants: MatrixVariantItem[]): string {
  fs.mkdirSync(outDir, { recursive: true });
  const specPath = path.join(outDir, 'matrix-variants.spec.json');
  const payload = {
    matrix_name: matrixName,
    min_mid_swap_ratio: ANTI_DUP_RULES.minMidSwapRatio,
    min_cut_jitter_s: ANTI_DUP_RULES.minCutJitterSec,
    generated_at: new Date().toISOString(),
    variants,
  };
  fs.writeFileSync(specPath, JSON.stringify(payload, null, 2), 'utf-8');
  return specPath;
}
