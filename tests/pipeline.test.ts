import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { MarketService } from '../electron/services/marketService';
import { buildOfflineOrthogonalScripts, buildSingleBeatReplacementPrompt } from '../electron/services/scriptEngine';
import {
  buildCanonicalMasterFilename,
  escapeFfmpegFilterPath,
  generateSafeZoneAss,
} from '../electron/services/ffmpegPipeline';
import { exportEvidenceHtmlReport, runSixDimensionAudit } from '../electron/services/auditEngine';
import { getDefaultSettings } from '../electron/services/storeService';
import { ParallelJobQueue } from '../electron/services/jobQueue';
import { auditMatrixVariant, buildDefaultMatrixVariants } from '../electron/services/matrixEngine';
import { buildOverlayCardSvg, writeSixPackDelivery } from '../electron/services/deliveryAndCards';
import { buildChunkedRenderPlan } from '../electron/services/chunkedRenderEngine';
import { PythonSidecarService } from '../electron/services/pythonSidecar';
import type { SkuProfile } from '../shared/types';

const marketsDir = path.resolve(__dirname, '../markets');

const sampleSku: SkuProfile = {
  skuCode: 'M10',
  productName: 'Luxe Parfum Mist',
  category: 'Fragrance',
  concentrationOrSpec: 'Luxe Parfum Mist 236ml',
  keyNotesOrIngredients: 'Pear, Mandarin Orange, Jasmine',
  sellingPoints: 'Wangi lembut tak pening kepala, tahan 6-8 jam',
  complianceNotes: 'No Halal cert',
  isUncappedContainer: true,
  aestheticTrack: 'track-b-ugc',
  refImagePath: '',
  packshotImagePath: '',
  targetMarketId: 'malaysia',
};

test('MarketService parses malaysia.md & thailand.md 6-slot culture packs', () => {
  const svc = new MarketService(marketsDir);
  const my = svc.getMarket('malaysia');
  const th = svc.getMarket('thailand');
  assert.ok(my, 'malaysia.md should be loaded');
  assert.ok(th, 'thailand.md should be loaded');
  assert.equal(my.languageCode, 'MY');
  assert.equal(th.defaultVoice, 'th-TH-PremwadeeNeural');
  assert.ok(my.slots.climatePain.includes('panas terik'));
});

test('Stage 1 generates 3 orthogonal scripts with Track B UGC, Gen->Edit Keep, and ALREADY UNCAPPED', () => {
  const svc = new MarketService(marketsDir);
  const my = svc.getMarket('malaysia')!;
  const scripts = buildOfflineOrthogonalScripts(sampleSku, my);
  assert.equal(scripts.length, 3);
  assert.deepEqual(
    scripts.map((s) => s.angle),
    ['A', 'B', 'C']
  );
  for (const s of scripts) {
    assert.equal(s.keyframes.length, 4);
    assert.equal(s.beats.length, 4);
    assert.ok(s.keyframes[1].prompt.includes('ALREADY UNCAPPED'));
    assert.ok(s.keyframes[3].prompt.includes('Bottom 35%'));
    assert.ok(s.videoPrompt.includes('TRACK B: ANTI-POLISHED UGC'));
    assert.ok(s.videoPrompt.includes('Real-Shot Anchor'));
  }

  const replacePrompt = buildSingleBeatReplacementPrompt(sampleSku, 2, 'closed-cap spray');
  assert.ok(replacePrompt.includes('BEAT 2'));
  assert.ok(replacePrompt.includes('ALREADY UNCAPPED'));
});

