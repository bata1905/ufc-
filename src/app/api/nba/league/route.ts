import { NextResponse } from "next/server";
import {
  currentBdlSeasonYear,
  fetchBdlStandings,
  fetchBdlTeams,
  type BdlStandingRow,
  type BdlTeam,
} from "@/lib/balldontlie-nba";
import { fetchEspnNbaTeams } from "@/lib/espn-nba";
import { getOptionalEnv } from "@/lib/env";

export const dynamic = "force-dynamic";

function espnSeasonLabelYear(): number {
  const y = new Date().getUTCFullYear();
  const m = new Date().getUTCMonth();
  return m >= 9 ? y : y - 1;
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const forceEspn = searchParams.get("source") === "espn";
  const apiKey = getOptionalEnv("BALLDONTLIE_NBA_API_KEY");

  if (apiKey && !forceEspn) {
    const seasonRaw = getOptionalEnv("NBA_BDL_SEASON");
    const season = seasonRaw ? Number.parseInt(seasonRaw, 10) : currentBdlSeasonYear();
    if (!Number.isFinite(season)) {
      return NextResponse.json(
        { ok: false, source: "balldontlie", error: "NBA_BDL_SEASON gecersiz sayi" },
        { status: 400 }
      );
    }

    const teams = await fetchBdlTeams(apiKey);
    if (!teams.length) {
      const espnTeams = await fetchEspnNbaTeams();
      if (espnTeams?.length) {
        return NextResponse.json({
          ok: true,
          source: "espn",
          rosterSource: "espn",
          season: espnSeasonLabelYear(),
          teams: espnTeams,
          standingsNote:
            "BallDontLie takim listesi bos/ hatali; otomatik ESPN (ucretsiz) kullanildi.",
          updatedAt: new Date().toISOString(),
        });
      }
      return NextResponse.json({
        ok: false,
        source: "balldontlie",
        error: "Takim listesi alinamadi (BallDontLie). ESPN de basarisiz.",
      });
    }

    let standings: BdlStandingRow[] | null = null;
    let standingsNote: string | null = null;
    const st = await fetchBdlStandings(apiKey, season);
    if ("rows" in st) {
      standings = st.rows;
    } else {
      standingsNote =
        st.status === 401 || st.status === 403
          ? "Siralama (W-L) BallDontLie ucretsiz planda kapali olabilir; GOAT/ALL-STAR ile acilir. Takim ve kadro verisi calisir."
          : `Siralama alinamadi (HTTP ${st.status}).`;
    }

    const recordByTeamId = new Map<number, { wins: number; losses: number }>();
    if (standings) {
      for (const row of standings) {
        recordByTeamId.set(row.team.id, { wins: row.wins, losses: row.losses });
      }
    }

    const teamsOut: Array<BdlTeam & { wins: number | null; losses: number | null }> = teams.map((t) => {
      const r = recordByTeamId.get(t.id);
      return {
        ...t,
        wins: r?.wins ?? null,
        losses: r?.losses ?? null,
      };
    });

    teamsOut.sort((a, b) => {
      const c = a.conference.localeCompare(b.conference);
      if (c !== 0) return c;
      return a.full_name.localeCompare(b.full_name);
    });

    return NextResponse.json({
      ok: true,
      source: "balldontlie",
      rosterSource: "bdl",
      season,
      teams: teamsOut,
      standingsNote,
      updatedAt: new Date().toISOString(),
    });
  }

  const espnTeams = await fetchEspnNbaTeams();
  if (!espnTeams?.length) {
    return NextResponse.json({
      ok: false,
      source: "espn",
      error:
        "ESPN uzerinden takim verisi alinamadi. Baglantiyi veya ESPN erisimini kontrol edin. BallDontLie anahtari da .env ile deneyebilirsin.",
    });
  }

  return NextResponse.json({
    ok: true,
    source: "espn",
    rosterSource: "espn",
    season: espnSeasonLabelYear(),
    teams: espnTeams,
    standingsNote:
      "Kaynak: ESPN (ucretsiz, API anahtari yok). Bolunme sutunu yok; W-L ESPN siralamasindan.",
    updatedAt: new Date().toISOString(),
  });
}
