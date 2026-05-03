"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { NBA_PLAYER_PROP_MARKET_LABELS } from "@/lib/nba-player-prop-markets";

type Outcome = {
  name: string;
  price: number;
  point?: number;
  description?: string;
};

type Market = { key: string; outcomes?: Outcome[] };

type Bookmaker = { key: string; title: string; markets: Market[] };

type PropsPayload = {
  ok: boolean;
  error?: string;
  home_team?: string;
  away_team?: string;
  bookmakers?: Bookmaker[];
  batchesTotal?: number;
  batchesOk?: number;
  batchErrors?: Array<{ markets: string; status: number; body: string }>;
  quotaNote?: string;
};

type FlatRow = {
  book: string;
  marketKey: string;
  marketLabel: string;
  line: string;
  price: string;
};

type LadderEval = {
  bookLine: number;
  last5: number[];
  hitsOverStrict: number;
  hitsUnderStrict: number;
  suggestion: "over" | "under" | "none";
  suggestedLine: number | null;
  noteTr: string;
};

type LadderPickRow = {
  player: string;
  espnId: number | null;
  bookLine: number | null;
  ladder: LadderEval | null;
  oddsAtPick?: number | null;
  error?: string;
};

type LadderParlayLeg = {
  player: string;
  side: "over" | "under";
  line: number;
  odds: number | null;
  strength: number;
  labelTr: string;
};

type LadderParlay = {
  id: string;
  titleTr: string;
  legs: LadderParlayLeg[];
  combinedDecimal: number | null;
  noteTr: string;
};

type LadderRes = {
  ok: boolean;
  error?: string;
  book?: string;
  picks?: LadderPickRow[];
  ruleTr?: string;
  parlays?: LadderParlay[];
  parlayRuleTr?: string;
};

function formatOutcome(o: Outcome): string {
  const parts: string[] = [];
  if (o.description) parts.push(o.description);
  if (o.name) parts.push(o.name);
  if (o.point !== undefined && o.point !== null) parts.push(`@${o.point}`);
  return parts.join(" · ") || o.name;
}

