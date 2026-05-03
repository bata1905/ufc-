"use client";

import { useEffect, useMemo, useState } from "react";
import FighterDetails from "./fighter-details";
import FighterFightHistory from "./fighter-fight-history";
import UfcNewsFeed from "./ufc-news-feed";
import NbaPlayerPropsExplorer from "./nba-player-props-explorer";
import BettingRecommendations from "./betting-recommendations";
import { generateFighterProfile } from "@/lib/fighter-stats";
import { blendFinishModel, buildRoundPropSuggestions } from "@/lib/round-prop-suggestions";
import {
  buildBasketballFallbackNoOdds,
  buildBasketballMatchCommentary,
  buildFallbackCommentaryNoOdds,
  buildMatchCommentary,
  type CommentaryLang,
} from "@/lib/ai-match-commentary";
import type { SportBranch } from "@/lib/sport-branch";

type Outcome = {
  name: string;
  price: number;
};

type Market = {
  key: string;
  outcomes: Outcome[];
};

type Bookmaker = {
  title: string;
  markets: Market[];
};

type FightOdds = {
  id: string;
  commence_time: string;
  home_team: string;
  away_team: string;
  bookmakers: Bookmaker[];
};

type OddsResponse = {
  ok: boolean;
  data?: FightOdds[];
  error?: string;
};

type FinishModel = {
  koTko: number;
  submission: number;
  decision: number;
};

type FixtureRange = "24h" | "7d" | "30d" | "all";

type AnalyzedFight = {
  fight: FightOdds;
  homePrice: number;
  awayPrice: number;
  homeWinMarket: number;
  awayWinMarket: number;
  homeWinAi: number;
  awayWinAi: number;
  homeFinish: FinishModel;
  awayFinish: FinishModel;
  homeBest: { book: string; price: number } | null;
  awayBest: { book: string; price: number } | null;
  aiWinnerName: string;
  aiWinnerPct: number;
  aiTopFinish: { label: string; pct: number };
  edgeVsMarket: number;
  confidence: string;
  aiWinnerOdds: number | null;
  aiWinnerBook: string | null;
};

function readInitialRange(): FixtureRange {
  if (typeof window === "undefined") return "7d";
  const rangeParam = new URLSearchParams(window.location.search).get("range");
  if (rangeParam && ["24h", "7d", "30d", "all"].includes(rangeParam)) {
    return rangeParam as FixtureRange;
  }
  return "7d";
}

function readInitialFightId(): string {
  if (typeof window === "undefined") return "";
  return new URLSearchParams(window.location.search).get("fight") ?? "";
}

function averagePriceForFighter(fight: FightOdds, fighterName: string): number | null {
  const prices: number[] = [];

  for (const bookmaker of fight.bookmakers ?? []) {
    const market = bookmaker.markets?.find((entry) => entry.key === "h2h");
    const outcome = market?.outcomes?.find((item) => item.name === fighterName);
    if (outcome?.price && Number.isFinite(outcome.price) && outcome.price > 1) {
      prices.push(outcome.price);
    }
  }

  if (!prices.length) {
    return null;
  }

  return prices.reduce((sum, value) => sum + value, 0) / prices.length;
}

function clamp(num: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, num));
}

function buildFinishModel(winProbability: number): FinishModel {
  const edge = winProbability - 0.5;
  const koTko = clamp(34 + edge * 40, 18, 70);
  const submission = clamp(26 - edge * 16, 12, 45);
  const decision = clamp(100 - koTko - submission, 10, 55);

  return {
    koTko: Number(koTko.toFixed(1)),
    submission: Number(submission.toFixed(1)),
    decision: Number(decision.toFixed(1)),
  };
}

function calculateAiWinProbability(
  marketWinProbability: number,
  fighterPrice: number,
  opponentPrice: number
): number {
  // Lightweight AI-like adjustment:
  // - markets are baseline
  // - we adjust confidence by favorite/underdog gap in decimal odds
  const marketPct = marketWinProbability * 100;
  const gap = Math.abs(opponentPrice - fighterPrice);
  const direction = fighterPrice < opponentPrice ? 1 : -1;
  const adjustment = clamp(gap * 2.2 * direction, -6, 6);
  return Number(clamp(marketPct + adjustment, 2, 98).toFixed(1));
}

