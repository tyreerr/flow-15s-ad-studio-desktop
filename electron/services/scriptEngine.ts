import crypto from 'node:crypto';
import type { AdScript, AppSettings, MarketPack, ScriptAngle, SkuProfile } from '../../shared/types';

const UNCAPPED_ANCHOR =
  'ALREADY UNCAPPED—clear transparent cap completely removed and resting off to the side on the desk/table beside the props, revealing the bare shiny silver atomizer spray nozzle clearly exposed on top. NO cap on top of the bottle, NO spraying through a cap.';

function uid(): string {
  return crypto.randomUUID().slice(0, 8);
}

/**
 * Builds a deterministic, production-grade 3-script orthogonal batch
 * following every guardrail of flow-15s-fast-ad-studio v2.
 * Used as offline/demo fallback when no LLM API key is configured.
 */
export function buildOfflineOrthogonalScripts(sku: SkuProfile, market: MarketPack): AdScript[] {
  const isMY = market.id === 'malaysia';
  const isZH = market.id === 'china';
  const capLock = sku.isUncappedContainer ? UNCAPPED_ANCHOR : 'Product held naturally in direct hand contact with clean rigid grip, NO clipping.';
  const capBadge = sku.isUncappedContainer ? 'ALREADY UNCAPPED' : 'ANTI-CLIPPING LOCK';
  const productDesc = `${sku.productName} (${sku.concentrationOrSpec || 'signature packaging'}, featuring ${sku.keyNotesOrIngredients || 'signature clean notes'})`;

  const configs: Array<{
    angle: ScriptAngle;
    angleTitle: string;
    persona: string;
    lightingAndCamera: string;
    hookAction: string;
    kfPrompts: [string, string, string, string];
    beats: Array<{ timeRange: string; startSec: number; durationSec: number; actionSummary: string; foleyAudio: string }>;
    subtitles: Array<{ startSec: number; endSec: number; text: string; ttsText: string; style: 'main' | 'eyebrow' }>;
  }> = [
    {
      angle: 'A',
      angleTitle: isZH ? 'A：本土微场景 / 职场急救' : 'A: Local Micro-Scene / Workplace',
      persona: isMY ? 'Malaysian Hijab office commuter (modest pastel blouse)' : isZH ? '写字楼午休通勤白领' : 'Local urban office commuter',
      lightingAndCamera: 'Cool-bright indoor office natural window daylight, handheld smartphone 9:16 vlog',
      hookAction: isMY ? 'Post-Mamak lunch smell & sweat sniff frown before elevator' : isZH ? '午休吃完饭回写字楼电梯前皱眉闻衣领' : 'Post-lunch odor sniff frown entering office aircond',
      kfPrompts: [
        `9:16 vertical candid smartphone frame, ${isMY ? 'Malaysian Hijab office woman in modest pastel blouse' : 'urban commuter'} standing near frosted glass office door holding iced drink, slight frown sniffing collar after humid lunch heat, natural office daylight, unpolished real-life vlog aesthetic. 1 clean SKU ref image hygiene.`,
        `9:16 vertical close-up handheld frame on bright office desk, hand lifting ${productDesc}. ${capLock} Clean natural daylight, fine mist ready, sharp product geometry, NO garbled text.`,
        `9:16 vertical real-life reaction shot, ${isMY ? 'Malaysian Hijab woman' : 'commuter'} smiling with instant relief as soft fine mist settles on collar/tudung, colleague nodding approvingly in soft background, crisp daylight.`,
        `9:16 vertical clean tabletop hero shot of ${productDesc} resting neatly on bright matte stone desk with subtle ${sku.keyNotesOrIngredients || 'botanical'} accent props in upper 60% of frame. Bottom 35% of frame (y > 1248 at 1080x1920) completely empty clean surface for TikTok Shop subtitles and CTA.`,
      ],
      beats: [
        { timeRange: '0-2.5s', startSec: 0, durationSec: 2.5, actionSummary: 'Sniffing collar with annoyed frown after humid lunch heat entering cold office', foleyAudio: 'Subtle office door click + fabric rustle' },
        { timeRange: '2.5-6.5s', startSec: 2.5, durationSec: 4.0, actionSummary: `Grabbing ${sku.productName} (${sku.isUncappedContainer ? 'bare exposed nozzle, already uncapped' : 'clean grip'}) and spraying two crisp bursts`, foleyAudio: 'Two sharp crisp atomizer spray pssht-pssht bursts' },
        { timeRange: '6.5-11s', startSec: 6.5, durationSec: 4.5, actionSummary: 'Relaxed smile, gentle hand wave feeling fresh scent, walking confidently into office', foleyAudio: 'Soft airy exhale + natural upbeat footsteps' },
        { timeRange: '11-15s', startSec: 11.0, durationSec: 4.0, actionSummary: 'Steady push-in on clean tabletop packshot with bottom 35% empty for CTA overlay', foleyAudio: 'Warm clean ambient room bed' },
      ],
      subtitles: isMY
        ? [
            { startSec: 0.0, endSec: 2.5, text: 'Lepas makan mamak baju bau asap?', ttsText: 'Lepas makan mamak, baju bau asap dan peluh?', style: 'main' },
            { startSec: 2.5, endSec: 6.5, text: 'Sembur dua kali, terus wangi lembut!', ttsText: 'Sembur dua kali saja, terus wangi lembut dan tak pening kepala.', style: 'main' },
            { startSec: 6.5, endSec: 11.0, text: 'Confirm tahan 6–8 jam masuk aircond', ttsText: 'Confirm tahan enam hingga lapan jam, bau fresh macam baru mandi.', style: 'main' },
            { startSec: 11.0, endSec: 14.8, text: 'Kena try! Klik beg kuning sekarang', ttsText: 'Memang kena try, klik beg kuning sekarang.', style: 'main' },
          ]
        : isZH
          ? [
              { startSec: 0.0, endSec: 2.5, text: '午休吃完饭满身油烟味太尴尬？', ttsText: '午休吃完饭满身油烟味太尴尬？', style: 'main' },
              { startSec: 2.5, endSec: 6.5, text: '进电梯前轻轻两喷，清爽不呛鼻', ttsText: '进电梯前轻轻两喷，清透细腻完全不呛鼻。', style: 'main' },
              { startSec: 6.5, endSec: 11.0, text: '自带干净伪体香，留香六到八小时', ttsText: '自带干净伪体香，留香六到八小时。', style: 'main' },
              { startSec: 11.0, endSec: 14.8, text: '左下角小黄车直接拍！', ttsText: '左下角小黄车直接拍。', style: 'main' },
            ]
          : [
              { startSec: 0.0, endSec: 2.5, text: 'Post-lunch heat & odor ruining your mood?', ttsText: 'Post lunch heat and odor ruining your mood?', style: 'main' },
              { startSec: 2.5, endSec: 6.5, text: 'Two quick sprays—instant clean freshness!', ttsText: 'Two quick sprays for instant clean freshness.', style: 'main' },
              { startSec: 6.5, endSec: 11.0, text: 'Soft, non-headache scent lasting 6–8 hours', ttsText: 'Soft scent lasting six to eight hours.', style: 'main' },
              { startSec: 11.0, endSec: 14.8, text: 'Tap the yellow basket to try now!', ttsText: 'Tap the yellow basket to try now.', style: 'main' },
            ],
    },
    {
      angle: 'B',
      angleTitle: isZH ? 'B：车内 / 通勤 10 秒急救' : 'B: On-the-Go / Contrast Quick Fix',
      persona: isMY ? 'Busy Grab passenger / young commuter checking watch in car' : isZH ? '赶见客户的网约车通勤族' : 'Busy commuter inside car before meeting',
      lightingAndCamera: 'Warm backlit car window handheld smartphone 9:16 shot, brisk kinetic energy',
      hookAction: 'Checking watch in sunlit car passenger seat, grabbing product out of tote bag immediately',
      kfPrompts: [
        `9:16 vertical authentic smartphone shot inside a bright passenger car seat, commuter glancing at wristwatch with slight rush before stepping out into tropical sunlight, tote bag open on lap, real-time vlog look.`,
        `9:16 vertical close-up inside car cabin, hand pulling ${productDesc} from tote bag and holding near wrist/collar. ${capLock} Crisp natural backlit sunlight highlighting fine mist spray.`,
        `9:16 vertical candid shot stepping out of car door refreshed and confident, sunlight catching clean fabric, relaxed bright smile, zero slow motion.`,
        `9:16 vertical clean minimalist tabletop flat-lay of ${productDesc} positioned in upper 60% of frame with crisp natural sunlight shadow. Bottom 35% completely clean empty surface for TikTok Shop UI and CTA.`,
      ],
      beats: [
        { timeRange: '0-2.5s', startSec: 0, durationSec: 2.5, actionSummary: 'Checking watch anxiously inside sunlit car passenger seat, unzipping tote bag fast', foleyAudio: 'Crisp bag zipper pull + soft car cabin ambience' },
        { timeRange: '2.5-6.5s', startSec: 2.5, durationSec: 4.0, actionSummary: `Quick 2-burst mist application with ${sku.productName} (${sku.isUncappedContainer ? 'already uncapped bare nozzle' : 'direct single-hand grip'})`, foleyAudio: 'Double crisp spray bursts' },
        { timeRange: '6.5-11s', startSec: 6.5, durationSec: 4.5, actionSummary: 'Confident smile checking mirror, opening car door stepping out fresh', foleyAudio: 'Car door latch click + upbeat light footsteps' },
        { timeRange: '11-15s', startSec: 11.0, durationSec: 4.0, actionSummary: 'Steady push-in on clean packshot hero frame, bottom 35% clear', foleyAudio: 'Warm clean ambient bed' },
      ],
      subtitles: isMY
        ? [
            { startSec: 0.0, endSec: 2.5, text: 'Turun Grab panas terik nak jumpa client?', ttsText: 'Turun Grab panas terik nak jumpa client?', style: 'main' },
            { startSec: 2.5, endSec: 6.5, text: '10 saat急救！Sembur cepat terus fresh', ttsText: 'Sepuluh saat saja, sembur cepat terus rasa fresh.', style: 'main' },
            { startSec: 6.5, endSec: 11.0, text: 'Tak melekit, wangi lembut memang padu', ttsText: 'Tak melekit, wangi lembut memang padu dan mesra kulit.', style: 'main' },
            { startSec: 11.0, endSec: 14.8, text: 'Jimat berbaloi—klik beg kuning!', ttsText: 'Jimat berbaloi, klik beg kuning sekarang.', style: 'main' },
          ]
        : isZH
          ? [
              { startSec: 0.0, endSec: 2.5, text: '下车见客户前满身闷汗来不及？', ttsText: '下车见客户前满身闷汗来不及？', style: 'main' },
              { startSec: 2.5, endSec: 6.5, text: '车内十秒急救，一喷瞬间清爽', ttsText: '车内十秒急救，一喷瞬间清爽不黏腻。', style: 'main' },
              { startSec: 6.5, endSec: 11.0, text: '清爽干净像刚洗完澡一样好闻', ttsText: '清爽干净像刚洗完澡一样好闻。', style: 'main' },
              { startSec: 11.0, endSec: 14.8, text: '点击下方小黄车趁活动入手！', ttsText: '点击下方小黄车趁活动入手。', style: 'main' },
            ]
          : [
              { startSec: 0.0, endSec: 2.5, text: 'Stepping out of your ride in humid heat?', ttsText: 'Stepping out of your ride in humid heat?', style: 'main' },
              { startSec: 2.5, endSec: 6.5, text: '10-second car rescue—zero sticky feel', ttsText: 'Ten second car rescue with zero sticky feel.', style: 'main' },
              { startSec: 6.5, endSec: 11.0, text: 'Clean just-showered vibe all afternoon', ttsText: 'Clean just showered vibe all afternoon.', style: 'main' },
              { startSec: 11.0, endSec: 14.8, text: 'Grab yours via the yellow basket!', ttsText: 'Grab yours via the yellow basket.', style: 'main' },
            ],
    },
    {
      angle: 'C',
      angleTitle: isZH ? 'C：反直觉评测 / 成分党实测' : 'C: Anti-Predictability / Skeptic Test',
      persona: isMY ? 'Picky scent-sensitive reviewer at bright apartment desk' : isZH ? '挑剔的敏感受众实测博主' : 'Skeptical detail-oriented reviewer',
      lightingAndCamera: 'Clean bright overhead-to-45-degree macro smartphone shot, crisp natural daylight',
      hookAction: 'Decisively pushing an overly harsh generic bottle aside, pulling featured SKU to center',
      kfPrompts: [
        `9:16 vertical bright daylight tabletop smartphone shot, hand decisively pushing away an unbranded dark harsh bottle out of frame, shaking head slightly, clean natural apartment window lighting.`,
        `9:16 vertical crisp macro frame bringing ${productDesc} center stage. ${capLock} Clean hand pressing nozzle into sunlit air showing ultra-fine cloud mist, sharp focus on product texture.`,
        `9:16 vertical close-up proof shot showing clean dry skin/fabric test with zero oily residue and genuine surprised nod from reviewer, real-time speed, authentic handheld feel.`,
        `9:16 vertical clean editorial-free natural daylight tabletop frame of ${productDesc} in upper 60% of frame beside subtle ${sku.keyNotesOrIngredients || 'natural'} accents. Bottom 35% completely empty for TikTok CTA.`,
      ],
      beats: [
        { timeRange: '0-2.5s', startSec: 0, durationSec: 2.5, actionSummary: 'Pushing harsh heavy bottle decisively out of frame on bright tabletop', foleyAudio: 'Firm bottle slide on table + tap' },
        { timeRange: '2.5-6.5s', startSec: 2.5, durationSec: 4.0, actionSummary: `Macro press test of ${sku.productName} (${sku.isUncappedContainer ? 'bare exposed silver nozzle, cap resting aside' : 'clean hand press'}) showing ultra-fine mist in daylight`, foleyAudio: 'Crisp high-definition spray mist burst' },
        { timeRange: '6.5-11s', startSec: 6.5, durationSec: 4.5, actionSummary: 'Close-up wrist/fabric check proving non-sticky lightweight finish + approving nod', foleyAudio: 'Light finger tap + natural room ambience' },
        { timeRange: '11-15s', startSec: 11.0, durationSec: 4.0, actionSummary: 'Clean steady push-in on product hero frame with bottom 35% clear', foleyAudio: 'Warm clean ambient bed' },
      ],
      subtitles: isMY
        ? [
            { startSec: 0.0, endSec: 2.5, text: 'Stop guna bau kuat yang buat pening!', ttsText: 'Stop guna bau kuat yang buat pening kepala!', style: 'main' },
            { startSec: 2.5, endSec: 6.5, text: 'Tengok kabus halus dia—ringan & lembut', ttsText: 'Tengok kabus halus dia, sangat ringan dan wangi lembut.', style: 'main' },
            { startSec: 6.5, endSec: 11.0, text: 'Confirm repeat! Bau bersih tak menyengat', ttsText: 'Confirm repeat, bau bersih dan tak menyengat langsung.', style: 'main' },
            { startSec: 11.0, endSec: 14.8, text: 'Tekan beg kuning sebelum habis stok!', ttsText: 'Tekan beg kuning sekarang sebelum habis stok.', style: 'main' },
          ]
        : isZH
          ? [
              { startSec: 0.0, endSec: 2.5, text: '别再买那种一喷就呛鼻头晕的浓香了！', ttsText: '别再买那种一喷就呛鼻头晕的浓香了！', style: 'main' },
              { startSec: 2.5, endSec: 6.5, text: '看这细腻水雾，轻盈通透零负担', ttsText: '看这细腻水雾，轻盈通透零负担。', style: 'main' },
              { startSec: 6.5, endSec: 11.0, text: '实测不黏腻，日常通勤闭眼入', ttsText: '实测不黏腻，日常通勤闭眼入。', style: 'main' },
              { startSec: 11.0, endSec: 14.8, text: '小黄车现货直发，赶紧试试！', ttsText: '小黄车现货直发，赶紧试试。', style: 'main' },
            ]
          : [
              { startSec: 0.0, endSec: 2.5, text: 'Stop using harsh scents that cause headaches!', ttsText: 'Stop using harsh scents that cause headaches!', style: 'main' },
              { startSec: 2.5, endSec: 6.5, text: 'Look at that ultra-fine cloud mist', ttsText: 'Look at that ultra fine cloud mist.', style: 'main' },
              { startSec: 6.5, endSec: 11.0, text: 'Zero sticky residue—effortless daily staple', ttsText: 'Zero sticky residue, effortless daily staple.', style: 'main' },
              { startSec: 11.0, endSec: 14.8, text: 'Tap the yellow basket before it sells out!', ttsText: 'Tap the yellow basket before it sells out.', style: 'main' },
            ],
    },
  ];

  const isTrackB = (sku.aestheticTrack || 'track-b-ugc') === 'track-b-ugc';
  const styleLock = isTrackB
    ? '9:16 vertical authentic handheld smartphone video (Track B Anti-Polished UGC), unpolished real-life vlog aesthetic, slight off-axis phone framing, natural cluttered foreground, imperfect real window daylight, NO 35mm film grain, NO cinematic gloss, strictly real-time normal speed, NO slow motion, NO subtitles, NO watermarks.'
    : '9:16 vertical refined commercial macro video (Track A Polished Editorial), crisp balanced studio-natural daylight, subtle controlled handheld motion, strictly real-time normal speed, NO slow motion, NO subtitles, NO watermarks.';

  return configs.map((cfg) => {
    const videoPrompt = [
      `[GLOBAL STYLE & SPEED LOCK — ${isTrackB ? 'TRACK B: ANTI-POLISHED UGC' : 'TRACK A: POLISHED COMMERCIAL'}]`,
      styleLock,
      '',
      '[SUBJECT GEOMETRY & STATE ANCHOR - STRICT CONSISTENCY]',
      `The featured product MUST remain identical across all shots: ${productDesc}. ${capLock} STRICTLY NOT morphing packaging, NO garbled label text, NO closed-cap spraying.`,
      '',
      '[TIMELINE HARD-CUT BEATS - 15 SECONDS TOTAL (GEN -> EDIT KEEP DECOUPLED)]',
      ...cfg.beats.map((b, i) => {
        const genTag = i === 0 ? 'Gen: 4-6s -> Edit Keep: 1.5-2.5s [Real-Shot Anchor]' : 'Gen: 5-8s -> Edit Keep: 2.0-4.0s';
        return `- [${b.timeRange} | ${genTag}] ${i === 0 ? 'From' : 'HARD CUT to'} Keyframe ${i + 1}: ${b.actionSummary}. Audio: ${b.foleyAudio}.`;
      }),
    ].join('\n');

    return {
      id: `script-${cfg.angle.toLowerCase()}-${uid()}`,
      angle: cfg.angle,
      angleTitle: cfg.angle === 'C' ? `${cfg.angleTitle}（白纸野生轨）` : cfg.angleTitle,
      aestheticTrack: sku.aestheticTrack || 'track-b-ugc',
      persona: cfg.persona,
      lightingAndCamera: cfg.lightingAndCamera,
      hookAction: cfg.hookAction,
      keyframes: cfg.kfPrompts.map((prompt, idx) => ({
        index: (idx + 1) as 1 | 2 | 3 | 4,
        label: idx === 0 ? 'KF1 冲突钩子' : idx === 1 ? 'KF2 核心使用' : idx === 2 ? 'KF3 实证反应' : 'KF4 留白尾卡',
        timeRange: cfg.beats[idx].timeRange,
        prompt,
        physicalLockBadge: idx === 1 ? capBadge : idx === 3 ? 'BOTTOM 35% CLEAR' : '1 CLEAN SKU REF',
        realShotAnchor: idx === 0 || idx === 2,
        status: 'pending',
      })),
      videoPrompt,
      beats: cfg.beats.map((b, idx) => ({
        index: (idx + 1) as 1 | 2 | 3 | 4,
        ...b,
        genDurationRange: idx === 0 ? 'Gen: 4-6s' : 'Gen: 5-8s',
        editKeepRange: idx === 0 ? 'Keep: 1.5-2.5s' : idx === 3 ? 'Keep: 2.5-4.0s' : 'Keep: 2.0-3.5s',
        realShotAnchor: idx === 0 || idx === 2,
        status: 'pending',
      })),
      subtitles: cfg.subtitles.map((s) => ({ id: `sub-${uid()}`, ...s })),
      voFullText: cfg.subtitles.map((s) => s.ttsText).join(' '),
      voiceName: market.defaultVoice,
    };
  });
}