export default function NbaPlayerPropsExplorer({
  eventId,
  homeTeam,
  awayTeam,
}: {
  eventId: string;
  homeTeam: string;
  awayTeam: string;
}) {
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<PropsPayload | null>(null);
  const [ladderLoading, setLadderLoading] = useState(false);
  const [ladder, setLadder] = useState<LadderRes | null>(null);
  const [filterMarket, setFilterMarket] = useState<string>("all");
  const [search, setSearch] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setData(null);
    try {
      const res = await fetch(
        `/api/odds/nba/event-props?eventId=${encodeURIComponent(eventId)}`,
        { cache: "no-store" }
      );
      const json = (await res.json()) as PropsPayload;
      setData(json);
    } catch {
      setData({ ok: false, error: "Istek basarisiz" });
    } finally {
      setLoading(false);
    }
  }, [eventId]);

  useEffect(() => {
    if (!eventId) return;
    void load();
  }, [load, eventId]);

  const loadLadder = async () => {
    setLadderLoading(true);
    setLadder(null);
    try {
      const res = await fetch(`/api/nba/ladder?eventId=${encodeURIComponent(eventId)}`, {
        cache: "no-store",
      });
      const json = (await res.json()) as LadderRes;
      setLadder(json);
    } catch {
      setLadder({ ok: false, error: "Ladder istegi basarisiz" });
    } finally {
      setLadderLoading(false);
    }
  };

  const rows = useMemo(() => {
    if (!data?.ok || !data.bookmakers?.length) return [];
    const out: FlatRow[] = [];
    for (const bm of data.bookmakers) {
      for (const m of bm.markets ?? []) {
        const label = NBA_PLAYER_PROP_MARKET_LABELS[m.key] ?? m.key;
        for (const o of m.outcomes ?? []) {
          out.push({
            book: bm.title,
            marketKey: m.key,
            marketLabel: label,
            line: formatOutcome(o),
            price: o.price > 0 ? o.price.toFixed(2) : "-",
          });
        }
      }
    }
    return out;
  }, [data]);

  const marketKeys = useMemo(() => {
    const s = new Set(rows.map((r) => r.marketKey));
    return [...s].sort((a, b) => a.localeCompare(b));
  }, [rows]);

  const filtered = useMemo(() => {
    let r = rows;
    if (filterMarket !== "all") r = r.filter((x) => x.marketKey === filterMarket);
    const q = search.trim().toLowerCase();
    if (q)
      r = r.filter(
        (x) =>
          x.line.toLowerCase().includes(q) ||
          x.book.toLowerCase().includes(q) ||
          x.marketLabel.toLowerCase().includes(q)
      );
    return r;
  }, [rows, filterMarket, search]);

  const maxShow = 400;
  const shown = filtered.slice(0, maxShow);

  return (
    <div className="mt-4 rounded-lg border border-orange-500/35 bg-zinc-900/80 p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-orange-200">Player prop oranlari</h3>
          <p className="mt-1 text-[11px] leading-snug text-zinc-500">
            The Odds API: tum NBA player marketleri (sayi, ribaund, asist, PRA, double-double,
            alternatif hatlar, vb.) US/AU kitaplarindan toplanir. Secili mac degisince tablo otomatik
            yenilenir; kotayi kontrol et.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void load()}
          disabled={loading}
          className="shrink-0 rounded-md bg-orange-600 px-3 py-2 text-xs font-semibold text-white hover:bg-orange-500 disabled:opacity-50"
        >
          {loading ? "Yukleniyor..." : data?.ok ? "Yenile" : "Prop oranlarini yukle"}
        </button>
      </div>

      {loading && !data ? (
        <p className="mt-2 text-xs text-zinc-400">Player prop tablosu yukleniyor...</p>
      ) : null}

      <div className="mt-4 rounded-md border border-violet-500/35 bg-violet-950/20 p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-xs font-semibold text-violet-200">Son 5 mac — sayi ladder onerisi</p>
            <p className="mt-0.5 text-[10px] text-zinc-500">
              ESPN son 5 reguler mac + kitabin Over cizgisi: 4+ mac &gt; cizgi ise Over (cizgi - 1); 4+
              mac &lt; cizgi ise Under (cizgi + 1). Sadece player_points; max 18 oyuncu (5&apos;li kombin
              icin aday).
            </p>
          </div>
          <button
            type="button"
            onClick={() => void loadLadder()}
            disabled={ladderLoading}
            className="shrink-0 rounded-md bg-violet-600 px-3 py-2 text-xs font-semibold text-white hover:bg-violet-500 disabled:opacity-50"
          >
            {ladderLoading ? "Hesaplaniyor..." : "Ladder onerilerini yukle"}
          </button>
        </div>
        {ladder && !ladder.ok ? (
          <p className="mt-2 text-xs text-red-300">{ladder.error}</p>
        ) : null}
        {ladder?.ok ? (
          <>
            <p className="mt-2 text-[10px] text-zinc-500">{ladder.ruleTr}</p>
            <p className="text-[10px] text-zinc-500">Kaynak kitap: {ladder.book}</p>
            <ul className="mt-2 max-h-52 space-y-2 overflow-y-auto text-[11px]">
              {(ladder.picks ?? [])
                .filter((p) => p.ladder && p.ladder.suggestion !== "none")
                .map((p) => (
                  <li
                    key={p.player}
                    className="rounded border border-violet-500/25 bg-zinc-950/60 px-2 py-1.5 text-zinc-200"
                  >
                    <span className="font-medium text-violet-100">{p.player}</span>
                    <span className="text-zinc-500"> — kitap Over </span>
                    <span className="text-zinc-300">{p.bookLine}</span>
                    <span className="text-zinc-500"> — son 5: </span>
                    <span className="text-zinc-300">{p.ladder?.last5.join(", ")}</span>
                    <br />
                    <span className="text-emerald-300/95">
                      {p.ladder?.suggestion === "over"
                        ? `Oneri: Over ${p.ladder?.suggestedLine}`
                        : `Oneri: Under ${p.ladder?.suggestedLine}`}
                      {p.oddsAtPick != null && p.oddsAtPick > 1 ? (
                        <span className="text-zinc-400"> — @ {p.oddsAtPick.toFixed(2)}</span>
                      ) : null}
                    </span>
                    <p className="mt-0.5 text-[10px] text-zinc-500">{p.ladder?.noteTr}</p>
                  </li>
                ))}
            </ul>
            {ladder.parlays?.length ? (
              <div className="mt-3 space-y-2 border-t border-violet-500/25 pt-3">
                <p className="text-xs font-semibold text-amber-200/95">Kombine kupon onerileri</p>
                <p className="text-[10px] text-zinc-500">{ladder.parlayRuleTr}</p>
                <ul className="space-y-2">
                  {ladder.parlays.map((pl) => (
                    <li
                      key={pl.id}
                      className="rounded border border-amber-500/30 bg-zinc-950/70 px-2 py-2 text-[11px] text-zinc-200"
                    >
                      <p className="font-medium text-amber-100/95">{pl.titleTr}</p>
                      <ul className="mt-1 list-inside list-decimal text-zinc-300">
                        {pl.legs.map((leg, i) => (
                          <li key={`${pl.id}-${leg.player}-${i}`}>
                            {leg.side === "over" ? "Over" : "Under"} {leg.line}{" "}
                            <span className="text-zinc-500">({leg.player})</span>
                            {leg.odds != null && leg.odds > 1 ? (
                              <span className="text-amber-200/90"> @ {leg.odds.toFixed(2)}</span>
                            ) : null}
                          </li>
                        ))}
                      </ul>
                      {pl.combinedDecimal != null ? (
                        <p className="mt-1.5 text-emerald-300/95">
                          Yaklasik carpim orani: <span className="font-semibold">{pl.combinedDecimal}</span>{" "}
                          (decimal)
                        </p>
                      ) : null}
                      <p className="mt-1 text-[10px] text-zinc-500">{pl.noteTr}</p>
                    </li>
                  ))}
                </ul>
              </div>
            ) : ladder.picks?.some((p) => p.ladder && p.ladder.suggestion !== "none") ? (
              <p className="mt-2 text-[10px] text-zinc-500">
                Kombine icin en az iki bacakta kitap orani bulunamadi (cizgi eslesmesi); tek tek
                oneriler yukarida.
              </p>
            ) : null}
            {(ladder.picks ?? []).some((p) => p.ladder) &&
            !(ladder.picks ?? []).some((p) => p.ladder && p.ladder.suggestion !== "none") ? (
              <p className="mt-2 text-[11px] text-zinc-500">
                Bu mac / cizgiler icin 4/5 kuralini saglayan oyuncu cikmadi (veya eslesme hatasi).
              </p>
            ) : null}
          </>
        ) : null}
      </div>

      {data && !data.ok ? (
        <div className="mt-3 space-y-2">
          <p className="text-sm text-red-300">{data.error ?? "Bilinmeyen hata"}</p>
          {typeof data.error === "string" && data.error.includes("ODDS_API_KEY") ? (
            <p className="rounded border border-amber-500/40 bg-amber-950/40 p-2 text-xs text-amber-100">
              Canli site (Vercel): <strong>Settings → Environment Variables</strong> icine{" "}
              <code className="rounded bg-zinc-950 px-1 py-0.5 text-amber-50">ODDS_API_KEY</code>{" "}
              ekle, kaydet, sonra <strong>Deployments → Redeploy</strong>. Yerelde bu anahtar{" "}
              <code className="text-zinc-300">.env.local</code> icindedir; GitHub&apos;a gitmez.
            </p>
          ) : null}
        </div>
      ) : null}

      {data?.batchErrors?.length ? (
        <details className="mt-2 text-xs text-amber-200/90">
          <summary className="cursor-pointer">Bazi market batchleri basarisiz ({data.batchErrors.length})</summary>
          <ul className="mt-1 list-disc pl-4 text-zinc-500">
            {data.batchErrors.map((e) => (
              <li key={e.markets}>
                HTTP {e.status}: {e.markets.slice(0, 80)}...
              </li>
            ))}
          </ul>
        </details>
      ) : null}

      {data?.ok ? (
        <>
          <p className="mt-2 text-[11px] text-zinc-500">
            {homeTeam} vs {awayTeam} — {data.batchesOk}/{data.batchesTotal} batch,{" "}
            {data.bookmakers?.length ?? 0} kitap, {rows.length} satir (tum kombinasyonlar).
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <label className="flex flex-col text-[11px] text-zinc-400">
              Market
              <select
                className="mt-1 min-w-[180px] rounded border border-zinc-700 bg-zinc-950 px-2 py-1.5 text-xs text-zinc-100"
                value={filterMarket}
                onChange={(e) => setFilterMarket(e.target.value)}
              >
                <option value="all">Tumu ({marketKeys.length} tur)</option>
                {marketKeys.map((k) => (
                  <option key={k} value={k}>
                    {NBA_PLAYER_PROP_MARKET_LABELS[k] ?? k}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex min-w-[200px] flex-1 flex-col text-[11px] text-zinc-400">
              Ara (oyuncu / kitap)
              <input
                className="mt-1 rounded border border-zinc-700 bg-zinc-950 px-2 py-1.5 text-xs text-zinc-100"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Orn: LeBron, Over, DraftKings..."
              />
            </label>
          </div>
          {filtered.length > maxShow ? (
            <p className="mt-2 text-[11px] text-amber-200">
              Filtre ile {filtered.length} satir; ilk {maxShow} gosteriliyor.
            </p>
          ) : null}
          <div className="mt-2 max-h-[min(70vh,480px)] overflow-auto rounded border border-zinc-800">
            <table className="w-full text-left text-[11px] text-zinc-300">
              <thead className="sticky top-0 bg-zinc-950/95 text-zinc-500">
                <tr>
                  <th className="px-2 py-1.5 font-medium">Market</th>
                  <th className="px-2 py-1.5 font-medium">Kitap</th>
                  <th className="px-2 py-1.5 font-medium">Secim</th>
                  <th className="px-2 py-1.5 font-medium text-right">Oran</th>
                </tr>
              </thead>
              <tbody>
                {shown.map((row, idx) => (
                  <tr key={`${row.book}-${row.marketKey}-${idx}`} className="border-t border-zinc-800/80 hover:bg-zinc-800/40">
                    <td className="px-2 py-1 text-orange-200/90">{row.marketLabel}</td>
                    <td className="px-2 py-1 text-zinc-400">{row.book}</td>
                    <td className="px-2 py-1 text-zinc-200">{row.line}</td>
                    <td className="px-2 py-1 text-right font-medium text-emerald-300">{row.price}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {shown.length === 0 && rows.length > 0 ? (
            <p className="mt-2 text-xs text-zinc-500">Filtreye uyan satir yok.</p>
          ) : null}
          {rows.length === 0 ? (
            <p className="mt-2 text-xs text-zinc-500">
              Bu mac icin player prop satiri donmedi (mac cok uzakta veya kitaplarda henuz acilmamis
              olabilir).
            </p>
          ) : null}
        </>
      ) : null}
    </div>
  );
}
