"use client";

import { useMemo } from "react";
import type { SportBranch } from "@/lib/sport-branch";

type BetRecommendation = {
  id: string;
  type: "moneyline" | "method" | "round" | "prop";
  description: string;
  fighter: string;
  odds: number;
  confidence: number;
  reasoning: string;
  riskLevel: "low" | "medium" | "high";
  expectedValue: number;
};

type FinishModel = {
  koTko: number;
  submission: number;
  decision: number;
};

type FightOdds = {
  id: string;
};

type AnalyzedFight = {
  fight: FightOdds;
  aiWinnerName: string;
  aiWinnerPct: number;
  aiTopFinish: { label: string; pct: number };
  aiWinnerOdds: number | null;
  aiWinnerBook: string | null;
  edgeVsMarket: number;
  confidence: string;
  homePrice: number;
  awayPrice: number;
  homeFinish: FinishModel;
  awayFinish: FinishModel;
};

type BettingRecommendationsProps = {
  analyzedFights: AnalyzedFight[];
  sport: SportBranch;
};

export default function BettingRecommendations({
  analyzedFights,
  sport,
}: BettingRecommendationsProps) {
  const recommendations = useMemo(() => {
    const recs: BetRecommendation[] = [];

    analyzedFights.forEach((fight) => {
      if (!fight.aiWinnerOdds) return;

      // Moneyline bahis önerisi
      const moneylineRec: BetRecommendation = {
        id: `${fight.fight.id}-moneyline`,
        type: "moneyline",
        description: `${fight.aiWinnerName} kazanır`,
        fighter: fight.aiWinnerName,
        odds: fight.aiWinnerOdds,
        confidence: fight.aiWinnerPct,
        reasoning: `AI tahmini %${fight.aiWinnerPct} kazanma ihtimali. Piyasadan %${fight.edgeVsMarket} daha yüksek değer görüyor.`,
        riskLevel: fight.aiWinnerPct >= 75 ? "low" : fight.aiWinnerPct >= 65 ? "medium" : "high",
        expectedValue: ((fight.aiWinnerPct / 100) * fight.aiWinnerOdds - 1) * 100,
      };

      recs.push(moneylineRec);

      // Bitiş yöntemi bahis önerisi (sadece MMA)
      if (sport === "ufc" && fight.aiTopFinish.pct >= 40) {
        const methodRec: BetRecommendation = {
          id: `${fight.fight.id}-method`,
          type: "method",
          description: `Maç ${fight.aiTopFinish.label} ile biter`,
          fighter: fight.aiWinnerName,
          odds: fight.aiWinnerOdds * 1.8, // Tahmini oran
          confidence: fight.aiTopFinish.pct,
          reasoning: `AI modeline göre en olası bitiş yöntemi: %${fight.aiTopFinish.pct}`,
          riskLevel: fight.aiTopFinish.pct >= 50 ? "medium" : "high",
          expectedValue: ((fight.aiTopFinish.pct / 100) * (fight.aiWinnerOdds * 1.8) - 1) * 100,
        };

        recs.push(methodRec);
      }

      // Değer bahis önerisi (piyasa farkı yüksek olanlar)
      if (fight.edgeVsMarket >= 5 && fight.aiWinnerOdds >= 1.5) {
        const valueRec: BetRecommendation = {
          id: `${fight.fight.id}-value`,
          type: "moneyline",
          description: `Değer bahis: ${fight.aiWinnerName} kazanır`,
          fighter: fight.aiWinnerName,
          odds: fight.aiWinnerOdds,
          confidence: fight.aiWinnerPct,
          reasoning: `Piyasa farkı %${fight.edgeVsMarket} - AI piyasadan daha olası görüyor`,
          riskLevel: "medium",
          expectedValue: ((fight.aiWinnerPct / 100) * fight.aiWinnerOdds - 1) * 100,
        };

        recs.push(valueRec);
      }
    });

    // Önerileri değer ve güvenilirliğe göre sırala
    return recs
      .filter((rec) => rec.expectedValue > 0) // Sadece pozitif EV olanlar
      .sort((a, b) => b.expectedValue - a.expectedValue)
      .slice(0, 8); // Top 8 öneri
  }, [analyzedFights, sport]);

  const getRiskColor = (risk: string) => {
    switch (risk) {
      case "low":
        return "text-green-400 border-green-400/30 bg-green-400/10";
      case "medium":
        return "text-yellow-400 border-yellow-400/30 bg-yellow-400/10";
      case "high":
        return "text-red-400 border-red-400/30 bg-red-400/10";
      default:
        return "text-zinc-400 border-zinc-400/30 bg-zinc-400/10";
    }
  };

  const getTypeLabel = (type: string) => {
    switch (type) {
      case "moneyline":
        return "Moneyline";
      case "method":
        return "Bitiş Yöntemi";
      case "round":
        return "Round";
      case "prop":
        return "Prop";
      default:
        return type;
    }
  };

  if (recommendations.length === 0) {
    return (
      <div className="rounded-lg border border-zinc-800 bg-zinc-900 p-5">
        <h2 className="text-lg font-semibold mb-4">Bahis Önerileri</h2>
        <p className="text-sm text-zinc-400">
          Şu an için gösterilecek bahis önerisi yok. Daha fazla maç verisi geldiğinde öneriler burada görünecek.
        </p>
      </div>
    );
  }

  return (
    <div className="rounded-lg border border-zinc-800 bg-zinc-900 p-5">
      <h2 className="text-lg font-semibold mb-4">AI Bahis Önerileri</h2>
      
      <div className="mb-4 p-3 rounded-md border border-blue-500/30 bg-blue-500/10">
        <p className="text-sm text-blue-100">
          <span className="font-semibold">Not:</span> Bu öneriler AI tahminlerine dayanmaktadır. 
          Expected Value (EV) &gt; 0 olan bahisler gösterilmektedir. Yüksek EV = daha iyi değer.
        </p>
      </div>

      <div className="space-y-3">
        {recommendations.map((rec) => (
          <div
            key={rec.id}
            className="rounded-md border border-zinc-800 bg-zinc-950 p-4 hover:border-zinc-700 transition-colors"
          >
            <div className="flex items-start justify-between mb-2">
              <div className="flex-1">
                <div className="flex items-center gap-2 mb-1">
                  <span className="text-xs px-2 py-1 rounded border bg-zinc-800 border-zinc-700">
                    {getTypeLabel(rec.type)}
                  </span>
                  <span className={`text-xs px-2 py-1 rounded border ${getRiskColor(rec.riskLevel)}`}>
                    {rec.riskLevel === "low" ? "Düşük" : rec.riskLevel === "medium" ? "Orta" : "Yüksek"} Risk
                  </span>
                </div>
                <h3 className="font-medium text-white">{rec.description}</h3>
                <p className="text-sm text-zinc-400 mt-1">
                  {sport === "nba" ? "Takım / taraf:" : "Dövüşçü:"} {rec.fighter}
                </p>
              </div>
              <div className="text-right ml-4">
                <p className="text-lg font-bold text-emerald-400">{rec.odds.toFixed(2)}</p>
                <p className="text-xs text-zinc-400">Oran</p>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-3 text-xs">
              <div>
                <p className="text-zinc-400">Güven</p>
                <p className="font-medium text-white">%{rec.confidence}</p>
              </div>
              <div>
                <p className="text-zinc-400">Expected Value</p>
                <p className={`font-medium ${rec.expectedValue >= 10 ? "text-emerald-400" : rec.expectedValue >= 5 ? "text-yellow-400" : "text-zinc-400"}`}>
                  %{rec.expectedValue.toFixed(1)}
                </p>
              </div>
              <div className="col-span-2 sm:col-span-2">
                <p className="text-zinc-400">Gerekçe</p>
                <p className="text-zinc-300">{rec.reasoning}</p>
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="mt-4 p-3 rounded-md border border-amber-500/30 bg-amber-500/10">
        <p className="text-xs text-amber-200">
          <span className="font-semibold">Yasal Uyarı:</span> Bu öneriler sadece eğlence amaçlıdır. 
          bahis oynamak finansal risk içerir ve kaybetme riski vardır. Lütfen sorumlu davranın.
        </p>
      </div>
    </div>
  );
}
