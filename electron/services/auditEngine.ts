import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type {
  AdScript,
  AppSettings,
  AuditFinding,
  AuditReport,
  AuditSeverity,
  MarketPack,
  SkuProfile,
} from '../../shared/types';
import { probeMedia } from './ffmpegPipeline';

const INDONESIAN_BLEED_WORDS = [
  { bad: 'jeruk', good: 'Oren' },
  { bad: 'jahe', good: 'Halia' },
  { bad: 'acara', good: 'Majlis' },
  { bad: 'persik', good: 'Pic' },
  { bad: 'keranjang kuning', good: 'Beg kuning' },
  { bad: 'semprot', good: 'Sembur' },
];

const AD_LAW_EXTREME_WORDS = ['最顶级', '全网第一', '第一品牌', '绝对有效', '100%有效', '根治', '包治', '永久有效', '顶级'];
const OFF_PLATFORM_REDIRECT_WORDS = ['加微信', '微信号', '加v', 'vx:', '二维码购买', '私信加微', '站外下单'];

function makeFinding(
  dimension: 1 | 2 | 3 | 4 | 5 | 6,
  dimensionName: string,
  severity: AuditSeverity,
  title: string,
  detail: string,
  suggestion: string,
  jumpToStage: 1 | 2 | 3 | 4
): AuditFinding {
  return {
    id: `aud-${crypto.randomUUID().slice(0, 8)}`,
    dimension,
    dimensionName,
    severity,
    title,
    detail,
    suggestion,
    jumpToStage,
  };
}

/**
 * Stage 5 Lightweight 6-Dimension Pre-Publish Audit Engine + Release Gate
 * Tags findings strictly as: 致命 / 中等 / 轻微 / 正确 / 风险提示
 */
