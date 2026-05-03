export type FinishModel = {
  koTko: number;
  submission: number;
  decision: number;
};

export type RoundSuggestion = {
  market: string;
  pick: "Over" | "Under";
  confidence: number;
  note: string;
};

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

/** İki dövüşçünün bitiriş dağılımının ortalaması → maç süresi beklentisi */
export function blendFinishModel(a: FinishModel, b: FinishModel): FinishModel {
  return {
    koTko: Number(((a.koTko + b.koTko) / 2).toFixed(1)),
    submission: Number(((a.submission + b.submission) / 2).toFixed(1)),
    decision: Number(((a.decision + b.decision) / 2).toFixed(1)),
  };
}

/**
 * Gerçek bookmaker round marketi yokken AI bitiriş yüzdelerinden
 * tahmini round alt/üst önerileri (demo oranlar).
 */
export function buildRoundPropSuggestions(f: FinishModel): RoundSuggestion[] {
  const earlyFinish = f.koTko + f.submission;
  const late = f.decision;
  const suggestions: RoundSuggestion[] = [];

  if (earlyFinish >= late + 8) {
    suggestions.push({
      market: "Toplam round 2.5 Alt",
      pick: "Under",
      confidence: clamp(Math.round(earlyFinish * 0.85), 52, 82),
      note: "Erken bitiriş (KO/Sub) ihtimali yüksek görünüyor.",
    });
    suggestions.push({
      market: "Toplam round 1.5 Alt",
      pick: "Under",
      confidence: clamp(Math.round(f.koTko * 0.9), 48, 78),
      note: "Hızlı KO senaryosu için alternatif.",
    });
  } else if (late >= earlyFinish + 5) {
    suggestions.push({
      market: "Toplam round 2.5 Üst",
      pick: "Over",
      confidence: clamp(Math.round(late * 0.82), 52, 80),
      note: "Karar veya geç round ihtimali yüksek.",
    });
    suggestions.push({
      market: "Maç mesafe (5 round) — 2.5 Üst",
      pick: "Over",
      confidence: clamp(Math.round(late * 0.75), 48, 75),
      note: "Uzayan tempo senaryosu.",
    });
  } else {
    suggestions.push({
      market: "Toplam round 2.5 Üst",
      pick: "Over",
      confidence: 56,
      note: "Bitiriş dağılımı dengeli; orta süre senaryosu.",
    });
    suggestions.push({
      market: "Toplam round 2.5 Alt",
      pick: "Under",
      confidence: 54,
      note: "Erken aksiyon ihtimali hâlâ var.",
    });
  }

  return suggestions.slice(0, 3);
}
