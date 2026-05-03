import { NextResponse } from "next/server";
import {
  mergeAndDedupeNbaNews,
  NBA_NEWS_FEEDS,
  parseNbaAtomEntries,
  parseNbaRss2Items,
  type NbaNewsItem,
} from "@/lib/nba-news-rss";

export const revalidate = 300;

async function fetchFeedText(url: string): Promise<string | null> {
  const ac = new AbortController();
  const timer = setTimeout(() => ac.abort(), 12_000);
  try {
    const res = await fetch(url, {
      headers: {
        Accept: "application/rss+xml, application/atom+xml, application/xml, text/xml, */*",
        "User-Agent": "BataBet-NBA-News/1.0 (+https://vercel.app)",
      },
      signal: ac.signal,
      next: { revalidate: 300 },
    });
    if (!res.ok) return null;
    return await res.text();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function GET() {
  const all: NbaNewsItem[] = [];

  for (const feed of NBA_NEWS_FEEDS) {
    const xml = await fetchFeedText(feed.url);
    if (!xml) continue;
    const parsed =
      feed.kind === "atom"
        ? parseNbaAtomEntries(xml, feed.source)
        : parseNbaRss2Items(xml, feed.source);
    all.push(...parsed);
  }

  const items = mergeAndDedupeNbaNews(all, 32);

  return NextResponse.json({
    ok: true,
    updatedAt: new Date().toISOString(),
    items,
    feedsTried: NBA_NEWS_FEEDS.length,
  });
}
