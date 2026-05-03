/** Son N mac + kitap cizgisine gore basit "ladder" onerisi (bilgi amacli). */

export type LadderPick = {
  stat: "points";
  player: string;
  bookLine: number;
  last5: number[];
  hitsOverStrict: number;
  hitsUnderStrict: number;
  suggestion: "over" | "under" | "none";
  suggestedLine: number | null;
  noteTr: string;
};

function roundHalf(x: number): number {
  return Math.round(x * 2) / 2;
}

/**
 * Kitap Over cizgisi L: son 5 macda `> L` en az 4 kez ise Over (L - 1) oner (or. 22.5 -> 21.5).
 * Under icin: `< L` en az 4 kez ise Under (L + 1).
 */
export function evaluatePointsLadder(last5: number[], bookLine: number): Omit<LadderPick, "player" | "stat"> {
  const L = bookLine;
  const hitsOver = last5.filter((p) => p > L).length;
  const hitsUnder = last5.filter((p) => p < L).length;

  if (hitsOver >= 4) {
    const suggested = roundHalf(L - 1);
    return {
      bookLine: L,
      last5,
      hitsOverStrict: hitsOver,
      hitsUnderStrict: hitsUnder,
      suggestion: "over",
      suggestedLine: suggested,
      noteTr: `Son 5 macin ${hitsOver} unde ${L} ustunu gecti; daha yumusak cizgi icin Over ${suggested} dusunulebilir (otomatik kural, garanti degil).`,
    };
  }

  if (hitsUnder >= 4) {
    const suggested = roundHalf(L + 1);
    return {
      bookLine: L,
      last5,
      hitsOverStrict: hitsOver,
      hitsUnderStrict: hitsUnder,
      suggestion: "under",
      suggestedLine: suggested,
      noteTr: `Son 5 macin ${hitsUnder} unde ${L} altinda kaldi; Under ${suggested} senaryosu (otomatik kural, garanti degil).`,
    };
  }

  return {
    bookLine: L,
    last5,
    hitsOverStrict: hitsOver,
    hitsUnderStrict: hitsUnder,
    suggestion: "none",
    suggestedLine: null,
    noteTr: `Son 5 macda ${L} ust/alt dengesi belirgin degil (${hitsOver} ust, ${hitsUnder} alt, digeri esit veya L).`,
  };
}

export function median(nums: number[]): number {
  if (!nums.length) return NaN;
  const s = [...nums].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
}
