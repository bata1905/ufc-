import type { FightOrganization, PastFight, PastFightMethod } from "@/lib/fight-history";

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function str(value: unknown): string {
  if (value == null) return "";
  return String(value).trim();
}

/** İsimleri karşılaştır: tırnak / küçük harf / soyad eşleşmesi */
export function namesLikelyMatch(canonical: string, candidate: string): boolean {
  const strip = (s: string) =>
    s
      .toLowerCase()
      .replace(/['']/g, "")
      .replace(/\s+/g, " ")
      .trim();
  const a = strip(canonical);
  const b = strip(candidate);
  if (!a || !b) return false;
  if (a === b) return true;
  if (a.includes(b) || b.includes(a)) return true;
  const ta = a.split(" ");
  const tb = b.split(" ");
  if (ta.length >= 2 && tb.length >= 2) {
    return ta[0] === tb[0] && ta[ta.length - 1] === tb[tb.length - 1];
  }
  return false;
}

function extractCornerNames(fight: Record<string, unknown>): [string, string] | null {
  const totals = asRecord(fight.totals);
  if (totals) {
    const f1 = asRecord(totals.fighter1);
    const f2 = asRecord(totals.fighter2);
    const n1 = str(f1?.fighter);
    const n2 = str(f2?.fighter);
    if (n1 && n2) return [n1, n2];
  }

  const pairs: [unknown, unknown][] = [
    [fight.red_fighter, fight.blue_fighter],
    [fight.R_fighter, fight.B_fighter],
    [fight.fighter_1, fight.fighter_2],
    [fight.fighter1, fight.fighter2],
  ];
  for (const [x, y] of pairs) {
    const n1 = str(x);
    const n2 = str(y);
    if (n1 && n2) return [n1, n2];
  }
  return null;
}

function inferWinnerFromTotals(
  fight: Record<string, unknown>,
  n1: string,
  n2: string
): string | null {
  const totals = asRecord(fight.totals);
  if (!totals) return null;
  const t1 = asRecord(totals.fighter1);
  const t2 = asRecord(totals.fighter2);
  const r1 = str(t1?.result).toUpperCase();
  const r2 = str(t2?.result).toUpperCase();
  if (r1 === "W") return n1;
  if (r2 === "W") return n2;
  if (r1 === "D" || r2 === "D") return "Draw";
  const w1 = str(t1?.winner).toLowerCase();
  const w2 = str(t2?.winner).toLowerCase();
  if (w1 === "yes" || w1 === "true" || w1 === "win") return n1;
  if (w2 === "yes" || w2 === "true" || w2 === "win") return n2;
  return null;
}

function parseMethod(raw: string): PastFightMethod {
  const m = raw.toLowerCase();
  if (!m || m.includes("no contest")) return "NC";
  if (m.includes("ko") || m.includes("tko")) return "KO/TKO";
  if (m.includes("sub")) return "Submission";
  if (m.includes("draw")) return "Decision";
  if (m.includes("dec") || m.includes("unanimous") || m.includes("majority") || m.includes("split"))
    return "Decision";
  return "Decision";
}

function parseRound(fight: Record<string, unknown>): number | null {
  const r = fight.round ?? fight.ROUND ?? fight.finish_round;
  if (r == null || r === "") return null;
  const n = Number(r);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : null;
}

function parseDateISO(fight: Record<string, unknown>): string {
  const candidates = [
    fight.date,
    fight.event_date,
    fight.Date,
    fight.eventDate,
    asRecord(fight.event)?.date,
    asRecord(fight.event)?.event_date,
  ];
  for (const c of candidates) {
    const s = str(c);
    if (!s) continue;
    const t = Date.parse(s);
    if (!Number.isNaN(t)) return new Date(t).toISOString();
  }
  return new Date(0).toISOString();
}

function eventLabel(fight: Record<string, unknown>): string {
  const ev = asRecord(fight.event);
  return (
    str(fight.event_name) ||
    str(fight.Event) ||
    str(fight.title) ||
    str(ev?.name) ||
    str(ev?.title) ||
    "UFC"
  );
}

function classifyOrg(eventName: string): { organization: FightOrganization; orgLabel: string } {
  const e = eventName.toLowerCase();
  if (e.includes("bellator")) return { organization: "OTHER", orgLabel: "Bellator" };
  if (e.includes("pfl")) return { organization: "OTHER", orgLabel: "PFL" };
  if (/^one\s|^one:/i.test(e) || e.includes("one championship"))
    return { organization: "OTHER", orgLabel: "ONE" };
  if (e.includes("rizin")) return { organization: "OTHER", orgLabel: "RIZIN" };
  if (e.includes("aca ") || e.includes("aca:")) return { organization: "OTHER", orgLabel: "ACA" };
  if (e.includes("ksw")) return { organization: "OTHER", orgLabel: "KSW" };
  if (e.includes("cage warriors")) return { organization: "OTHER", orgLabel: "Cage Warriors" };
  if (e.includes("lfa")) return { organization: "OTHER", orgLabel: "LFA" };
  if (e.includes("ufc") || e.includes("dwcs") || e.includes("contender"))
    return { organization: "UFC", orgLabel: "UFC" };
  return { organization: "UFC", orgLabel: "UFC" };
}

/**
 * UFC Stats API (veya aynı şemayı kullanan bir ayna) fight kaydını PastFight'a çevirir.
 * fighterName: aranan dövüşçü (Odds API ismi).
 */
export function mapApiFightToPastFight(
  fighterName: string,
  fight: unknown,
  index: number
): PastFight | null {
  const f = asRecord(fight);
  if (!f) return null;

  const corners = extractCornerNames(f);
  if (!corners) return null;
  const [n1, n2] = corners;

  let selfName: string;
  let opponentName: string;
  if (namesLikelyMatch(fighterName, n1)) {
    selfName = n1;
    opponentName = n2;
  } else if (namesLikelyMatch(fighterName, n2)) {
    selfName = n2;
    opponentName = n1;
  } else {
    return null;
  }

  const methodRaw =
    str(f.method) || str(f.Method) || str(f.finish_method) || str(f.result_details) || "Decision";
  const method = parseMethod(methodRaw);

  let winner = str(f.winner || f.Winner || f.winning_fighter);
  if (!winner) winner = inferWinnerFromTotals(f, n1, n2) ?? "";

  const rawLower = methodRaw.toLowerCase();
  let result: "W" | "L" | "D";
  if (rawLower.includes("draw") || winner.toLowerCase() === "draw") {
    result = "D";
  } else if (rawLower.includes("no contest")) {
    result = "D";
  } else if (!winner) {
    return null;
  } else if (namesLikelyMatch(winner, selfName)) {
    result = "W";
  } else if (namesLikelyMatch(winner, opponentName)) {
    result = "L";
  } else {
    return null;
  }

  const round = parseRound(f);
  const evt = eventLabel(f);
  const { organization, orgLabel } = classifyOrg(evt);
  const id = str(f.id) || str(f.fight_id) || str(f._id) || `api-${index}-${opponentName}`;

  const detail =
    method === "Decision"
      ? methodRaw || "Decision"
      : method === "NC"
        ? methodRaw || "NC"
        : round != null
          ? `R${round} — ${methodRaw || method}`
          : methodRaw || String(method);

  return {
    id,
    dateISO: parseDateISO(f),
    organization,
    orgLabel,
    opponent: opponentName,
    result,
    method,
    round,
    detail: evt ? `${evt} — ${detail}` : detail,
  };
}
