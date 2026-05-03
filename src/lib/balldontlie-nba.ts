const BDL_BASE = "https://api.balldontlie.io/v1";

export type BdlTeam = {
  id: number;
  conference: string;
  division: string;
  city: string;
  name: string;
  full_name: string;
  abbreviation: string;
};

export type BdlPlayer = {
  id: number;
  first_name: string;
  last_name: string;
  position: string;
  height: string | null;
  weight: string | null;
  jersey_number: string | null;
};

export type BdlStandingRow = {
  team: BdlTeam;
  wins: number;
  losses: number;
  conference_record: string;
  home_record: string;
  road_record: string;
};

type BdlListMeta = {
  next_cursor?: number;
  per_page?: number;
};

async function bdlGetJson<T>(
  apiKey: string,
  path: string,
  search: URLSearchParams
): Promise<{ ok: true; data: T; status: number } | { ok: false; status: number; body: string }> {
  const qs = search.toString();
  const url = qs ? `${BDL_BASE}${path}?${qs}` : `${BDL_BASE}${path}`;
  const res = await fetch(url, {
    headers: { Authorization: apiKey },
    next: { revalidate: 300 },
  });
  const text = await res.text();
  if (!res.ok) {
    return { ok: false, status: res.status, body: text.slice(0, 500) };
  }
  try {
    return { ok: true, data: JSON.parse(text) as T, status: res.status };
  } catch {
    return { ok: false, status: res.status, body: "invalid json" };
  }
}

export async function fetchBdlTeams(apiKey: string): Promise<BdlTeam[]> {
  const search = new URLSearchParams();
  const r = await bdlGetJson<{ data: BdlTeam[] }>(apiKey, "/teams", search);
  if (!r.ok) return [];
  return r.data.data ?? [];
}

export async function fetchBdlStandings(
  apiKey: string,
  season: number
): Promise<{ rows: BdlStandingRow[] } | { error: string; status: number }> {
  const search = new URLSearchParams();
  search.set("season", String(season));
  const r = await bdlGetJson<{ data: BdlStandingRow[] }>(apiKey, "/standings", search);
  if (!r.ok) {
    return { error: r.body, status: r.status };
  }
  return { rows: r.data.data ?? [] };
}

export async function fetchBdlRoster(apiKey: string, teamId: number): Promise<BdlPlayer[]> {
  const out: BdlPlayer[] = [];
  let cursor: number | undefined;

  for (let page = 0; page < 8; page += 1) {
    const search = new URLSearchParams();
    search.append("team_ids[]", String(teamId));
    search.set("per_page", "100");
    if (cursor !== undefined) search.set("cursor", String(cursor));

    const r = await bdlGetJson<{ data: BdlPlayer[]; meta?: BdlListMeta }>(
      apiKey,
      "/players",
      search
    );
    if (!r.ok) break;
    const chunk = r.data.data ?? [];
    out.push(...chunk);
    const next = r.data.meta?.next_cursor;
    if (next === undefined || next === null) break;
    cursor = next;
  }

  return out;
}

export function currentBdlSeasonYear(now = new Date()): number {
  const y = now.getUTCFullYear();
  const m = now.getUTCMonth();
  // NBA season spans Jul–Jun; season label is start calendar year (e.g. May 2026 -> 2025 season).
  return m >= 6 ? y : y - 1;
}
