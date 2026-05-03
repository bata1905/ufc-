export type FightOrganization = "UFC" | "OTHER";

export type PastFightMethod = "KO/TKO" | "Submission" | "Decision" | "NC";

export type PastFight = {
  id: string;
  dateISO: string;
  organization: FightOrganization;
  orgLabel: string;
  opponent: string;
  result: "W" | "L" | "D";
  method: PastFightMethod;
  round: number | null;
  detail: string;
};

function hashString(input: string): number {
  let hash = 0;
  for (let i = 0; i < input.length; i += 1) {
    hash = (hash * 31 + input.charCodeAt(i)) >>> 0;
  }
  return hash;
}

function pick<T>(arr: T[], seed: number): T {
  return arr[seed % arr.length];
}

const OTHER_ORGS = [
  "Bellator",
  "PFL",
  "ONE",
  "LFA",
  "Cage Warriors",
  "ACA",
  "KSW",
  "RIZIN",
];

const OPPONENT_POOL = [
  "Alex Martinez",
  "Jordan Lee",
  "Chris Silva",
  "Tyler Brooks",
  "Sam Ortiz",
  "Nick Hansen",
  "Ryan Cole",
  "Marcus Webb",
  "Derek Shaw",
  "Ethan Park",
];

/** İsim bazlı tutarlı demo geçmiş — API başarısız olunca yedek olarak kullanılır. */
export function generateFightHistory(fighterName: string, count = 10): PastFight[] {
  const seed = hashString(fighterName);
  const fights: PastFight[] = [];
  const now = new Date();

  for (let i = 0; i < count; i += 1) {
    const s = seed + i * 7919;
    const isUfc = s % 100 < 72;
    const org: FightOrganization = isUfc ? "UFC" : "OTHER";
    const orgLabel = isUfc ? "UFC" : pick(OTHER_ORGS, s);
    const won = (s >> 3) % 100 < 68;
    const methodRoll = s % 100;
    let method: PastFightMethod;
    let round: number | null;
    if (methodRoll < 38) {
      method = "KO/TKO";
      round = 1 + (s % 3);
    } else if (methodRoll < 58) {
      method = "Submission";
      round = 1 + (s % 4);
    } else if (methodRoll < 96) {
      method = "Decision";
      round = null;
    } else {
      method = "NC";
      round = null;
    }

    const opponent = `${pick(OPPONENT_POOL, s + 11)}`;
    const daysAgo = 45 + (s % 200) + i * 38;
    const d = new Date(now);
    d.setDate(d.getDate() - daysAgo);

    const detail =
      method === "Decision"
        ? "Unanimous Decision"
        : method === "NC"
          ? "No Contest"
          : `R${round} - ${method}`;

    fights.push({
      id: `${fighterName}-${i}-${s}`,
      dateISO: d.toISOString(),
      organization: org,
      orgLabel,
      opponent,
      result: won ? "W" : "L",
      method,
      round,
      detail,
    });
  }

  return fights.sort((a, b) => new Date(b.dateISO).getTime() - new Date(a.dateISO).getTime());
}

export function filterHistory(
  fights: PastFight[],
  filter: "all" | "ufc" | "other"
): PastFight[] {
  if (filter === "ufc") return fights.filter((f) => f.organization === "UFC");
  if (filter === "other") return fights.filter((f) => f.organization === "OTHER");
  return fights;
}
