import { NextRequest, NextResponse } from "next/server";
import type { PastFight } from "@/lib/fight-history";
import { mapApiFightToPastFight, namesLikelyMatch } from "@/lib/ufc-stats-mapper";

const DEFAULT_BASE = "https://ufcapi.aristotle.me";

function dedupeFights(fights: PastFight[]): PastFight[] {
  const seen = new Set<string>();
  return fights.filter((f) => {
    if (seen.has(f.id)) return false;
    seen.add(f.id);
    return true;
  });
}

export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams.get("q")?.trim();
  if (!q) {
    return NextResponse.json({ ok: false, error: "Eksik parametre: q" }, { status: 400 });
  }

  const base = (process.env.UFC_STATS_API_BASE ?? DEFAULT_BASE).replace(/\/$/, "");

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 14_000);

  try {
    let resolvedName = q;

    const fightersUrl = `${base}/api/fighters?search=${encodeURIComponent(q)}&limit=10`;
    const fightersRes = await fetch(fightersUrl, {
      headers: { Accept: "application/json" },
      signal: controller.signal,
      next: { revalidate: 3600 },
    });

    if (fightersRes.ok) {
      const fightersJson: unknown = await fightersRes.json();
      const rec = fightersJson as { data?: unknown[] };
      const rows = Array.isArray(rec.data) ? rec.data : [];
      const asName = (row: unknown) => String((row as Record<string, unknown>)?.name ?? "").trim();
      const exact = rows.find((row) => namesLikelyMatch(q, asName(row)));
      const first = rows[0];
      const pick = exact ?? first;
      if (pick && asName(pick)) resolvedName = asName(pick);
    }

    const fightsUrl = `${base}/api/fights?search=${encodeURIComponent(resolvedName)}&limit=45`;
    const fightsRes = await fetch(fightsUrl, {
      headers: { Accept: "application/json" },
      signal: controller.signal,
      next: { revalidate: 3600 },
    });

    if (!fightsRes.ok) {
      const text = await fightsRes.text();
      return NextResponse.json(
        {
          ok: false,
          source: "ufc-stats-api",
          error: `Ust kaynak ${fightsRes.status}`,
          detail: text.slice(0, 400),
        },
        { status: 502 }
      );
    }

    const fightsJson: unknown = await fightsRes.json();
    const list = (fightsJson as { data?: unknown[] }).data;
    const rawList = Array.isArray(list) ? list : [];

    const mapped = rawList
      .map((row, i) => mapApiFightToPastFight(q, row, i) ?? mapApiFightToPastFight(resolvedName, row, i))
      .filter((x): x is PastFight => x != null);

    const fights = dedupeFights(mapped).sort(
      (a, b) => new Date(b.dateISO).getTime() - new Date(a.dateISO).getTime()
    );

    return NextResponse.json({
      ok: true,
      source: "ufc-stats-api",
      resolvedName,
      fights,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Bilinmeyen hata";
    return NextResponse.json(
      {
        ok: false,
        source: "ufc-stats-api",
        error: message,
      },
      { status: 502 }
    );
  } finally {
    clearTimeout(timer);
  }
}