function getBestPrice(fight: FightOdds, fighterName: string): { book: string; price: number } | null {
  let best: { book: string; price: number } | null = null;
  for (const bookmaker of fight.bookmakers ?? []) {
    const market = bookmaker.markets?.find((entry) => entry.key === "h2h");
    const outcome = market?.outcomes?.find((item) => item.name === fighterName);
    if (!outcome?.price) continue;
    if (!best || outcome.price > best.price) {
      best = { book: bookmaker.title, price: outcome.price };
    }
  }
  return best;
}

function isWithinRange(commenceTime: string, range: FixtureRange): boolean {
  if (range === "all") return true;
  const now = Date.now();
  const start = new Date(commenceTime).getTime();
  if (Number.isNaN(start) || start < now) return false;
  const hourMs = 60 * 60 * 1000;
  const limitHours = range === "24h" ? 24 : range === "7d" ? 24 * 7 : 24 * 30;
  return start <= now + limitHours * hourMs;
}

function topFinishMethod(finish: FinishModel): { label: string; pct: number } {
  const entries: Array<{ label: string; pct: number }> = [
    { label: "KO/TKO", pct: finish.koTko },
    { label: "Submission", pct: finish.submission },
    { label: "Decision", pct: finish.decision },
  ];
  entries.sort((a, b) => b.pct - a.pct);
  return entries[0];
}

function confidenceLabel(pct: number): string {
  if (pct >= 75) return "Cok yuksek";
  if (pct >= 65) return "Yuksek";
  if (pct >= 55) return "Orta";
  return "Dusuk";
}

function parseReach(reach: string): number {
  const value = Number(reach.replace('"', ""));
  return Number.isFinite(value) ? value : 0;
}

function toAnalyzedFight(fight: FightOdds): AnalyzedFight | null {
  const homePrice = averagePriceForFighter(fight, fight.home_team);
  const awayPrice = averagePriceForFighter(fight, fight.away_team);
  if (!homePrice || !awayPrice) return null;

  const homeRaw = 1 / homePrice;
  const awayRaw = 1 / awayPrice;
  const total = homeRaw + awayRaw;
  const homeWinMarket = Number(((homeRaw / total) * 100).toFixed(1));
  const awayWinMarket = Number(((awayRaw / total) * 100).toFixed(1));

  const homeWinAi = calculateAiWinProbability(homeRaw / total, homePrice, awayPrice);
  const awayWinAi = Number((100 - homeWinAi).toFixed(1));

  const homeBest = getBestPrice(fight, fight.home_team);
  const awayBest = getBestPrice(fight, fight.away_team);
  const aiWinnerName = homeWinAi >= awayWinAi ? fight.home_team : fight.away_team;
  const aiWinnerPct = homeWinAi >= awayWinAi ? homeWinAi : awayWinAi;
  const aiWinnerFinish = homeWinAi >= awayWinAi ? buildFinishModel(homeWinAi / 100) : buildFinishModel(awayWinAi / 100);
  const aiTopFinish = topFinishMethod(aiWinnerFinish);
  const winnerMarketPct = homeWinAi >= awayWinAi ? homeWinMarket : awayWinMarket;
  const aiWinnerOdds = homeWinAi >= awayWinAi ? homeBest?.price ?? null : awayBest?.price ?? null;
  const aiWinnerBook = homeWinAi >= awayWinAi ? homeBest?.book ?? null : awayBest?.book ?? null;

  return {
    fight,
    homePrice: Number(homePrice.toFixed(2)),
    awayPrice: Number(awayPrice.toFixed(2)),
    homeWinMarket,
    awayWinMarket,
    homeWinAi,
    awayWinAi,
    homeFinish: buildFinishModel(homeWinAi / 100),
    awayFinish: buildFinishModel(awayWinAi / 100),
    homeBest,
    awayBest,
    aiWinnerName,
    aiWinnerPct,
    aiTopFinish,
    edgeVsMarket: Number((aiWinnerPct - winnerMarketPct).toFixed(1)),
    confidence: confidenceLabel(aiWinnerPct),
    aiWinnerOdds,
    aiWinnerBook,
  };
}

