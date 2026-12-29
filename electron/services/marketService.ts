import fs from 'node:fs';
import path from 'node:path';
import type { MarketPack } from '../../shared/types';

const MARKET_META: Record<string, { name: string; languageCode: string; defaultVoice: string }> = {
  malaysia: { name: 'Malaysia (TikTok Shop MY)', languageCode: 'MY', defaultVoice: 'ms-MY-YasminNeural' },
  indonesia: { name: 'Indonesia (TikTok Shop ID)', languageCode: 'ID', defaultVoice: 'id-ID-GadisNeural' },
  thailand: { name: 'Thailand (TikTok Shop TH)', languageCode: 'TH', defaultVoice: 'th-TH-PremwadeeNeural' },
  china: { name: 'China (抖音 / 视频号)', languageCode: 'ZH', defaultVoice: 'zh-CN-XiaoxiaoNeural' },
  vietnam: { name: 'Vietnam (TikTok Shop VN)', languageCode: 'VN', defaultVoice: 'vi-VN-HoaiMyNeural' },
  philippines: { name: 'Philippines (TikTok Shop PH)', languageCode: 'PH', defaultVoice: 'en-PH-RosaNeural' },
};

function extractSection(markdown: string, headingIndex: number): string {
  const regex = new RegExp(`##\\s+${headingIndex}\\.[^\\n]*\\n([\\s\\S]*?)(?=\\n##\\s+\\d+\\.|$)`);
  const match = markdown.match(regex);
  return match ? match[1].trim() : '';
}

export function parseMarketMarkdown(id: string, filePath: string, rawMarkdown: string): MarketPack {
  const normalizedId = id.toLowerCase();
  const meta = MARKET_META[normalizedId] || {
    name: `${id.charAt(0).toUpperCase()}${id.slice(1)} Market`,
    languageCode: normalizedId.slice(0, 2).toUpperCase(),
    defaultVoice: 'en-US-JennyNeural',
  };

  const titleMatch = rawMarkdown.match(/^#\s+(.+)$/m);
  return {
    id: normalizedId,
    name: titleMatch ? titleMatch[1].trim() : meta.name,
    filePath,
    languageCode: meta.languageCode,
    defaultVoice: meta.defaultVoice,
    rawMarkdown,
    slots: {
      climatePain: extractSection(rawMarkdown, 1),
      microScenes: extractSection(rawMarkdown, 2),
      visualAnchors: extractSection(rawMarkdown, 3),
      slangLexicon: extractSection(rawMarkdown, 4),
      complianceRules: extractSection(rawMarkdown, 5),
      seasonalNodes: extractSection(rawMarkdown, 6),
    },
  };
}

export class MarketService {
  private readonly marketsDir: string;

  constructor(marketsDir: string) {
    this.marketsDir = marketsDir;
    fs.mkdirSync(this.marketsDir, { recursive: true });
  }

  listMarkets(): MarketPack[] {
    if (!fs.existsSync(this.marketsDir)) return [];
    const files = fs.readdirSync(this.marketsDir).filter((f) => f.endsWith('.md')).sort();
    return files.map((file) => {
      const id = path.basename(file, '.md');
      const fullPath = path.join(this.marketsDir, file);
      const raw = fs.readFileSync(fullPath, 'utf-8');
      return parseMarketMarkdown(id, fullPath, raw);
    });
  }

  getMarket(id: string): MarketPack | undefined {
    return this.listMarkets().find((m) => m.id === id.toLowerCase());
  }

  saveMarket(id: string, rawMarkdown: string): MarketPack {
    const safeId = id.toLowerCase().replace(/[^a-z0-9_-]/g, '');
    if (!safeId) throw new Error('Invalid market ID');
    const fullPath = path.join(this.marketsDir, `${safeId}.md`);
    fs.writeFileSync(fullPath, rawMarkdown, 'utf-8');
    return parseMarketMarkdown(safeId, fullPath, rawMarkdown);
  }
}
