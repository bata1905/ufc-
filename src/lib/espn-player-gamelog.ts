/**
 * ESPN common v3 gamelog — son reguler sezon maclari (aylik kategorilerde).
 */

const HEADERS: HeadersInit = {
  Accept: "application/json",
  "User-Agent":
    "Mozilla/5.0 (compatible; MatchAnalysis/1.0) AppleWebKit/537.36",
};

export type Last5Slice = {
  points: number[];
  rebounds: number[];
  assists: number[];
  threesMade: number[];
  gameDates: string[];
};

function parseStatNumber(s: string, takeFirstPart = false): number | null {
  const t = s.trim();
  if (!t) return null;
  if (takeFirstPart && t.includes("-")) {
    const p = Number.parseFloat(t.split("-")[0] ?? "");
    return Number.isFinite(p) ? p : null;
  }
  const n = Number.parseFloat(t);
  return Number.isFinite(n) ? n : null;
}

function indexMap(names: string[]): Record<string, number> {
  const m: Record<string, number> = {};
  names.forEach((n, i) => {
    m[n] = i;
  });
  return m;
}

/**
 * Son `take` mac (tarih desc) — varsayilan NBA sezonu ESPN `season` parametresi (or. 2026 = 2025-26).
 */
export async function fetchLastNGamesStats(
  athleteId: number,
  season: number,
  take = 5
): Promise<Last5Slice | null> {
  const url = `https://site.web.api.espn.com/apis/common/v3/sports/basketball/nba/athletes/${athleteId}/gamelog?season=${season}&seasontype=1`;
  const res = await fetch(url, { headers: HEADERS, next: { revalidate: 3600 } });
  if (!res.ok) return null;
  const j = (await res.json()) as {
    names?: string[];
    events?: Record<string, { gameDate?: string }>;
    seasonTypes?: Array<{
      displayName?: string;
      categories?: Array<{
        type?: string;
        displayName?: string;
        events?: Array<{ eventId: string; stats: string[] }>;
      }>;
    }>;
  };

  const names = j.names ?? [];
  const idx = indexMap(names);
  const pi = idx.points;
  const ri = idx.totalRebounds;
  const ai = idx.assists;
  const threeIdx = names.findIndex((n) => n.includes("threePointFieldGoalsMade"));

  const reg = j.seasonTypes?.find((s) => s.displayName?.includes("Regular Season"));
  if (!reg?.categories) return null;

  type Row = { date: string; pts: number; reb: number; ast: number; tpm: number };
  const rows: Row[] = [];

  for (const cat of reg.categories) {
    if (cat.type !== "event" || !cat.events) continue;
    for (const ev of cat.events) {
      const d = j.events?.[ev.eventId]?.gameDate ?? "";
      if (pi === undefined || !ev.stats?.[pi]) continue;
      const pts = parseStatNumber(ev.stats[pi]);
      if (pts === null) continue;
      const reb = ri !== undefined ? parseStatNumber(ev.stats[ri] ?? "") ?? 0 : 0;
      const ast = ai !== undefined ? parseStatNumber(ev.stats[ai] ?? "") ?? 0 : 0;
      const tpm =
        threeIdx >= 0 ? parseStatNumber(ev.stats[threeIdx] ?? "", true) ?? 0 : 0;
      rows.push({ date: d, pts, reb, ast, tpm });
    }
  }

  rows.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  const pick = rows.slice(0, take);

  return {
    points: pick.map((r) => r.pts),
    rebounds: pick.map((r) => r.reb),
    assists: pick.map((r) => r.ast),
    threesMade: pick.map((r) => r.tpm),
    gameDates: pick.map((r) => r.date),
  };
}

export function currentEspnGamelogSeason(): number {
  const y = new Date().getUTCFullYear();
  const m = new Date().getUTCMonth();
  return m >= 9 ? y + 1 : y;
}
