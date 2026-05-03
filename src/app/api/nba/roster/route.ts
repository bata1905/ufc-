import { NextResponse } from "next/server";
import { fetchBdlRoster } from "@/lib/balldontlie-nba";
import { fetchEspnTeamRoster } from "@/lib/espn-nba";
import { getOptionalEnv } from "@/lib/env";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const teamId = Number.parseInt(searchParams.get("teamId") ?? "", 10);
  if (!Number.isFinite(teamId) || teamId < 1) {
    return NextResponse.json(
      { ok: false, error: "Gecerli teamId query parametresi gerekli" },
      { status: 400 }
    );
  }

  const src = searchParams.get("source") ?? "auto";
  const bdlKey = getOptionalEnv("BALLDONTLIE_NBA_API_KEY");
  const useBdl = src === "bdl" || (src === "auto" && !!bdlKey);
  const useEspn = src === "espn" || (src === "auto" && !bdlKey);

  if (useBdl && bdlKey) {
    const players = await fetchBdlRoster(bdlKey, teamId);
    return NextResponse.json({
      ok: true,
      source: "balldontlie",
      teamId,
      players,
      updatedAt: new Date().toISOString(),
    });
  }

  if (useEspn) {
    const players = await fetchEspnTeamRoster(teamId);
    return NextResponse.json({
      ok: true,
      source: "espn",
      teamId,
      players,
      updatedAt: new Date().toISOString(),
    });
  }

  return NextResponse.json(
    { ok: false, error: "BALLDONTLIE_NBA_API_KEY tanimli degil ve source=espn verilmedi." },
    { status: 400 }
  );
}