type CouponPlan = {
  title: string;
  matchCount: number;
  minOdds: number;
};

type CouponPick = {
  fight: FightOdds;
  label: string;
  odds: number | null;
  aiPct: number;
};

function estimatedMethodOdds(baseOdds: number | null, method: string): number | null {
  if (!baseOdds) return null;
  const multiplier =
    method === "Decision" ? 1.75 : method === "Submission" ? 2.05 : method === "KO/TKO" ? 1.9 : 1;
  return Number((baseOdds * multiplier).toFixed(2));
}

function toCouponPick(fight: AnalyzedFight, sport: SportBranch): CouponPick {
  const useMethodBet = sport === "ufc" && fight.aiTopFinish.pct >= 40;
  if (useMethodBet) {
    return {
      fight: fight.fight,
      label: `${fight.aiWinnerName} by ${fight.aiTopFinish.label}`,
      odds: estimatedMethodOdds(fight.aiWinnerOdds, fight.aiTopFinish.label),
      aiPct: Number((fight.aiWinnerPct * (fight.aiTopFinish.pct / 100)).toFixed(1)),
    };
  }

  return {
    fight: fight.fight,
    label: `${fight.aiWinnerName} kazanir`,
    odds: fight.aiWinnerOdds,
    aiPct: fight.aiWinnerPct,
  };
}

function buildCouponSet(candidates: AnalyzedFight[], sport: SportBranch) {
  const plans: CouponPlan[] = [
    { title: "Kupon A - Dengeli", matchCount: 2, minOdds: 1.4 },
    { title: "Kupon B - Orta", matchCount: 3, minOdds: 1.4 },
    { title: "Kupon C - Yuksek Oran", matchCount: 4, minOdds: 1.3 },
    { title: "Kupon D - Agresif", matchCount: 5, minOdds: 1.3 },
  ];

  const all = candidates
    .filter((item) => item.aiWinnerOdds !== null)
    .sort((a, b) => b.aiWinnerPct - a.aiWinnerPct);

  const usedFightIds = new Set<string>();
  const results: Array<{
    title: string;
    matchCount: number;
    picks: CouponPick[];
    totalOdds: number;
    estimatedHit: number;
  }> = [];

  for (const plan of plans) {
    const eligible = all.filter(
      (item) => (item.aiWinnerOdds ?? 0) >= plan.minOdds && !usedFightIds.has(item.fight.id)
    );
    const selected = eligible.slice(0, plan.matchCount);
    if (selected.length < Math.min(2, plan.matchCount)) {
      continue;
    }

    selected.forEach((pick) => usedFightIds.add(pick.fight.id));
    const picks = selected.map((f) => toCouponPick(f, sport));
    const totalOdds = picks.reduce((acc, pick) => acc * (pick.odds ?? 1), 1);
    const estimatedHit = picks.reduce((acc, pick) => acc * (pick.aiPct / 100), 1) * 100;

    results.push({
      title: plan.title,
      matchCount: plan.matchCount,
      picks,
      totalOdds: Number(totalOdds.toFixed(2)),
      estimatedHit: Number(estimatedHit.toFixed(1)),
    });
  }

  return results.sort((a, b) => a.totalOdds - b.totalOdds);
}

type OddsDashboardProps = {
  sport: SportBranch;
};

