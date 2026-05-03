export type SportBranch = "ufc" | "nba";

export const SPORT_ODDS_KEYS: Record<SportBranch, string> = {
  ufc: "mma_mixed_martial_arts",
  nba: "basketball_nba",
};

export function parseSportBranch(value: string | null): SportBranch | null {
  if (value === "ufc" || value === "nba") return value;
  return null;
}