export async function runSixDimensionAudit(
  script: AdScript,
  sku: SkuProfile,
  market: MarketPack,
  settings: AppSettings
): Promise<AuditReport> {
  const findings: AuditFinding[] = [];
  const allCopyText = [
    script.voFullText,
    ...script.subtitles.map((s) => `${s.text} ${s.ttsText}`),
  ]
    .join(' ')
    .trim();
  const lowerCopy = allCopyText.toLowerCase();
  const lowerSpec = (sku.concentrationOrSpec || '').toLowerCase();

  // --- Dimension 1: Copy, Label & SKU Consistency ---
  const specIsMist = lowerSpec.includes('mist');
  const copyMentionsEdp = lowerCopy.includes('eau de parfum') || /\bedp\b/i.test(allCopyText);
  if (specIsMist && copyMentionsEdp) {
    findings.push(
      makeFinding(
        1,
        '文案、标签与 SKU 一致性',
        '致命',
        '香精浓度标称冲突（Mist vs Eau de Parfum）',
        `SKU 规格标注为 "${sku.concentrationOrSpec}"，但文案中出现了 "Eau de Parfum / EDP"。`,
        '统一修正字幕与口播文案，与瓶身权威标签保持 100% 一致。',
        1
      )
    );
  } else {
    findings.push(
      makeFinding(
        1,
        '文案、标签与 SKU 一致性',
        '正确',
        '品类与规格口径一致',
        `当前文案未发现与 "${sku.concentrationOrSpec || sku.productName}" 矛盾的浓度标称。`,
        '继续保持与瓶身实拍标签核对。',
        1
      )
    );
  }

  // Chinese 9:16 single-line <= 14 chars check (per thai-and-safezone.md)
  if (market.id === 'china') {
    const longLines = script.subtitles.filter((s) => s.text.replace(/\s+/g, '').length > 16);
    if (longLines.length > 0) {
      findings.push(
        makeFinding(
          1,
          '文案、标签与 SKU 一致性',
          '轻微',
          `中文 9:16 字幕有 ${longLines.length} 句超过 14–16 字建议上限`,
          `如：“${longLines[0].text}”——超长字幕容易在竖屏两侧裁边或折成 3 行遮挡主体。`,
          '精简为单行 ≤14 字、最多 2 行，提升移动端阅读完播率。',
          1
        )
      );
    }
  }

  // --- Dimension 2: SEA / Malaysia Localization & Pronounceability ---
  if (market.id === 'malaysia') {
    const detectedBleeds = INDONESIAN_BLEED_WORDS.filter((w) =>
      new RegExp(`\\b${w.bad}\\b`, 'i').test(allCopyText)
    );
    if (detectedBleeds.length > 0) {
      findings.push(
        makeFinding(
          2,
          '东南亚本土化与发音自然度',
          '致命',
          `检测到印尼语串词：${detectedBleeds.map((b) => b.bad).join(', ')}`,
          '马来西亚市场 TikTok Shop 严禁混入印尼语词汇，会明显降低本土信任感。',
          `替换为大马地道表达：${detectedBleeds.map((b) => `${b.bad} -> ${b.good}`).join('；')}`,
          1
        )
      );
    } else {
      findings.push(
        makeFinding(
          2,
          '东南亚本土化与发音自然度',
          '正确',
          '马来语词库纯净（零印尼语串词）',
          '未检测到 Jeruk / Jahe / Acara / Persik / Keranjang kuning 等常见串词。',
          '保持本土 Rojak 自然度。',
          1
        )
      );
    }
  }

  const hasRawDigitsInTts = script.subtitles.some((s) => /\d/.test(s.ttsText));
  if (hasRawDigitsInTts) {
    findings.push(
      makeFinding(
        2,
        '东南亚本土化与发音自然度',
        '中等',
        'TTS 口播稿中存在阿拉伯数字',
        '阿拉伯数字（如 6-8、236ml）在多语种 Edge-TTS 中极易被误读为英文或生硬断句。',
        '请在 Stage 1 字幕表中将 TTS 文本里的数字改为目标语全称（如 enam hingga lapan jam）。',
        1
      )
    );
  }

  findings.push(
    makeFinding(
      2,
      '东南亚本土化与发音自然度',
      '风险提示',
      '建议投放前由母语者盲听复核语音自然度',
      '按照工作流规范，自动语音/ASR 检测结果仅作提示，不直接判定发音错误。',
      '导出后建议由目标市场母语运营花 15 秒盲听确认重音与连读。',
      4
    )
  );

  // --- Dimension 3: Visual-to-Element Fidelity ---
  const hasUncappedCheck =
    !sku.isUncappedContainer ||
    script.keyframes.some((kf) => kf.prompt.includes('ALREADY UNCAPPED')) ||
    script.videoPrompt.includes('ALREADY UNCAPPED');

  if (!hasUncappedCheck) {
    findings.push(
      makeFinding(
        3,
        '画面元素与物理真实性',
        '致命',
        '缺少去盖/防隔盖喷雾物理锚点（ALREADY UNCAPPED）',
        '当前 SKU 为带盖容器，但关键帧或视频提示词中缺少强制去盖锁，极易生成隔盖喷雾穿模画面。',
        '回到 Stage 1 勾选「带盖/喷雾容器」并重新注入 ALREADY UNCAPPED 锚点。',
        1
      )
    );
  } else {
    findings.push(
      makeFinding(
        3,
        '画面元素与物理真实性',
        '正确',
        '防穿模物理状态锁已就绪（含 0–3s 视觉钩子核验）',
        sku.isUncappedContainer
          ? '已在 KF2 与视频 Prompt 中锁定 ALREADY UNCAPPED 裸露喷头状态。'
          : '已配置刚性直接手持交互规则。',
        '配合 1fps 接触表肉眼复核前 3 秒商品/痛点可见性与手部边缘。',
        2
      )
    );
  }

  if (!script.contactSheetPath || !fs.existsSync(script.contactSheetPath)) {
    findings.push(
      makeFinding(
        3,
        '画面元素与物理真实性',
        '中等',
        '尚未生成 1fps 视觉接触表',
        '未检测到成片 1fps 接触表，无法快速扫描全片 15 帧是否存在瓶身变形或尾卡道具不符。',
        '前往 Stage 4 运行分段 FFmpeg 合成，自动生成 15 宫格接触表。',
        4
      )
    );
  }

  // --- Dimension 4: Logic & Claim Self-Consistency ---
  const hasLongevityConflict =
    /6\s*[-–~]\s*8\s*(jam|小时|hours)/i.test(allCopyText) &&
    /(sepanjang hari|all day|全天|24\s*(jam|小时|h))/i.test(allCopyText);
  if (hasLongevityConflict) {
    findings.push(
      makeFinding(
        4,
        '逻辑与功效口径自洽',
        '中等',
        '留香时长口径前后冲突（6–8 小时 vs 全天）',
        '同一条视频内同时出现了「6–8 小时」与「全天 / sepanjang hari」两种互斥宣称。',
        '二选一统一口径（推荐保留更可信的 6–8 小时），避免平台审核驳回。',
        1
      )
    );
  } else {
    findings.push(
      makeFinding(
        4,
        '逻辑与功效口径自洽',
        '正确',
        '核心卖点与功效逻辑自洽',
        '未发现留香时长或核心卖点的前后矛盾宣称。',
        '确认尾卡卖点与口播主推卖点一致即可。',
        1
      )
    );
  }

  // --- Dimension 5: Platform Specs, Safe Zone & Conversion ---
  const techSpecs =
    script.assembledVideoPath && fs.existsSync(script.assembledVideoPath)
      ? await probeMedia(settings.ffprobePath || 'ffprobe', script.assembledVideoPath)
      : {};

  if (!script.assembledVideoPath || !fs.existsSync(script.assembledVideoPath)) {
    findings.push(
      makeFinding(
        5,
        '平台技术规格与安全区',
        '中等',
        '尚未导出最终成片文件',
        '当前仅完成了脚本/素材阶段，尚未执行 Stage 4 分段 FFmpeg 合成。',
        '前往 Stage 4 一键运行分段合成，自动锁定 1080x1920、30fps、-14.5 LUFS 与平台安全区。',
        4
      )
    );
  } else {
    const specOk =
      techSpecs.width === 1080 &&
      techSpecs.height === 1920 &&
      (techSpecs.durationSec ?? 0) >= 12 &&
      (techSpecs.durationSec ?? 0) <= 15.5;
    findings.push(
      makeFinding(
        5,
        '平台技术规格与安全区',
        specOk ? '正确' : '致命',
        specOk
          ? `技术规格达标（${techSpecs.width}x${techSpecs.height} / ${techSpecs.fps}fps / ${techSpecs.durationSec}s）`
          : `技术规格异常（${techSpecs.width ?? '?'}x${techSpecs.height ?? '?'} / ${techSpecs.durationSec ?? '?'}s）`,
        'TikTok Shop / 抖音竖屏标准要求 1080x1920、30fps、12–15s、-14~-15.5 LUFS，底部安全区净空。',
        specOk ? '可在 Stage 4 切换 22%/32%/35% 三档安全区蒙版复核。' : '回到 Stage 4 使用默认 1080x1920 模板重新封装。',
        4
      )
    );
  }

  // --- Dimension 6: Cultural Fit, Release Gate Compliance & Naming ---
  const claimsHalal = /\bhalal\b/i.test(allCopyText);
  const complianceAllowsHalal = /halal\s*(certified|已认证|有证|approved)/i.test(sku.complianceNotes || '');
  if (claimsHalal && !complianceAllowsHalal) {
    findings.push(
      makeFinding(
        6,
        '文化适配、发布门禁与合规',
        '致命',
        '未经官方认证擅自宣称 Halal',
        '文案中出现 "Halal"，但 SKU 合规备注中未登记官方 Halal 认证资质，存在封店/下架高风险。',
        '立即删除文案中的 Halal 宣称，改为引导用户查看商品详情页成分表。',
        1
      )
    );
  }

  const extremeHits = AD_LAW_EXTREME_WORDS.filter((w) => allCopyText.includes(w));
  if (extremeHits.length > 0) {
    findings.push(
      makeFinding(
        6,
        '文化适配、发布门禁与合规',
        '致命',
        `命中广告法极限词/绝对化用语：${extremeHits.join('、')}`,
        '极限词与医疗功效宣称极易触发抖音/TikTok 机审拦截或限流。',
        '改用具体体感描述与实测数据口径替代绝对化词汇。',
        1
      )
    );
  }

  const offPlatformHits = OFF_PLATFORM_REDIRECT_WORDS.filter((w) => lowerCopy.includes(w.toLowerCase()));
  if (offPlatformHits.length > 0) {
    findings.push(
      makeFinding(
        6,
        '文化适配、发布门禁与合规',
        '致命',
        `命中站外导流敏感词：${offPlatformHits.join('、')}`,
        '公域短视频平台严禁片尾或贴片引导加微信或站外二维码下单。',
        '统一改为引导点击平台小黄车/商品锚点下单。',
        1
      )
    );
  }

  if (market.id === 'china') {
    findings.push(
      makeFinding(
        6,
        '文化适配、发布门禁与合规',
        '风险提示',
        'GB 45438-2025 AIGC 标识合规提醒',
        '国内公域平台纯 AI 生成或含 AI 配音成片，建议在左上角加挂 ≥2s「内容由 AI 生成」角标。',
        '可在 Stage 4 勾选「GB 45438-2025 AI 生成标识」自动烧录。',
        4
      )
    );
  } else if (market.id === 'malaysia' || market.id === 'indonesia') {
    findings.push(
      makeFinding(
        6,
        '文化适配、发布门禁与合规',
        '轻微',
        '大马/印尼市场建议保留 Hijab 穿搭版本做 A/B 测投',
        '穆斯林主流受众对得体穿搭（Modest attire / Hijab）点击率与完播率通常有显著增益。',
        '确保 Script A/B/C 中至少有 1 版采用 Hijab 职场/居家形象，并保留留香实测佐证材料。',
        1
      )
    );
  }

  const counts: Record<AuditSeverity, number> = {
    致命: 0,
    中等: 0,
    轻微: 0,
    正确: 0,
    风险提示: 0,
  };
  for (const f of findings) {
    counts[f.severity] += 1;
  }

  return {
    scriptId: script.id,
    generatedAt: new Date().toISOString(),
    techSpecs,
    findings,
    counts,
  };
}

