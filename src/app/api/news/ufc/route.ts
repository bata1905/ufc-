import { NextResponse } from "next/server";
import {
  mergeAndDedupeNews,
  parseAtomEntries,
  parseRss2Items,
  UFC_NEWS_FEEDS,
  type UfcNewsItem,
} from "@/lib/ufc-news-rss";

export const revalidate = 600;

async function fetchFeedText(url: string): Promise<string | null> {
  const ac = new AbortController();
  const timer = setTimeout(() => ac.abort(), 12_000);
  try {
    const res = await fetch(url, {
      headers: {
        Accept: "application/rss+xml, application/atom+xml, application/xml, text/xml, */*",
        "User-Agent": "BataBet-UFC-News/1.0 (+https://vercel.app)",
      },
      signal: ac.signal,
      next: { revalidate: 600 },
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
  const all: UfcNewsItem[] = [];

  for (const feed of UFC_NEWS_FEEDS) {
    const xml = await fetchFeedText(feed.url);
    if (!xml) continue;
    const parsed =
      feed.kind === "atom" ? parseAtomEntries(xml, feed.source) : parseRss2Items(xml, feed.source);
    all.push(...parsed);
  }

  const items = mergeAndDedupeNews(all, 28);

  return NextResponse.json({
    ok: true,
    updatedAt: new Date().toISOString(),
    items,
    feedsTried: UFC_NEWS_FEEDS.length,
  });
}
