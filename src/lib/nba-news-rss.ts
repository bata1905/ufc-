export type NbaNewsItem = {
  title: string;
  url: string;
  publishedAt: string;
  source: string;
};

export type NbaFeedConfig = {
  url: string;
  source: string;
  kind: "atom" | "rss2";
};

/** NBA odakli RSS — kaynaklari degistirmek icin bu listeyi duzenle. */
export const NBA_NEWS_FEEDS: NbaFeedConfig[] = [
  { url: "https://www.espn.com/espn/rss/nba/news", source: "ESPN NBA", kind: "rss2" },
  { url: "https://sports.yahoo.com/nba/rss/", source: "Yahoo Sports NBA", kind: "rss2" },
];

function decodeXmlEntities(text: string): string {
  return text
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_, h) => String.fromCharCode(parseInt(h, 16)));
}

function stripHtml(s: string): string {
  return s.replace(/<[^>]+>/g, "").trim();
}

function parseDateToIso(raw: string): string {
  const t = Date.parse(raw.trim());
  if (Number.isNaN(t)) return new Date(0).toISOString();
  return new Date(t).toISOString();
}

function extractFirstTitle(block: string): string {
  const cdata = block.match(/<title[^>]*>\s*<!\[CDATA\[([\s\S]*?)\]\]>\s*<\/title>/i);
  if (cdata?.[1]) return decodeXmlEntities(stripHtml(cdata[1].trim()));
  const plain = block.match(/<title[^>]*>([^<]*)<\/title>/i);
  return decodeXmlEntities(stripHtml((plain?.[1] ?? "").trim()));
}

function extractAtomAlternateLink(block: string): string {
  const m1 = block.match(/<link[^>]*rel=["']alternate["'][^>]*href=["']([^"']+)["']/i);
  if (m1?.[1]) return m1[1].trim();
  const m2 = block.match(/<link[^>]*href=["']([^"']+)["'][^>]*rel=["']alternate["']/i);
  return (m2?.[1] ?? "").trim();
}

function extractRssLink(block: string): string {
  const guid = block.match(/<guid[^>]*>([^<]*)<\/guid>/i);
  if (guid?.[1]) {
    const g = guid[1].trim();
    if (g.startsWith("http")) return g;
  }
  const m = block.match(/<link>([^<]*)<\/link>/i);
  return (m?.[1] ?? "").trim();
}

export function parseNbaAtomEntries(xml: string, source: string): NbaNewsItem[] {
  const parts = xml.split(/<entry[\s>]/i);
  if (parts.length < 2) return [];
  const out: NbaNewsItem[] = [];
  for (let i = 1; i < parts.length; i += 1) {
    const block = parts[i].split(/<\/entry>/i)[0] ?? "";
    const title = extractFirstTitle(block);
    const url = extractAtomAlternateLink(block);
    const pubM =
      block.match(/<published>([^<]*)<\/published>/i) ||
      block.match(/<updated>([^<]*)<\/updated>/i);
    const publishedAt = pubM?.[1] ? parseDateToIso(pubM[1]) : new Date(0).toISOString();
    if (title && url) out.push({ title, url, publishedAt, source });
  }
  return out;
}

export function parseNbaRss2Items(xml: string, source: string): NbaNewsItem[] {
  const parts = xml.split(/<item[\s>]/i);
  if (parts.length < 2) return [];
  const out: NbaNewsItem[] = [];
  for (let i = 1; i < parts.length; i += 1) {
    const block = parts[i].split(/<\/item>/i)[0] ?? "";
    const title = extractFirstTitle(block);
    let url = extractRssLink(block);
    if (!url.startsWith("http")) {
      const linkM = block.match(/<link[^>]*href=["']([^"']+)["']/i);
      url = (linkM?.[1] ?? url).trim();
    }
    const pubM = block.match(/<pubDate>([^<]*)<\/pubDate>/i);
    const publishedAt = pubM?.[1] ? parseDateToIso(pubM[1]) : new Date(0).toISOString();
    if (title && url.startsWith("http")) out.push({ title, url, publishedAt, source });
  }
  return out;
}

export function mergeAndDedupeNbaNews(items: NbaNewsItem[], limit: number): NbaNewsItem[] {
  const byUrl = new Map<string, NbaNewsItem>();
  for (const it of items) {
    const key = it.url.split("#")[0] ?? it.url;
    if (!byUrl.has(key)) byUrl.set(key, it);
  }
  const list = [...byUrl.values()].sort(
    (a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime()
  );
  return list.slice(0, limit);
}