export default function OddsDashboard({ sport }: OddsDashboardProps) {
  const [fights, setFights] = useState<FightOdds[]>([]);
  const [selectedFightId, setSelectedFightId] = useState<string>(readInitialFightId);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string>("");
  const [fixtureRange, setFixtureRange] = useState<FixtureRange>(readInitialRange);
  const [showFighterDetails, setShowFighterDetails] = useState<boolean>(false);
  const [selectedFighter, setSelectedFighter] = useState<string>("");
  const [commentaryLang, setCommentaryLang] = useState<CommentaryLang>("tr");

  useEffect(() => {
    const load = async () => {
      setIsLoading(true);
      setError("");
      try {
        const response = await fetch(`/api/odds/upcoming?sport=${sport}`, {
          cache: "no-store",
        });
        const json = (await response.json()) as OddsResponse;

        if (!response.ok || !json.ok || !json.data) {
          setError(json.error ?? "Odds verisi alinamadi.");
          setFights([]);
          return;
        }

        const sorted = [...json.data].sort(
          (a, b) =>
            new Date(a.commence_time).getTime() - new Date(b.commence_time).getTime()
        );
        setFights(sorted);
        if (sorted.length) {
          setSelectedFightId(sorted[0].id);
        }
      } catch {
        setError("Baglanti hatasi. Odds endpoint cevap vermedi.");
      } finally {
        setIsLoading(false);
      }
    };

    void load();
  }, [sport]);

  const filteredFights = useMemo(
    () => fights.filter((fight) => isWithinRange(fight.commence_time, fixtureRange)),
    [fights, fixtureRange]
  );

  const selectedFight = useMemo(() => {
    const fight = filteredFights.find((item) => item.id === selectedFightId);
    if (fight) return fight;
    return filteredFights[0] ?? null;
  }, [filteredFights, selectedFightId]);

  const analysis = useMemo(() => (selectedFight ? toAnalyzedFight(selectedFight) : null), [selectedFight]);

  const matchCommentary = useMemo(() => {
    if (!selectedFight) return null;
    const home = generateFighterProfile(selectedFight.home_team);
    const away = generateFighterProfile(selectedFight.away_team);
    if (sport === "nba") {
      if (analysis) {
        return buildBasketballMatchCommentary(
          {
            homeName: selectedFight.home_team,
            awayName: selectedFight.away_team,
            homePrice: analysis.homePrice,
            awayPrice: analysis.awayPrice,
            homeWinMarket: analysis.homeWinMarket,
            awayWinMarket: analysis.awayWinMarket,
            homeWinAi: analysis.homeWinAi,
            awayWinAi: analysis.awayWinAi,
            aiWinnerName: analysis.aiWinnerName,
            aiWinnerPct: analysis.aiWinnerPct,
            edgeVsMarket: analysis.edgeVsMarket,
            confidence: analysis.confidence,
          },
          commentaryLang
        );
      }
      return buildBasketballFallbackNoOdds(
        selectedFight.home_team,
        selectedFight.away_team,
        commentaryLang
      );
    }
    if (analysis) {
      return buildMatchCommentary(
        {
          homeName: selectedFight.home_team,
          awayName: selectedFight.away_team,
          homePrice: analysis.homePrice,
          awayPrice: analysis.awayPrice,
          homeWinMarket: analysis.homeWinMarket,
          awayWinMarket: analysis.awayWinMarket,
          homeWinAi: analysis.homeWinAi,
          awayWinAi: analysis.awayWinAi,
          homeReachIn: parseReach(home.reach),
          awayReachIn: parseReach(away.reach),
          homeStance: home.stance,
          awayStance: away.stance,
          homeAge: home.age,
          awayAge: away.age,
          homeWeight: home.weight,
          awayWeight: away.weight,
          homeFinish: analysis.homeFinish,
          awayFinish: analysis.awayFinish,
          aiWinnerName: analysis.aiWinnerName,
          aiWinnerPct: analysis.aiWinnerPct,
          aiTopFinishLabel: analysis.aiTopFinish.label,
          aiTopFinishPct: analysis.aiTopFinish.pct,
          edgeVsMarket: analysis.edgeVsMarket,
          confidence: analysis.confidence,
        },
        commentaryLang
      );
    }
    return buildFallbackCommentaryNoOdds(
      selectedFight.home_team,
      selectedFight.away_team,
      {
        height: home.height,
        weight: home.weight,
        reachDisplay: home.reach,
        reachIn: parseReach(home.reach),
        stance: home.stance,
        age: home.age,
      },
      {
        height: away.height,
        weight: away.weight,
        reachDisplay: away.reach,
        reachIn: parseReach(away.reach),
        stance: away.stance,
        age: away.age,
      },
      commentaryLang
    );
  }, [selectedFight, analysis, commentaryLang, sport]);
  const analyzedFixtureFights = useMemo(() => {
    const analyzed = filteredFights
      .map(toAnalyzedFight)
      .filter((item): item is AnalyzedFight => item !== null);
    return analyzed;
  }, [filteredFights]);

  const couponSet = useMemo(
    () => buildCouponSet(analyzedFixtureFights, sport),
    [analyzedFixtureFights, sport]
  );

  return (
    <section className="rounded-lg border border-zinc-800 bg-zinc-900 p-5">
      <h2 className="text-lg font-semibold">
        {sport === "nba" ? "NBA Fikstur ve A vs B Analiz" : "UFC Card Listesi ve A vs B Analiz"}
      </h2>

      {isLoading ? (
        <p className="mt-3 text-sm text-zinc-300">Veri yukleniyor...</p>
      ) : null}

      {error ? (
        <p className="mt-3 rounded-md border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-200">
          {error}
        </p>
      ) : null}

      {!isLoading && !error && fights.length > 0 ? (
        <div className="mt-4 space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block text-sm text-zinc-300">
              Fikstur filtresi
              <select
                className="mt-2 w-full rounded-md border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm outline-none"
                value={fixtureRange}
                onChange={(event) => setFixtureRange(event.target.value as FixtureRange)}
              >
                <option value="24h">Yarin / 24 saat</option>
                <option value="7d">Onumuzdeki 7 gun</option>
                <option value="30d">Onumuzdeki 30 gun</option>
                <option value="all">Tum gelecek maclar</option>
              </select>
            </label>

            <label className="block text-sm text-zinc-300">
              Mac sec
              <select
                className="mt-2 w-full rounded-md border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm outline-none"
                value={selectedFight?.id ?? ""}
                onChange={(event) => setSelectedFightId(event.target.value)}
              >
                {filteredFights.map((fight) => (
                  <option key={fight.id} value={fight.id}>
                    {new Date(fight.commence_time).toLocaleDateString("tr-TR")} -{" "}
                    {fight.home_team} vs {fight.away_team}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <p className="text-xs text-zinc-400">
            Fiksturde {filteredFights.length} mac var. Piyasa yuzdeleri odds
            kaynaklidir. AI Tahmini yuzdeleri ise piyasa verisini modelleyip
            ayarlayan beta tahmindir.
          </p>

          {selectedFight ? (
            <div className="rounded-md border border-zinc-800 bg-zinc-950 p-4">
              <p className="text-base font-semibold">
                {selectedFight.home_team} vs {selectedFight.away_team}
              </p>
              <p className="mt-1 text-xs text-zinc-400">
                Baslangic: {new Date(selectedFight.commence_time).toLocaleString("tr-TR")}
              </p>
              <div className="mt-3 grid gap-2 text-xs sm:grid-cols-2">
                {sport === "nba" ? (
                  <>
                    <div className="rounded-md border border-zinc-800 bg-zinc-900 p-2 sm:col-span-1">
                      <p className="text-[10px] font-medium uppercase tracking-wide text-orange-300/90">
                        Ev (home)
                      </p>
                      <p className="font-medium text-zinc-100">{selectedFight.home_team}</p>
                    </div>
                    <div className="rounded-md border border-zinc-800 bg-zinc-900 p-2 sm:col-span-1">
                      <p className="text-[10px] font-medium uppercase tracking-wide text-sky-300/90">
                        Deplasman (away)
                      </p>
                      <p className="font-medium text-zinc-100">{selectedFight.away_team}</p>
                    </div>
                    <p className="sm:col-span-2 text-zinc-500">
                      NBA modunda moneyline ve fikstur ozeti; takim record ve kadro icin sayfanin ust
                      bolumundeki BallDontLie panelini kullan.
                    </p>
                  </>
                ) : (
                  (() => {
                    const home = generateFighterProfile(selectedFight.home_team);
                    const away = generateFighterProfile(selectedFight.away_team);
                    const reachDiff = parseReach(home.reach) - parseReach(away.reach);
                    return (
                      <>
                        <div className="rounded-md border border-zinc-800 bg-zinc-900 p-2">
                          <p className="font-medium">{selectedFight.home_team}</p>
                          <p className="text-zinc-400">
                            Boy: {home.height} | Kilo: {home.weight} | Kol: {home.reach}
                          </p>
                          <p className="text-zinc-500">
                            Yas: {home.age} | Stance: {home.stance}
                          </p>
                        </div>
                        <div className="rounded-md border border-zinc-800 bg-zinc-900 p-2">
                          <p className="font-medium">{selectedFight.away_team}</p>
                          <p className="text-zinc-400">
                            Boy: {away.height} | Kilo: {away.weight} | Kol: {away.reach}
                          </p>
                          <p className="text-zinc-500">
                            Yas: {away.age} | Stance: {away.stance}
                          </p>
                        </div>
                        <p className="sm:col-span-2 text-zinc-500">
                          Reach farki:{" "}
                          <span className="font-medium">
                            {reachDiff > 0
                              ? `${selectedFight.home_team} +${reachDiff}"`
                              : reachDiff < 0
                                ? `${selectedFight.away_team} +${Math.abs(reachDiff)}"`
                                : "Esit"}
                          </span>
                        </p>
                      </>
                    );
                  })()
                )}
              </div>

              {matchCommentary ? (
                <div className="mt-3 rounded-lg border-2 border-violet-500/80 bg-zinc-900 p-4 shadow-md ring-1 ring-violet-400/40">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <p className="text-sm font-bold uppercase tracking-wide text-violet-300">
                      {matchCommentary.title}
                    </p>
                    <div className="flex shrink-0 gap-1 rounded-md border border-zinc-600 bg-zinc-950 p-0.5">
                      <button
                        type="button"
                        onClick={() => setCommentaryLang("tr")}
                        className={`rounded px-2 py-1 text-[11px] font-medium transition-colors ${
                          commentaryLang === "tr"
                            ? "bg-violet-600 text-white"
                            : "text-zinc-400 hover:text-zinc-200"
                        }`}
                      >
                        TR
                      </button>
                      <button
                        type="button"
                        onClick={() => setCommentaryLang("en")}
                        className={`rounded px-2 py-1 text-[11px] font-medium transition-colors ${
                          commentaryLang === "en"
                            ? "bg-violet-600 text-white"
                            : "text-zinc-400 hover:text-zinc-200"
                        }`}
                      >
                        EN
                      </button>
                    </div>
                  </div>
                  {!analysis ? (
                    <p className="mt-1 text-[11px] font-medium text-amber-200/95">
                      {commentaryLang === "en"
                        ? "Missing pooled odds — short commentary mode"
                        : "Oran verisi eksik — kisa ozet modu"}
                    </p>
                  ) : null}
                  <div className="mt-2 space-y-2.5 text-sm leading-relaxed text-zinc-100">
                    {matchCommentary.paragraphs.map((para, idx) => (
                      <p key={idx}>{para}</p>
                    ))}
                  </div>
                  <p className="mt-3 border-t border-zinc-700 pt-2 text-[11px] leading-snug text-zinc-400">
                    {matchCommentary.footnote}
                  </p>
                </div>
              ) : null}

              {sport === "ufc" ? (
                <div className="mt-3 grid gap-2 sm:grid-cols-2">
                  <FighterFightHistory fighterName={selectedFight.home_team} />
                  <FighterFightHistory fighterName={selectedFight.away_team} />
                </div>
              ) : null}

              {analysis ? (
                <>
                  <div className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
                    <div className="rounded-md border border-zinc-800 p-3">
                      <div className="flex items-center justify-between mb-2">
                        <p className="font-medium">{selectedFight.home_team}</p>
                        {sport === "ufc" ? (
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedFighter(selectedFight.home_team);
                              setShowFighterDetails(true);
                            }}
                            className="text-xs px-2 py-1 rounded border border-emerald-600/30 bg-emerald-600/10 text-emerald-400 hover:bg-emerald-600/20 transition-colors"
                          >
                            Detaylar
                          </button>
                        ) : null}
                      </div>
                      <p className="mt-1 text-zinc-300">
                        Ortalama oran: {analysis.homePrice}
                      </p>
                      <p className="text-zinc-300">
                        Piyasa kazanma: %{analysis.homeWinMarket}
                      </p>
                      <p className="text-zinc-300">
                        AI tahmini kazanma: %{analysis.homeWinAi}
                      </p>
                      {analysis.homeBest ? (
                        <p className="text-zinc-400">
                          En iyi oran: {analysis.homeBest.price} ({analysis.homeBest.book})
                        </p>
                      ) : null}
                      {sport === "ufc" ? (
                        <>
                          <p className="mt-2 text-zinc-300">
                            AI bitiris - KO/TKO: %{analysis.homeFinish.koTko}
                          </p>
                          <p className="text-zinc-300">
                            AI bitiris - Submission: %{analysis.homeFinish.submission}
                          </p>
                          <p className="text-zinc-300">
                            AI bitiris - Decision: %{analysis.homeFinish.decision}
                          </p>
                        </>
                      ) : null}
                    </div>

                    <div className="rounded-md border border-zinc-800 p-3">
                      <div className="flex items-center justify-between mb-2">
                        <p className="font-medium">{selectedFight.away_team}</p>
                        {sport === "ufc" ? (
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedFighter(selectedFight.away_team);
                              setShowFighterDetails(true);
                            }}
                            className="text-xs px-2 py-1 rounded border border-emerald-600/30 bg-emerald-600/10 text-emerald-400 hover:bg-emerald-600/20 transition-colors"
                          >
                            Detaylar
                          </button>
                        ) : null}
                      </div>
                      <p className="mt-1 text-zinc-300">
                        Ortalama oran: {analysis.awayPrice}
                      </p>
                      <p className="text-zinc-300">
                        Piyasa kazanma: %{analysis.awayWinMarket}
                      </p>
                      <p className="text-zinc-300">
                        AI tahmini kazanma: %{analysis.awayWinAi}
                      </p>
                      {analysis.awayBest ? (
                        <p className="text-zinc-400">
                          En iyi oran: {analysis.awayBest.price} ({analysis.awayBest.book})
                        </p>
                      ) : null}
                      {sport === "ufc" ? (
                        <>
                          <p className="mt-2 text-zinc-300">
                            AI bitiris - KO/TKO: %{analysis.awayFinish.koTko}
                          </p>
                          <p className="text-zinc-300">
                            AI bitiris - Submission: %{analysis.awayFinish.submission}
                          </p>
                          <p className="text-zinc-300">
                            AI bitiris - Decision: %{analysis.awayFinish.decision}
                          </p>
                        </>
                      ) : null}
                    </div>
                  </div>

                  <div className="mt-3 rounded-md border border-emerald-600/40 bg-emerald-600/10 p-3 text-sm text-emerald-100">
                    <p className="font-semibold">AI Onerisi</p>
                    <p className="mt-1">
                      En olasi kazanan: <span className="font-medium">{analysis.aiWinnerName}</span> (%{analysis.aiWinnerPct})
                    </p>
                    {sport === "ufc" ? (
                      <p>
                        En olasi bitis sekli:{" "}
                        <span className="font-medium">{analysis.aiTopFinish.label}</span> (%{analysis.aiTopFinish.pct})
                      </p>
                    ) : (
                      <p className="text-emerald-200/90">
                        NBA modunda sadece moneyline (H2H) tahmini; bitis yontemi ve round onerileri
                        MMA icin gecerlidir.
                      </p>
                    )}
                    <p>
                      Guven seviyesi: <span className="font-medium">{analysis.confidence}</span>
                    </p>
                    <p>
                      Onerilen oran:{" "}
                      <span className="font-medium">
                        {analysis.aiWinnerOdds ? analysis.aiWinnerOdds.toFixed(2) : "-"}
                      </span>
                      {analysis.aiWinnerBook ? ` (${analysis.aiWinnerBook})` : ""}
                    </p>
                    <p>
                      AI - piyasa farki: <span className="font-medium">%{analysis.edgeVsMarket}</span>{" "}
                      {analysis.edgeVsMarket > 0 ? "(degerli taraf olabilir)" : "(piyasa ile yakin)"}
                    </p>
                  </div>

                  {sport === "ufc" ? (
                    <div className="mt-3 rounded-md border border-sky-500/30 bg-sky-500/10 p-3 text-sm text-sky-100">
                      <p className="font-semibold">Tahmini round alt / ust (AI)</p>
                      <p className="mt-1 text-xs text-sky-200/80">
                        Bookmaker verisinde bu market yok; iki tarafin bitiris modelinin
                        ortalamasindan tahmin. Bilgi amacli, garanti degildir.
                      </p>
                      <ul className="mt-2 space-y-2">
                        {buildRoundPropSuggestions(
                          blendFinishModel(analysis.homeFinish, analysis.awayFinish)
                        ).map((row, idx) => (
                          <li
                            key={`${row.market}-${idx}`}
                            className="rounded border border-sky-500/20 bg-sky-950/40 px-2 py-1.5 text-xs"
                          >
                            <span className="font-medium text-sky-50">{row.market}</span>
                            <span className="mx-1 text-sky-300">—</span>
                            <span className="text-sky-200">{row.pick}</span>
                            <span className="text-sky-400"> (~%{row.confidence})</span>
                            <p className="mt-0.5 text-[11px] text-sky-300/90">{row.note}</p>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : null}
                </>
              ) : (
                <p className="mt-3 text-sm text-zinc-300">
                  Bu mac icin yeterli bookmaker verisi yok.
                </p>
              )}

              {sport === "nba" ? (
                <NbaPlayerPropsExplorer
                  key={selectedFight.id}
                  eventId={selectedFight.id}
                  homeTeam={selectedFight.home_team}
                  awayTeam={selectedFight.away_team}
                />
              ) : null}
            </div>
          ) : null}

          {!selectedFight ? (
            <p className="rounded-md border border-zinc-800 bg-zinc-950 p-3 text-sm text-zinc-300">
              Bu filtrede mac yok. Fikstur filtresini 30 gun veya Tum gelecek
              maclar olarak degistirebilirsin.
            </p>
          ) : null}
        </div>
      ) : null}

      <div className="mt-4 rounded-md border border-amber-500/30 bg-amber-500/10 p-3 text-sm text-amber-100">
        <p className="font-semibold">AI Kuponu (Secili Fikstur)</p>
        <p className="mt-1 text-amber-50">
          Kural: 2-3 macli kuponlarda minimum oran 1.40, 4+ macli kuponlarda minimum oran 1.30.
        </p>
        {couponSet.length > 0 ? (
          <>
            <p className="mt-1 text-amber-50">
              Birden fazla kupon dusukten yuksek orana dogru siralanir. Her kuponda
              en guvenli secimler ustte gelir.
            </p>
            <div className="mt-3 space-y-3">
              {couponSet.map((coupon) => (
                <div key={coupon.title} className="rounded-md border border-amber-400/30 bg-amber-500/5 p-3">
                  <p className="font-medium">
                    {coupon.title} - {coupon.matchCount} mac
                  </p>
                  <div className="mt-1 space-y-1 text-amber-100">
                    {coupon.picks.map((pick, index) => (
                      <p key={pick.fight.id}>
                        {index + 1}) {pick.label} - oran {pick.odds?.toFixed(2) ?? "-"} | AI %{pick.aiPct}
                      </p>
                    ))}
                  </div>
                  <p className="mt-2">
                    Toplam oran: <span className="font-semibold">{coupon.totalOdds}</span> | Tahmini tutma:{" "}
                    <span className="font-semibold">%{coupon.estimatedHit}</span>
                  </p>
                </div>
              ))}
            </div>
          </>
        ) : (
          <p className="mt-1 text-amber-200">
            Bu fikstur filtresinde minimum oran kosulunu saglayan yeterli mac yok.
          </p>
        )}
      </div>

      {sport === "ufc" ? <UfcNewsFeed /> : null}

      <div className="mt-4 rounded-md border border-zinc-800 bg-zinc-950 p-3 text-sm text-zinc-300">
        <p className="font-semibold text-zinc-100">BataBet AI Analiz Merkezi</p>
        <p className="mt-1">
          BataBet burada: mac analizi, kupon stratejisi ve AI tabanli bitis senaryolari
          tek ekranda.
        </p>
      </div>

      {sport === "ufc" && showFighterDetails ? (
        <div className="mt-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-lg font-semibold">Dövüşçü Detayları</h3>
            <button
              type="button"
              onClick={() => setShowFighterDetails(false)}
              className="text-xs px-3 py-1 rounded border border-zinc-700 bg-zinc-800 hover:bg-zinc-700 transition-colors"
            >
              Kapat
            </button>
          </div>
          <FighterDetails fighterName={selectedFighter} isActive={true} />
        </div>
      ) : null}

      <div className="mt-4">
        <BettingRecommendations analyzedFights={analyzedFixtureFights} sport={sport} />
      </div>
    </section>
  );
}