function buildLlmPrompt(sku: SkuProfile, market: MarketPack): string {
  return `You are the Stage 1 Multi-Script Anti-Homogenization Engine for flow-15s-fast-ad-studio v2.
Generate 3 orthogonal 15-second vertical (9:16) e-commerce short video scripts (Angles A, B, C) strictly as a JSON array of 3 objects.

[SKU PROFILE]
- SKU Code: ${sku.skuCode}
- Product Name: ${sku.productName}
- Category: ${sku.category}
- Concentration / Spec: ${sku.concentrationOrSpec}
- Key Notes / Ingredients: ${sku.keyNotesOrIngredients}
- Selling Points: ${sku.sellingPoints}
- Compliance Notes: ${sku.complianceNotes}
- Sealed/Capped Container requiring ALREADY UNCAPPED lock: ${sku.isUncappedContainer ? 'YES' : 'NO'}

[TARGET MARKET CULTURE PACK: ${market.name}]
${market.rawMarkdown}

[HARD RULES]
1. Diverge A/B/C on at least 2 of: Persona, Lighting/Setting, 0-2.5s Hook Action.
2. Start at 0s mid-conflict; progress every 2-3s.
3. For each script, produce 4 keyframes (9:16): KF4 MUST reserve the bottom 35% (y > 1248 at 1080x1920) as clean empty surface.
4. If Sealed/Capped Container is YES, explicitly include "${UNCAPPED_ANCHOR}" in Keyframe 2 prompt and in the videoPrompt.
5. Video prompt MUST use 4 beats: 0-2.5s, 2.5-6.5s, 6.5-11s, 11-15s with real-time normal speed, NO slow motion.
6. In subtitles[].ttsText, spell out all numbers in the target language (e.g. "enam hingga lapan jam") and strictly avoid Indonesian bleed words for Malaysia (no Jeruk/Jahe/Acara/Persik).

Return ONLY valid JSON matching this schema:
[
  {
    "angle": "A",
    "angleTitle": "string",
    "persona": "string",
    "lightingAndCamera": "string",
    "hookAction": "string",
    "keyframes": [
      { "index": 1, "label": "KF1 ...", "timeRange": "0-2.5s", "prompt": "string", "physicalLockBadge": "string" }
    ],
    "videoPrompt": "string",
    "beats": [
      { "index": 1, "timeRange": "0-2.5s", "startSec": 0, "durationSec": 2.5, "actionSummary": "string", "foleyAudio": "string" }
    ],
    "subtitles": [
      { "startSec": 0, "endSec": 2.5, "text": "string", "ttsText": "string", "style": "main" }
    ]
  }
]`;
}

