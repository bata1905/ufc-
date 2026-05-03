import { NextResponse } from "next/server";
import { getRequiredEnv } from "@/lib/env";
import { parseSportBranch, SPORT_ODDS_KEYS, type SportBranch } from "@/lib/sport-branch";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const raw = searchParams.get("sport");
    const branch: SportBranch = parseSportBranch(raw) ?? "ufc";
    const sportKey = SPORT_ODDS_KEYS[branch];

    const oddsApiKey = getRequiredEnv("ODDS_API_KEY");

    const url = new URL(
      `https://api.the-odds-api.com/v4/sports/${sportKey}/odds`
    );
    url.searchParams.set("apiKey", oddsApiKey);
    url.searchParams.set("regions", "eu,us");
    url.searchParams.set("markets", "h2h");
    url.searchParams.set("oddsFormat", "decimal");

    const response = await fetch(url.toString(), {
      next: { revalidate: 120 },
    });

    if (!response.ok) {
      const text = await response.text();
      return NextResponse.json(
        { ok: false, source: "odds", status: response.status, error: text },
        { status: response.status }
      );
    }

    const data = await response.json();
    return NextResponse.json({ ok: true, source: "odds", data });
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        source: "odds",
        error: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 }
    );
  }
}

