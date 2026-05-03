"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

type TeamRow = {
  id: number;
  conference: string;
  division: string;
  city: string;
  name: string;
  full_name: string;
  abbreviation: string;
  wins: number | null;
  losses: number | null;
};

type PlayerRow = {
  id: number;
  first_name: string;
  last_name: string;
  position: string;
  height: string | null;
  weight: string | null;
  jersey_number: string | null;
};

type LeagueJson = {
  ok: boolean;
  error?: string;
  season?: number;
  teams?: TeamRow[];
  standingsNote?: string | null;
  source?: string;
  rosterSource?: "bdl" | "espn";
};

export default function NbaLeagueHub() {
  const [league, setLeague] = useState<LeagueJson | null>(null);
  const [loading, setLoading] = useState(true);
  const [openTeamId, setOpenTeamId] = useState<number | null>(null);
  const [rosterByTeam, setRosterByTeam] = useState<Record<number, PlayerRow[]>>({});
  const [rosterLoading, setRosterLoading] = useState<number | null>(null);
  const [rosterError, setRosterError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const run = async () => {
      setLoading(true);
      try {
        const res = await fetch("/api/nba/league", { cache: "no-store" });
        const body = (await res.json()) as LeagueJson;
        if (!cancelled) setLeague(body);
      } catch {
        if (!cancelled) setLeague({ ok: false, error: "Ag hatasi" });
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    void run();
    return () => {
      cancelled = true;
    };
  }, []);

  const loadRoster = useCallback(async (teamId: number) => {
    if (rosterByTeam[teamId]?.length) {
      setOpenTeamId((id) => (id === teamId ? null : teamId));
      return;
    }
    setRosterLoading(teamId);
    setRosterError(null);
    const src = league?.rosterSource === "bdl" ? "bdl" : "espn";
    try {
      const res = await fetch(`/api/nba/roster?teamId=${teamId}&source=${src}`, {
        cache: "no-store",
      });
      const body = (await res.json()) as {
        ok?: boolean;
        players?: PlayerRow[];
        error?: string;
      };
      if (!res.ok || !body.ok || !body.players) {
        setRosterError(body.error ?? "Kadro alinamadi");
        return;
      }
      setRosterByTeam((prev) => ({ ...prev, [teamId]: body.players! }));
      setOpenTeamId(teamId);
    } catch {
      setRosterError("Kadro istegi basarisiz");
    } finally {
      setRosterLoading(null);
    }
  }, [rosterByTeam, league?.rosterSource]);

  const grouped = useMemo(() => {
    const teams = league?.teams ?? [];
    const east = teams.filter((t) => t.conference === "East");
    const west = teams.filter((t) => t.conference === "West");
    return { east, west };
  }, [league]);

  if (loading) {
    return (
      <section className="rounded-lg border border-zinc-800 bg-zinc-900 p-5 text-sm text-zinc-400">
        NBA takim verisi yukleniyor...
      </section>
    );
  }

  if (!league?.ok || !league.teams?.length) {
    return (
      <section className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-5 text-sm text-amber-100">
        <p className="font-semibold">NBA takim verisi</p>
        <p className="mt-2 text-amber-50/95">
          {league?.error ??
            "Takim listesi yok. Internet baglantisi veya ESPN erisimini kontrol edin; istege bagli BALLDONTLIE_NBA_API_KEY ile BallDontLie de kullanilabilir."}
        </p>
      </section>
    );
  }

  return (
    <section className="rounded-lg border border-orange-500/25 bg-zinc-900 p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-zinc-100">Takimlar ve kadrolar</h2>
          <p className="mt-1 text-xs text-zinc-500">
            Veri:{" "}
            {league.source === "balldontlie"
              ? "BallDontLie"
              : league.source === "espn"
                ? "ESPN (ucretsiz, anahtarsiz)"
                : league.source ?? "bilinmiyor"}{" "}
            — sezon {league.season}. Satira tikla; kadro ayni kaynaktan gelir.
          </p>
        </div>
      </div>
      {league.standingsNote ? (
        <p className="mt-3 rounded-md border border-zinc-700 bg-zinc-950/80 px-3 py-2 text-xs text-zinc-400">
          {league.standingsNote}
        </p>
      ) : null}

      <div className="mt-4 grid gap-6 lg:grid-cols-2">
        {(
          [
            { label: "Dogunun", teams: grouped.east },
            { label: "Batinin", teams: grouped.west },
          ] as const
        ).map(({ label, teams }) => (
          <div key={label}>
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-orange-300/90">
              {label}
            </p>
            <ul className="max-h-[min(70vh,520px)] space-y-1 overflow-y-auto pr-1 text-sm">
              {teams.map((t) => {
                const rec =
                  t.wins != null && t.losses != null ? `${t.wins}-${t.losses}` : "—";
                const isOpen = openTeamId === t.id;
                const roster = rosterByTeam[t.id];
                return (
                  <li key={t.id} className="rounded-md border border-zinc-800 bg-zinc-950/60">
                    <button
                      type="button"
                      onClick={() => void loadRoster(t.id)}
                      className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left transition hover:bg-zinc-800/80"
                    >
                      <span className="font-medium text-zinc-100">
                        <span className="text-orange-300/90">{t.abbreviation}</span>{" "}
                        <span className="text-zinc-300">{t.full_name}</span>
                      </span>
                      <span className="shrink-0 text-xs text-zinc-500">
                        {rec}
                        {rosterLoading === t.id ? " · ..." : isOpen ? " ▲" : " ▼"}
                      </span>
                    </button>
                    {rosterError && isOpen && !roster?.length ? (
                      <p className="px-3 pb-2 text-xs text-red-300">{rosterError}</p>
                    ) : null}
                    {isOpen && roster?.length ? (
                      <div className="border-t border-zinc-800 px-2 py-2">
                        <p className="mb-1 px-1 text-[10px] uppercase text-zinc-500">
                          Kadro ({roster.length})
                        </p>
                        <ul className="max-h-56 space-y-0.5 overflow-y-auto text-xs text-zinc-300">
                          {roster
                            .slice()
                            .sort((a, b) =>
                              `${a.last_name} ${a.first_name}`.localeCompare(
                                `${b.last_name} ${b.first_name}`
                              )
                            )
                            .map((p) => (
                              <li
                                key={p.id}
                                className="flex justify-between gap-2 rounded px-1 py-0.5 hover:bg-zinc-800/50"
                              >
                                <span>
                                  #{p.jersey_number ?? "—"}{" "}
                                  <span className="text-zinc-100">
                                    {p.first_name} {p.last_name}
                                  </span>
                                  <span className="text-zinc-500"> · {p.position || "—"}</span>
                                </span>
                                <span className="shrink-0 text-zinc-500">
                                  {p.height ?? "—"} / {p.weight ?? "—"}
                                </span>
                              </li>
                            ))}
                        </ul>
                      </div>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}
