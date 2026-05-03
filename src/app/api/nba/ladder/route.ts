import { NextResponse } from "next/server";
import { getRequiredEnv } from "@/lib/env";
import { currentEspnGamelogSeason, fetchLastNGamesStats } from "@/lib/espn-player-gamelog";
import { searchNbaPlayerId } from "@/lib/espn-player-search";
import { evaluatePointsLadder, median } from "@/lib/nba-prop-ladder";

export const dynamic = "force-dynamic";

type Outcome = { name: string; price: number; point?: number; description?: string };
type Market = { key: string; outcomes?: Outcome[] };
type Bookmaker = { key: string; title: string; markets?: Market[] };

const PREFERRED_BOOK_ORDER = ["draftkings", "fanduel", "betmgm", "pinnacle", "williamhill_us"];

function pickBook(books: Bookmaker[]): Bookmaker | null {
  for (const k of PREFERRED_BOOK_ORDER) {
    const b = books.find((x) => x.key === k);
    if (b?.markets?.length) return b;
  }
  return books[0] ?? null;
}

function medianOverLineForPlayer(market: Market | undefined, playerDisplay: string): number | null {
  if (!market?.outcomes) return null;
  const want = normalizePlayer(playerDisplay);
  const pts: number[] = [];
  for (const o of market.outcomes) {
    if (o.name?.toLowerCase() !== "over") continue;
    const desc = normalizePlayer(o.description ?? "");
    if (desc !== want) continue;
    if (o.point != null && Number.isFinite(o.point)) pts.push(o.point);
  }
  if (!pts.length) return null;
  return median(pts);
}

function normalizePlayer(s: string): string {
  return s.trim().toLowerCase().replace(/\s+/g, " ");
}

/** Ayni kitapta oyuncu + Over/Under + cizgiye en yakin oran. */
function findOutcomePrice(
  mkt: Market,
  playerDisplay: string,
  side: "over" | "under",
  targetPoint: number
): number | null {
  const want = normalizePlayer(playerDisplay);
  const nameWant = side;
  let bestPrice: number | null = null;
  let bestDiff = Infinity;
  for (const o of mkt.outcomes ?? []) {
    if (o.name?.toLowerCase() !== nameWant) continue;
    if (normalizePlayer(o.description ?? "") !== want) continue;
    if (o.point == null || !Number.isFinite(o.point) || !Number.isFinite(o.price)) continue;
    const diff = Math.abs(o.point - targetPoint);
    if (diff < bestDiff - 1e-9) {
      bestDiff = diff;
      bestPrice = o.price;
    }
  }
  if (bestPrice === null || bestDiff > 0.75) return null;
  return bestPrice;
}

type ParlayLeg = {
  player: string;
  side: "over" | "under";
  line: number;
  odds: number | null;
  strength: number;
  labelTr: string;
};

type ParlaySuggestion = {
  id: string;
  titleTr: string;
  legs: ParlayLeg[];
  combinedDecimal: number | null;
  noteTr: string;
};

function productDecimal(legs: Array<{ odds: number }>): number {
  return Number(legs.reduce((acc, l) => acc * l.odds, 1).toFixed(2));
}