test('Stage 4 ASS generator enforces 1080x1920 safe zone, GB 45438-2025 AIGC badge & Windows path escaping', () => {
  const ass = generateSafeZoneAss(
    [{ id: '1', startSec: 0, endSec: 2.5, text: 'Klik beg kuning ▸ sekarang', ttsText: 'Klik beg kuning', style: 'main' }],
    { marginV: 690, eyebrowText: 'Luxe Parfum Mist', enableAigcBadge: true }
  );
  assert.ok(ass.includes('PlayResX: 1080'));
  assert.ok(ass.includes('PlayResY: 1920'));
  assert.ok(ass.includes(',690,1'));
  assert.ok(ass.includes('内容由 AI 生成'));
  assert.ok(ass.includes('Klik beg kuning > sekarang'));

  const escapedWin = escapeFfmpegFilterPath('C:\\Users\\Alice\\Temp\\sub.ass');
  assert.equal(escapedWin, 'C\\:/Users/Alice/Temp/sub.ass');

  const svc = new MarketService(marketsDir);
  const filename = buildCanonicalMasterFilename(sampleSku, svc.getMarket('malaysia')!, 2);
  assert.equal(filename, 'M10_Luxe_Parfum_Mist_MY_v2.mp4');
});

test('Stage 4 deterministic overlay cards & Jianying 6-pack delivery/ export', () => {
  const priceSvg = buildOverlayCardSvg(
    { kind: 'price-drop', title: 'Luxe Mist', subtitle: '236ml', originalPrice: 'RM 89', salePrice: 'RM 39', buttonText: 'Buy >' },
    sampleSku
  );
  assert.ok(priceSvg.includes('RM 89'));
  assert.ok(priceSvg.includes('RM 39'));

  const svc = new MarketService(marketsDir);
  const my = svc.getMarket('malaysia')!;
  const scripts = buildOfflineOrthogonalScripts(sampleSku, my);
  const tmpOut = fs.mkdtempSync(path.join(os.tmpdir(), 'adstudio-6pack-'));
  const deliveryDir = writeSixPackDelivery({
    baseOutDir: tmpOut,
    script: scripts[0],
    sku: sampleSku,
    market: my,
    assContent: generateSafeZoneAss(scripts[0].subtitles),
  });
  assert.ok(fs.existsSync(path.join(deliveryDir, '04_subtitles', 'aligned_captions.srt')));
  assert.ok(fs.existsSync(path.join(deliveryDir, '04_subtitles', 'styled_safezone.ass')));
  assert.ok(fs.existsSync(path.join(deliveryDir, '05_timeline', 'selection-log.csv')));
  assert.ok(fs.existsSync(path.join(deliveryDir, '05_timeline', 'vo-cues.csv')));
  assert.ok(fs.existsSync(path.join(deliveryDir, '06_qa', 'reshoot_list.md')));
  fs.rmSync(tmpOut, { recursive: true, force: true });
});

test('N×M Matrix Engine enforces >=30% mid B-roll swap and >=0.15s cut jitter for cross-account anti-dup', () => {
  const bad = auditMatrixVariant({
    id: 'bad_v1',
    mode: 'anti-dup-matrix',
    hookClipPath: 'hook1.mp4',
    midReplacedCount: 0,
    totalMidClips: 3,
    cutJitterSec: 0.05,
    midOrder: [1, 2, 3],
    captionStyle: 'pop',
    bgmMode: 'upbeat',
  });
  assert.equal(bad.passedAntiDupGate, false);
  assert.equal(bad.gateReasons.length, 2);

  const defaults = buildDefaultMatrixVariants('anti-dup-matrix');
  assert.equal(defaults.length, 3);
  assert.ok(defaults.every((v) => v.passedAntiDupGate));
});