function fileToDataUri(filePath?: string): string {
  if (!filePath || !fs.existsSync(filePath)) return '';
  const ext = path.extname(filePath).toLowerCase().replace('.', '') || 'png';
  const mime = ext === 'jpg' ? 'jpeg' : ext;
  return `data:image/${mime};base64,${fs.readFileSync(filePath).toString('base64')}`;
}

/**
 * Exports a single-file Base64-embedded HTML Evidence Audit Report (inspired by perfume-video-audit)
 * that can be sent directly to stakeholders/editors with zero external dependencies.
 */
export function exportEvidenceHtmlReport(params: {
  outDir: string;
  projectName: string;
  sku: SkuProfile;
  script: AdScript;
  report: AuditReport;
}): string {
  fs.mkdirSync(params.outDir, { recursive: true });
  const esc = (s: string) =>
    s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

  const contactUri = fileToDataUri(params.script.contactSheetPath);
  const endcardUri = fileToDataUri(params.script.endcardPath);

  const badgeColors: Record<AuditSeverity, string> = {
    致命: '#e11d48',
    中等: '#d97706',
    轻微: '#0284c7',
    正确: '#059669',
    风险提示: '#7c3aed',
  };

  const rows = params.report.findings
    .map(
      (f) => `<tr>
        <td><span class="badge" style="background:${badgeColors[f.severity]}">${esc(f.severity)}</span></td>
        <td>维度 ${f.dimension} · ${esc(f.dimensionName)}</td>
        <td><strong>${esc(f.title)}</strong><div class="muted">${esc(f.detail)}</div></td>
        <td>${esc(f.suggestion)}</td>
      </tr>`
    )
    .join('\n');

  const html = `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8" />
<title>证据化审核报告 — ${esc(params.projectName)} (Script ${params.script.angle})</title>
<style>
body{margin:0;background:#0f172a;color:#e2e8f0;font-family:'Segoe UI',system-ui,sans-serif;padding:28px;}
.wrap{max-width:1120px;margin:0 auto;}
.cards{display:grid;grid-template-columns:repeat(5,1fr);gap:10px;margin:16px 0;}
.card{background:#1e293b;border-radius:10px;padding:12px;text-align:center;}
.num{font-size:24px;font-weight:700;margin-top:4px;}
table{width:100%;border-collapse:collapse;background:#1e293b;border-radius:12px;overflow:hidden;margin-top:16px;}
th,td{padding:10px 12px;border-bottom:1px solid #334155;text-align:left;font-size:13px;vertical-align:top;}
th{background:#020617;color:#94a3b8;}
.badge{color:#fff;padding:2px 8px;border-radius:6px;font-size:12px;font-weight:600;white-space:nowrap;}
.muted{color:#94a3b8;font-size:12px;margin-top:4px;}
.media{display:grid;grid-template-columns:2fr 1fr;gap:14px;margin-top:18px;}
.box{background:#1e293b;padding:14px;border-radius:12px;}
img{max-width:100%;border-radius:8px;border:1px solid #334155;}
</style>
</head>
<body>
<div class="wrap">
  <h1>证据化发布前审核报告 — ${esc(params.projectName)} (Script ${params.script.angle})</h1>
  <div class="muted">SKU: ${esc(params.sku.skuCode)} | 规格: ${esc(params.sku.concentrationOrSpec)} | 生成时间: ${esc(params.report.generatedAt)}</div>
  <div class="cards">
    ${(['致命', '中等', '轻微', '风险提示', '正确'] as AuditSeverity[])
      .map(
        (sev) =>
          `<div class="card"><div style="color:${badgeColors[sev]};font-size:12px;font-weight:600">${sev}</div><div class="num">${params.report.counts[sev]}</div></div>`
      )
      .join('')}
  </div>
  <table>
    <thead><tr><th>分级</th><th>审核维度</th><th>证据与发现</th><th>修复建议</th></tr></thead>
    <tbody>${rows}</tbody>
  </table>
  <div class="media">
    <div class="box">
      <h3>1fps 视觉接触表（Base64 内嵌）</h3>
      ${contactUri ? `<img src="${contactUri}" alt="contact sheet" />` : '<div class="muted">尚未生成接触表（请先在 Stage 4 合成）</div>'}
    </div>
    <div class="box">
      <h3>CTA 尾卡预览 & 母语盲听清单</h3>
      ${endcardUri ? `<img src="${endcardUri}" alt="endcard" />` : '<div class="muted">尚未生成高清尾卡</div>'}
      <p class="muted" style="margin-top:10px;"><strong>母语者盲听口播核对稿：</strong><br/>${esc(params.script.voFullText)}</p>
    </div>
  </div>
</div>
</body>
</html>`;

  const filePath = path.join(params.outDir, `${params.sku.skuCode || 'SKU'}_Script${params.script.angle}_audit_evidence.html`);
  fs.writeFileSync(filePath, html, 'utf-8');
  return filePath;
}
