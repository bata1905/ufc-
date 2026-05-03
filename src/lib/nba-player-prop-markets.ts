/**
 * The Odds API — NBA / NCAAB / WNBA player prop market keys.
 * @see https://the-odds-api.com/sports-odds-data/betting-markets.html
 */
export const NBA_PLAYER_PROP_MARKET_KEYS = [
  "player_points",
  "player_points_q1",
  "player_rebounds",
  "player_rebounds_q1",
  "player_assists",
  "player_assists_q1",
  "player_threes",
  "player_blocks",
  "player_steals",
  "player_blocks_steals",
  "player_turnovers",
  "player_points_rebounds_assists",
  "player_points_rebounds",
  "player_points_assists",
  "player_rebounds_assists",
  "player_field_goals",
  "player_frees_made",
  "player_frees_attempts",
  "player_first_basket",
  "player_first_team_basket",
  "player_double_double",
  "player_triple_double",
  "player_method_of_first_basket",
  "player_fantasy_points",
  "player_points_alternate",
  "player_rebounds_alternate",
  "player_assists_alternate",
  "player_blocks_alternate",
  "player_steals_alternate",
  "player_turnovers_alternate",
  "player_threes_alternate",
  "player_points_assists_alternate",
  "player_points_rebounds_alternate",
  "player_rebounds_assists_alternate",
  "player_points_rebounds_assists_alternate",
  "player_fantasy_points_alternate",
] as const;

export const NBA_PLAYER_PROP_MARKET_LABELS: Record<string, string> = {
  player_points: "Sayi (O/U)",
  player_points_q1: "1. ceyrek sayi",
  player_rebounds: "Ribaund",
  player_rebounds_q1: "1. ceyrek ribaund",
  player_assists: "Asist",
  player_assists_q1: "1. ceyrek asist",
  player_threes: "Ucluk",
  player_blocks: "Blok",
  player_steals: "Top calma",
  player_blocks_steals: "Blok + top calma",
  player_turnovers: "Top kaybi",
  player_points_rebounds_assists: "PRA",
  player_points_rebounds: "Sayi + ribaund",
  player_points_assists: "Sayi + asist",
  player_rebounds_assists: "Ribaund + asist",
  player_field_goals: "Saha isabeti (FGM)",
  player_frees_made: "Serbest atis isabet",
  player_frees_attempts: "Serbest atis denemesi",
  player_first_basket: "Ilk sayi (oyuncu)",
  player_first_team_basket: "Takimin ilk sayisi",
  player_double_double: "Double-double",
  player_triple_double: "Triple-double",
  player_method_of_first_basket: "Ilk sayi sekli",
  player_fantasy_points: "Fantasy puani",
  player_points_alternate: "Sayi (alternatif)",
  player_rebounds_alternate: "Ribaund (alt.)",
  player_assists_alternate: "Asist (alt.)",
  player_blocks_alternate: "Blok (alt.)",
  player_steals_alternate: "Top calma (alt.)",
  player_turnovers_alternate: "Top kaybi (alt.)",
  player_threes_alternate: "Ucluk (alt.)",
  player_points_assists_alternate: "Sayi+asist (alt.)",
  player_points_rebounds_alternate: "Sayi+ribaund (alt.)",
  player_rebounds_assists_alternate: "Ribaund+asist (alt.)",
  player_points_rebounds_assists_alternate: "PRA (alt.)",
  player_fantasy_points_alternate: "Fantasy (alt.)",
};

export function chunkMarkets<T>(arr: readonly T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < arr.length; i += size) {
    out.push(arr.slice(i, i + size) as T[]);
  }
  return out;
}