test('Stage 5 Audit Engine catches Indonesian bleed, extreme ad-law words, off-platform QR, and exports HTML evidence', async () => {
  const svc = new MarketService(marketsDir);
  const my = svc.getMarket('malaysia')!;
  const scripts = buildOfflineOrthogonalScripts(sampleSku, my);
  const dirtyScript = {
    ...scripts[0],
    voFullText: 'Eau de Parfum ini halal, bau jeruk, 全网第一 根治 加微信 tahan 6-8 jam wangi sepanjang hari!',
    subtitles: [
      {
        id: 'x',
        startSec: 0,
        endSec: 3,
        text: 'Eau de Parfum Halal bau jeruk 全网第一 加微信 6-8 jam sepanjang hari',
        ttsText: 'Eau de Parfum Halal bau jeruk 6-8 jam sepanjang hari',
        style: 'main' as const,
      },
    ],
  };

  const report = await runSixDimensionAudit(dirtyScript, sampleSku, my, getDefaultSettings());
  assert.ok(report.counts['致命'] >= 5, `Expected >= 5 fatal findings, got ${report.counts['致命']}`);
  assert.ok(report.findings.some((f) => f.title.includes('广告法极限词')));
  assert.ok(report.findings.some((f) => f.title.includes('站外导流敏感词')));

  const tmpQa = fs.mkdtempSync(path.join(os.tmpdir(), 'adstudio-qa-'));
  const htmlPath = exportEvidenceHtmlReport({
    outDir: tmpQa,
    projectName: 'M10 Test',
    sku: sampleSku,
    script: dirtyScript,
    report,
  });
  assert.ok(fs.existsSync(htmlPath));
  assert.ok(fs.readFileSync(htmlPath, 'utf-8').includes('证据化发布前审核报告'));
  fs.rmSync(tmpQa, { recursive: true, force: true });
});

test('ParallelJobQueue executes multiple product jobs concurrently within maxConcurrency limit', async () => {
  let active = 0;
  let peakActive = 0;
  const queue = new ParallelJobQueue(2);

  const runDelayed = (id: string) =>
    queue.enqueue({
      projectId: id,
      projectName: `Product ${id}`,
      kind: 'stage1-scripts',
      label: 'Generate 3 scripts',
      runner: async (updateProgress) => {
        active += 1;
        peakActive = Math.max(peakActive, active);
        updateProgress(50, 'running');
        await new Promise((r) => setTimeout(r, 30));
        active -= 1;
        return 'done';
      },
    });

  runDelayed('p1');
  runDelayed('p2');
  runDelayed('p3');

  await new Promise((r) => setTimeout(r, 120));
  const jobs = queue.listJobs();
  assert.equal(jobs.length, 3);
  assert.equal(peakActive, 2);
  assert.ok(jobs.every((j) => j.status === 'completed' && j.progress === 100));
});

test('4-Clip auto-chunking triggers on >6 clips or >45s and drops >=120s MV to 720x1280', () => {
  const shortClips = Array.from({ length: 4 }, (_, i) => ({
    id: `s${i}`,
    label: `Short ${i}`,
    filePath: 'a.mp4',
    inSec: 0,
    durationSec: 3.5,
  }));
  const shortPlan = buildChunkedRenderPlan(shortClips, '15s-fast-ad');
  assert.equal(shortPlan.autoChunkTriggered, false);
  assert.equal(shortPlan.targetResolution, '1080x1920');

  const mvClips = Array.from({ length: 16 }, (_, i) => ({
    id: `m${i}`,
    label: `MV ${i}`,
    filePath: 'b.mp4',
    inSec: 0,
    durationSec: 9.0,
  }));
  const mvPlan = buildChunkedRenderPlan(mvClips, 'music-mv');
  assert.equal(mvPlan.autoChunkTriggered, true);
  assert.equal(mvPlan.batches.length, 4);
  assert.equal(mvPlan.joinMethod, 'stream-copy');
  assert.equal(mvPlan.targetResolution, '720x1280');
});

test('PythonSidecarService detects bundled match_vo_text.py, build_matrix_variants.py, and batch.py', async () => {
  const sidecarDir = path.resolve(__dirname, '../sidecar');
  const sidecar = new PythonSidecarService(sidecarDir);
  const status = await sidecar.detectStatus();
  assert.ok(status.availableScripts.includes('match_vo_text.py'));
  assert.ok(status.availableScripts.includes('build_matrix_variants.py'));
  assert.ok(status.availableScripts.includes('batch.py'));
});