export async function generateOrthogonalScripts(
  sku: SkuProfile,
  market: MarketPack,
  settings: AppSettings
): Promise<{ scripts: AdScript[]; usedFallback: boolean; providerNote: string }> {
  if (!settings.llmApiKey?.trim()) {
    return {
      scripts: buildOfflineOrthogonalScripts(sku, market),
      usedFallback: true,
      providerNote: '未配置 LLM API Key，已使用内置高标准离线模板生成 3 套正交脚本（可在“设置”中填入 Gemini / OpenAI / DeepSeek Key 启用实时大模型生成）。',
    };
  }

  const prompt = buildLlmPrompt(sku, market);

  try {
    let rawText = '';
    if (settings.llmProvider === 'gemini') {
      const base = (settings.llmBaseUrl || 'https://generativelanguage.googleapis.com/v1beta').replace(/\/$/, '');
      const model = settings.llmModel || 'gemini-2.5-flash';
      const url = `${base}/models/${model}:generateContent?key=${encodeURIComponent(settings.llmApiKey.trim())}`;
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { responseMimeType: 'application/json', temperature: 0.7 },
        }),
      });
      if (!res.ok) throw new Error(`Gemini API HTTP ${res.status}: ${await res.text()}`);
      const json = (await res.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      };
      rawText = json.candidates?.[0]?.content?.parts?.[0]?.text || '';
    } else {
      const base = (settings.llmBaseUrl || 'https://api.openai.com/v1').replace(/\/$/, '');
      const res = await fetch(`${base}/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${settings.llmApiKey.trim()}`,
        },
        body: JSON.stringify({
          model: settings.llmModel || 'gpt-4o-mini',
          temperature: 0.7,
          messages: [
            { role: 'system', content: 'Return ONLY a valid JSON array with no markdown fences.' },
            { role: 'user', content: prompt },
          ],
        }),
      });
      if (!res.ok) throw new Error(`LLM API HTTP ${res.status}: ${await res.text()}`);
      const json = (await res.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
      };
      rawText = json.choices?.[0]?.message?.content || '';
    }

    const cleaned = rawText.replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
    const parsed = JSON.parse(cleaned) as Array<Partial<AdScript>>;
    if (!Array.isArray(parsed) || parsed.length === 0) {
      throw new Error('LLM returned empty script array');
    }

    const scripts: AdScript[] = parsed.slice(0, 3).map((item, i) => {
      const angle = (['A', 'B', 'C'][i] || 'A') as ScriptAngle;
      const subtitles = (item.subtitles || []).map((s) => ({
        id: `sub-${uid()}`,
        startSec: Number(s.startSec ?? 0),
        endSec: Number(s.endSec ?? 3),
        text: String(s.text ?? ''),
        ttsText: String(s.ttsText ?? s.text ?? ''),
        style: (s.style === 'eyebrow' ? 'eyebrow' : 'main') as 'main' | 'eyebrow',
      }));
      return {
        id: `script-${angle.toLowerCase()}-${uid()}`,
        angle,
        angleTitle: item.angleTitle || `Script ${angle}`,
        persona: item.persona || '',
        lightingAndCamera: item.lightingAndCamera || '',
        hookAction: item.hookAction || '',
        keyframes: (item.keyframes || []).slice(0, 4).map((kf, idx) => ({
          index: (idx + 1) as 1 | 2 | 3 | 4,
          label: kf.label || `KF${idx + 1}`,
          timeRange: kf.timeRange || ['0-2.5s', '2.5-6.5s', '6.5-11s', '11-15s'][idx],
          prompt: kf.prompt || '',
          physicalLockBadge: kf.physicalLockBadge,
          status: 'pending',
        })),
        videoPrompt: item.videoPrompt || '',
        beats: (item.beats || []).slice(0, 4).map((b, idx) => ({
          index: (idx + 1) as 1 | 2 | 3 | 4,
          timeRange: b.timeRange || ['0-2.5s', '2.5-6.5s', '6.5-11s', '11-15s'][idx],
          startSec: Number(b.startSec ?? [0, 2.5, 6.5, 11][idx]),
          durationSec: Number(b.durationSec ?? [2.5, 4, 4.5, 4][idx]),
          actionSummary: b.actionSummary || '',
          foleyAudio: b.foleyAudio || '',
          status: 'pending',
        })),
        subtitles,
        voFullText: subtitles.map((s) => s.ttsText).join(' '),
        voiceName: market.defaultVoice,
      };
    });

    return {
      scripts,
      usedFallback: false,
      providerNote: `已通过 ${settings.llmProvider} (${settings.llmModel}) 生成 ${scripts.length} 套正交脚本。`,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return {
      scripts: buildOfflineOrthogonalScripts(sku, market),
      usedFallback: true,
      providerNote: `大模型调用失败（${message}），已自动降级为内置高标准离线模板生成 3 套脚本。`,
    };
  }
}

/**
 * Generates a targeted dual-image conditioning prompt to replace only 1 defective beat
 * (per SKILL.md Stage 3 & Gotchas: never re-roll all 15s for one clipped beat).
 */
export function buildSingleBeatReplacementPrompt(
  sku: SkuProfile,
  beatIndex: 1 | 2 | 3 | 4,
  defectReason: string
): string {
  const capLock = sku.isUncappedContainer ? UNCAPPED_ANCHOR : 'Direct clean rigid hand contact, zero clipping.';
  return [
    `[SINGLE-BEAT DUAL-IMAGE REPLACEMENT — BEAT ${beatIndex}]`,
    `Defect to fix: ${defectReason || 'hand/cap clipping or motion drift'}.`,
    `Conditioning inputs: Image 1 = character & environment reference frame; Image 2 = exact product physical-state reference (${sku.productName}).`,
    `[PHYSICS & STATE LOCK]`,
    `${capLock} Strictly real-time normal speed, NO slow motion, NO morphing, NO subtitles.`,
    `[TARGET DURATION] 3.5–4.0s single clean action matching surrounding daylight and handheld smartphone vlog grain.`,
  ].join('\n');
}
