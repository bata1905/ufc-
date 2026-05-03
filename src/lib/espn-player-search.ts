const HEADERS: HeadersInit = {
  Accept: "application/json",
  "User-Agent":
    "Mozilla/5.0 (compatible; MatchAnalysis/1.0) AppleWebKit/537.36",
};

type SearchHit = {
  link?: { web?: string };
};

function parseIdFromPlayerUrl(web: string): number | null {
  const m = web.match(/\/id\/(\d+)\//);
  if (!m) return null;
  const n = Number.parseInt(m[1], 10);
  return Number.isFinite(n) ? n : null;
}

/** ESPN site search — ucretsiz, anahtarsiz. */
export async function searchNbaPlayerId(query: string): Promise<number | null> {
  const q = query.trim();
  if (q.length < 2) return null;
  const url = new URL("https://site.web.api.espn.com/apis/search/v2");
  url.searchParams.set("query", q);
  url.searchParams.set("limit", "3");
  url.searchParams.set("type", "player");

  const res = await fetch(url.toString(), { headers: HEADERS, next: { revalidate: 86400 } });
  if (!res.ok) return null;
  const data = (await res.json()) as { results?: Array<{ contents?: SearchHit[] }> };
  const players = data.results?.find((r) => r.contents?.length)?.contents;
  const first = players?.[0];
  const web = first?.link?.web;
  if (!web) return null;
  return parseIdFromPlayerUrl(web);
}
