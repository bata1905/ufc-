import { NextResponse } from "next/server";
import { getRequiredEnv } from "@/lib/env";
import {
  chunkMarkets,
  NBA_PLAYER_PROP_MARKET_KEYS,
} from "@/lib/nba-player-prop-markets";

export const dynamic = "force-dynamic";

type Outcome = {
  name: string;
  price: number;
  point?: number;
  description?: string;
};

type Market = {
  key: string;
  last_update?: string;
  outcomes?: Outcome[];
};

type Bookmaker = {
  key: string;
  title: string;
  markets: Market[];
};

type EventOddsBody = {
  id: string;
  sport_key?: string;
  sport_title?: string;
  commence_time: string;
  home_team: string;
  away_team: string;
  bookmakers?: Bookmaker[];
};

function mergeBookmakers(targets: EventOddsBody[]): Bookmaker[] {
  const bookMap = new Map<string, Bookmaker>();
  for (const ev of targets) {
    for (const bm of ev.bookmakers ?? []) {
      const id = bm.key || bm.title;
      const existing = bookMap.get(id);
      if (!existing) {
        bookMap.set(id, {
          key: bm.key,
          title: bm.title,
          markets: [...(bm.markets ?? [])],
        });
        continue;
      }
      const seenMarketKeys = new Set(existing.markets.map((m) => m.key));
      for (const m of bm.markets ?? []) {
        if (!seenMarketKeys.has(m.key)) {
          existing.markets.push(m);
          seenMarketKeys.add(m.key);
        }
      }
    }
  }
  return [...bookMap.values()];
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const eventId = searchParams.get("eventId")?.trim();
    if (!eventId) {
      return NextResponse.json(
        { ok: false, error: "eventId query parametresi gerekli" },
        { status: 400 }
      );
    }

    const apiKey = getRequiredEnv("ODDS_API_KEY");
    const regions = searchParams.get("regions")?.trim() || "us,au";

    const batches = chunkMarkets(NBA_PLAYER_PROP_MARKET_KEYS, 6);
    const batchErrors: Array<{ markets: string; status: number; body: string }> = [];
    const successes: EventOddsBody[] = [];

    for (const keys of batches) {
      const url = new URL(
        `https://api.the-odds-api.com/v4/sports/basketball_nba/events/${encodeURIComponent(eventId)}/odds`
      );
      url.searchParams.set("apiKey", apiKey);
      url.searchParams.set("regions", regions);
      url.searchParams.set("markets", keys.join(","));
      url.searchParams.set("oddsFormat", "decimal");

      const res = await fetch(url.toString(), { cache: "no-store" });
      const text = await res.text();
      if (!res.ok) {
        batchErrors.push({
          markets: keys.join(","),
          status: res.status,
          body: text.slice(0, 400),
        });
        continue;
      }
      try {
        const parsed = JSON.parse(text) as EventOddsBody | EventOddsBody[];
        const data = Array.isArray(parsed) ? parsed[0] : parsed;
        if (data?.id) successes.push(data);
      } catch {
        batchErrors.push({
          markets: keys.join(","),
          status: res.status,
          body: "json parse error",
        });
      }
    }

    if (!successes.length) {
      return NextResponse.json({
        ok: false,
        error: "Hicbir player prop batch'i alinamadi. eventId ve Odds API planini kontrol edin.",
        batchErrors,
      });
    }

    const base = successes[0];
    const bookmakers = mergeBookmakers(successes);

    return NextResponse.json({
      ok: true,
      source: "odds-event-props",
      id: base.id,
      commence_time: base.commence_time,
      home_team: base.home_team,
      away_team: base.away_team,
      bookmakers,
      batchesTotal: batches.length,
      batchesOk: successes.length,
      batchErrors,
      quotaNote:
        "The Odds API: her batch icin (market sayisi x bolge sayisi) kotadan dusebilir. Player prop'lar cogu zaman US/AU kitaplarinda aciktir.",
    });
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        error: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 }
    );
  }
}