function buildParlaysFromLegs(legs: ParlayLeg[]): ParlaySuggestion[] {
  const withOdds = legs.filter((l) => l.odds != null && l.odds > 1) as Array<ParlayLeg & { odds: number }>;
  if (withOdds.length < 2) return [];

  /** Tutma: son 5 icinde kac mac kurali sagladi (4 veya 5); sayi cizgisi ikincil. */
  const sorted = [...withOdds].sort((a, b) => b.strength - a.strength);
  const out: ParlaySuggestion[] = [];

  const d2 = sorted.slice(0, 2);
  out.push({
    id: "double",
    titleTr: "Kombine kupon — 2 leg (sayi prop)",
    legs: d2,
    combinedDecimal: productDecimal(d2),
    noteTr:
      "Oranlar tek kitaptaki satirlardan carpilir; gercek kombine fiyat farkli olabilir. Korelasyon riski vardir.",
  });

  if (sorted.length >= 3) {
    const d3 = sorted.slice(0, 3);
    out.push({
      id: "triple",
      titleTr: "Kombine kupon — 3 leg (sayi prop)",
      legs: d3,
      combinedDecimal: productDecimal(d3),
      noteTr:
        "Uc bacak: tek kitap carpimi; bahis sitesi SGP / kombine kurallarina gore farklidir. Bilgi amaclidir.",
    });
  }

  if (sorted.length >= 5) {
    const d5 = sorted.slice(0, 5);
    out.push({
      id: "five",
      titleTr: "Kombine kupon — 5 leg (en yuksek tutma, son 5 mac)",
      legs: d5,
      combinedDecimal: productDecimal(d5),
      noteTr:
        "Bes bacak: son 5 macda kurali en cok saglayan oyuncular (4/5 veya 5/5) once; cizgi rakami ikincil. Carpim tahmini, SGP gercek fiyati degildir.",
    });
  }

  if (sorted.length >= 4) {
    const d4 = sorted.slice(1, 4);
    out.push({
      id: "triple_alt",
      titleTr: "Kombine kupon — 3 leg (alternatif, 2–4. siradakiler)",
      legs: d4,
      combinedDecimal: productDecimal(d4),
      noteTr: "Birinci bacak haric tutularak cesitlendirme denemesi; yine carpim tahminidir.",
    });
  }

  return out;
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const eventId = searchParams.get("eventId")?.trim();
    if (!eventId) {
      return NextResponse.json({ ok: false, error: "eventId gerekli" }, { status: 400 });
    }

    const apiKey = getRequiredEnv("ODDS_API_KEY");
    const regions = searchParams.get("regions")?.trim() || "us";
    const oddsUrl = new URL(
      `https://api.the-odds-api.com/v4/sports/basketball_nba/events/${encodeURIComponent(eventId)}/odds`
    );
    oddsUrl.searchParams.set("apiKey", apiKey);
    oddsUrl.searchParams.set("regions", regions);
    oddsUrl.searchParams.set("markets", "player_points");
    oddsUrl.searchParams.set("oddsFormat", "decimal");

    const oddsRes = await fetch(oddsUrl.toString(), { cache: "no-store" });
    if (!oddsRes.ok) {
      const t = await oddsRes.text();
      return NextResponse.json(
        { ok: false, error: `Odds ${oddsRes.status}`, detail: t.slice(0, 300) },
        { status: oddsRes.status }
      );
    }

    const body = (await oddsRes.json()) as { bookmakers?: Bookmaker[] };
    const books = body.bookmakers ?? [];
    const book = pickBook(books);
    if (!book) {
      return NextResponse.json({ ok: false, error: "player_points marketi bos" });
    }

    const mkt = book.markets?.find((x) => x.key === "player_points");
    if (!mkt?.outcomes?.length) {
      return NextResponse.json({ ok: false, error: "Bu mac icin player_points yok" });
    }

    const players = new Set<string>();
    for (const o of mkt.outcomes) {
      const d = (o.description ?? "").trim();
      if (d && o.name?.toLowerCase() === "over") players.add(d);
    }

    const season = currentEspnGamelogSeason();
    /** 5'li kombin icin yeterli aday; istek suresi artar (ESPN + Odds). */
    const maxPlayers = 18;
    const picks: Array<{
      player: string;
      espnId: number | null;
      bookLine: number | null;
      ladder: ReturnType<typeof evaluatePointsLadder> | null;
      oddsAtPick: number | null;
      error?: string;
    }> = [];

    const list = [...players].slice(0, maxPlayers);
    for (const player of list) {
      const norm = normalizePlayer(player);
      const line = medianOverLineForPlayer(mkt, norm);
      if (line == null) {
        picks.push({
          player,
          espnId: null,
          bookLine: null,
          ladder: null,
          oddsAtPick: null,
          error: "Over cizgisi yok",
        });
        continue;
      }

      const espnId = await searchNbaPlayerId(player);
      await new Promise((r) => setTimeout(r, 120));
      if (!espnId) {
        picks.push({
          player,
          espnId: null,
          bookLine: line,
          ladder: null,
          oddsAtPick: null,
          error: "ESPN oyuncu eslesmedi",
        });
        continue;
      }

      const last = await fetchLastNGamesStats(espnId, season, 5);
      await new Promise((r) => setTimeout(r, 120));
      if (!last?.points.length) {
        picks.push({
          player,
          espnId,
          bookLine: line,
          ladder: null,
          oddsAtPick: null,
          error: "Gamelog yok",
        });
        continue;
      }

      const ladder = evaluatePointsLadder(last.points, line);
      let oddsAtPick: number | null = null;
      if (ladder.suggestion !== "none" && ladder.suggestedLine != null) {
        oddsAtPick = findOutcomePrice(mkt, player, ladder.suggestion, ladder.suggestedLine);
        if (oddsAtPick == null) {
          oddsAtPick = findOutcomePrice(mkt, player, ladder.suggestion, line);
        }
      }
      picks.push({ player, espnId, bookLine: line, ladder, oddsAtPick });
    }

    const legs: ParlayLeg[] = [];
    for (const p of picks) {
      if (!p.ladder || p.ladder.suggestion === "none" || p.bookLine == null) continue;
      const side = p.ladder.suggestion;
      const line = p.ladder.suggestedLine ?? p.bookLine;
      const strength =
        side === "over" ? p.ladder.hitsOverStrict : p.ladder.hitsUnderStrict;
      const labelTr =
        side === "over"
          ? `${p.player} Over ${line} (son 5: ${p.ladder.hitsOverStrict}/5 ust > ${p.bookLine})`
          : `${p.player} Under ${line} (son 5: ${p.ladder.hitsUnderStrict}/5 alt < ${p.bookLine})`;
      legs.push({
        player: p.player,
        side,
        line,
        odds: p.oddsAtPick,
        strength,
        labelTr,
      });
    }

    const parlays = buildParlaysFromLegs(legs);

    return NextResponse.json({
      ok: true,
      eventId,
      book: book.title,
      bookKey: book.key,
      season,
      ruleTr:
        "Kural: son 5 reguler sezon maci (ESPN); kitabin Over cizgisinden > kac mac; 4+ ise Over (cizgi - 1), 4+ alt ise Under (cizgi + 1). Yatirim tavsiyesi degildir.",
      picks,
      parlays,
      parlayRuleTr:
        "Kombine: ladder onayi + oran olan bacaklar; bacaklar son 5 tutma sayisina gore siralanir (5'li = en guclu bes). Carpim SGP gercek fiyatini vermez.",
      updatedAt: new Date().toISOString(),
    });
  } catch (error) {
    return NextResponse.json(
      { ok: false, error: error instanceof Error ? error.message : "hata" },
      { status: 500 }
    );
  }
}
