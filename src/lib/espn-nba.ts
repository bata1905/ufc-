/**
 * ESPN public site API — anahtar gerekmez; sadece NBA hub icin.
 * Resmi degildir; ESPN degisiklik yaparsa kirik gelebilir.
 */

const ESPN_HEADERS: HeadersInit = {
  Accept: "application/json",
  "User-Agent":
    "Mozilla/5.0 (compatible; MatchAnalysis/1.0; +https://github.com) AppleWebKit/537.36",
};

export type EspnTeamRow = {
  id: number;
  conference: string;
  division: string;
  city: string;
  name: string;
  full_name: string;
  abbreviation: string;
  wins: number | null;
  losses: number | null;
};

export type EspnPlayerRow = {
  id: number;
  first_name: string;
  last_name: string;
  position: string;
  height: string | null;
  weight: string | null;
  jersey_number: string | null;
};

function num(v: unknown): number | null {
  if (typeof v === "number" && Number.isFinite(v)) return v;
  if (typeof v === "string" && v.trim() !== "") {
    const n = Number(v);
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

function asRecord(v: unknown): Record<string, unknown> {
  return v && typeof v === "object" ? (v as Record<string, unknown>) : {};
}

async function espnJson<T>(url: string): Promise<{ ok: true; data: T } | { ok: false; status: number; text: string }> {
  const res = await fetch(url, { headers: ESPN_HEADERS, next: { revalidate: 300 } });
  const text = await res.text();
  if (!res.ok) return { ok: false, status: res.status, text: text.slice(0, 400) };
  try {
    return { ok: true, data: JSON.parse(text) as T };
  } catch {
    return { ok: false, status: res.status, text: "json parse error" };
  }
}

function statValue(stats: unknown[], name: string): number | null {
  if (!Array.isArray(stats)) return null;
  for (const s of stats) {
    const r = asRecord(s);
    if (r.name === name) return num(r.value);
  }
  return null;
}

/** ESPN standings -> teamId string -> wins, losses, conference */
export async function fetchEspnStandingsMap(): Promise<
  Map<string, { wins: number; losses: number; conference: string }>
> {
  const map = new Map<string, { wins: number; losses: number; conference: string }>();
  const r = await espnJson<unknown>("https://site.api.espn.com/apis/v2/sports/basketball/nba/standings");
  if (!r.ok) return map;

  const root = asRecord(r.data);
  const children = root.children;
  if (!Array.isArray(children)) return map;

  for (const ch of children) {
    const c = asRecord(ch);
    const ab = typeof c.abbreviation === "string" ? c.abbreviation : "";
    const confShort = ab === "East" || ab === "West" ? ab : "East";

    const standings = asRecord(c.standings);
    const entries = standings.entries;
    if (!Array.isArray(entries)) continue;

    for (const ent of entries) {
      const e = asRecord(ent);
      const team = asRecord(e.team);
      const tid = typeof team.id === "string" ? team.id : String(team.id ?? "");
      if (!tid) continue;
      const wins = statValue(e.stats as unknown[], "wins");
      const losses = statValue(e.stats as unknown[], "losses");
      map.set(tid, {
        wins: wins ?? 0,
        losses: losses ?? 0,
        conference: confShort === "East" || confShort === "West" ? confShort : "East",
      });
    }
  }
  return map;
}

export async function fetchEspnNbaTeams(): Promise<EspnTeamRow[] | null> {
  const r = await espnJson<unknown>("https://site.api.espn.com/apis/site/v2/sports/basketball/nba/teams");
  if (!r.ok) return null;

  const sports = asRecord(r.data).sports;
  if (!Array.isArray(sports) || !sports.length) return null;
  const leagues = asRecord(sports[0]).leagues;
  if (!Array.isArray(leagues) || !leagues.length) return null;
  const teamsWrap = asRecord(leagues[0]).teams;
  if (!Array.isArray(teamsWrap)) return null;

  const standingsMap = await fetchEspnStandingsMap();
  const out: EspnTeamRow[] = [];

  for (const row of teamsWrap) {
    const team = asRecord(asRecord(row).team);
    if (team.isActive === false) continue;
    const idStr = typeof team.id === "string" ? team.id : String(team.id ?? "");
    const id = Number.parseInt(idStr, 10);
    if (!Number.isFinite(id)) continue;
    const abbr = String(team.abbreviation ?? "");
    const city = String(team.location ?? "");
    const name = String(team.name ?? "");
    const full_name = String(team.displayName ?? `${city} ${name}`.trim());
    const rec = standingsMap.get(idStr);

    out.push({
      id,
      conference: rec?.conference ?? "East",
      division: "—",
      city: city || full_name.split(" ").slice(0, -1).join(" ") || "—",
      name: name || abbr,
      full_name,
      abbreviation: abbr,
      wins: rec ? rec.wins : null,
      losses: rec ? rec.losses : null,
    });
  }

  out.sort((a, b) => {
    const c = a.conference.localeCompare(b.conference);
    if (c !== 0) return c;
    return a.full_name.localeCompare(b.full_name);
  });
  return out;
}

export async function fetchEspnTeamRoster(teamId: number): Promise<EspnPlayerRow[]> {
  const r = await espnJson<unknown>(
    `https://site.api.espn.com/apis/site/v2/sports/basketball/nba/teams/${teamId}/roster`
  );
  if (!r.ok) return [];

  const root = asRecord(r.data);
  const athletes = root.athletes;
  if (!Array.isArray(athletes)) return [];

  const out: EspnPlayerRow[] = [];
  for (const raw of athletes) {
    const a = asRecord(raw);
    const id = num(a.id);
    if (id === null) continue;
    const pos = asRecord(a.position);
    const posAbbr = typeof pos.abbreviation === "string" ? pos.abbreviation : String(pos.displayName ?? "");

    out.push({
      id,
      first_name: String(a.firstName ?? ""),
      last_name: String(a.lastName ?? ""),
      position: posAbbr,
      height: typeof a.displayHeight === "string" ? a.displayHeight : null,
      weight: typeof a.displayWeight === "string" ? a.displayWeight : a.weight != null ? String(a.weight) : null,
      jersey_number: a.jersey != null ? String(a.jersey) : null,
    });
  }
  return out;
}
