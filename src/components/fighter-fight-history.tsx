"use client";

import { startTransition, useEffect, useMemo, useState } from "react";
import {
  filterHistory,
  generateFightHistory,
  type FightOrganization,
  type PastFight,
} from "@/lib/fight-history";

type Filter = "all" | "ufc" | "other";

type Props = {
  fighterName: string;
};

type ApiPayload = {
  ok: boolean;
  fights?: PastFight[];
  resolvedName?: string;
  source?: string;
  error?: string;
};

function orgBadge(org: FightOrganization, label: string) {
  if (org === "UFC") {
    return (
      <span className="rounded border border-red-500/40 bg-red-500/15 px-1.5 py-0.5 text-[10px] font-medium text-red-200">
        UFC
      </span>
    );
  }
  return (
    <span className="rounded border border-violet-500/40 bg-violet-500/15 px-1.5 py-0.5 text-[10px] font-medium text-violet-200">
      {label}
    </span>
  );
}

function resultClass(result: PastFight["result"]) {
  if (result === "W") return "text-emerald-400";
  if (result === "L") return "text-red-300";
  return "text-amber-300";
}

function resultLabel(result: PastFight["result"]) {
  if (result === "D") return "Ber";
  return result;
}

export default function FighterFightHistory({ fighterName }: Props) {
  const [filter, setFilter] = useState<Filter>("all");
  const [live, setLive] = useState<PastFight[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [apiNote, setApiNote] = useState<string | null>(null);

  useEffect(() => {
    if (!fighterName) return;

    let cancelled = false;
    startTransition(() => {
      setLoading(true);
      setApiNote(null);
    });

    const run = async () => {
      try {
        const res = await fetch(
          `/api/ufc/fighter-history?q=${encodeURIComponent(fighterName)}`,
          { cache: "no-store" }
        );
        const body = (await res.json()) as ApiPayload;
        if (cancelled) return;

        if (body.ok && Array.isArray(body.fights) && body.fights.length > 0) {
          setLive(body.fights);
          const extra =
            body.resolvedName && body.resolvedName !== fighterName
              ? ` Veri tabaninda eslesen isim: ${body.resolvedName}`
              : "";
          setApiNote(`Gercek mac gecmisi (UFC Stats API).${extra}`);
        } else {
          setLive(null);
          if (body.ok && Array.isArray(body.fights) && body.fights.length === 0) {
            setApiNote(
              "API cevap verdi fakat bu dovuscu adiyla mac bulunamadi (Odds ismi ile veri tabani ismi farkli olabilir). Asagidaki satirlar ornek / yer tutucu."
            );
          } else {
            setApiNote(
              body.error
                ? `API cagrisi basarisiz (${body.error}). Sunucunun ufcapi.aristotle.me erisimine ihtiyaci var. Asagidaki liste ornek.`
                : "API beklenmedik cevap dondurdu. Asagidaki liste ornek."
            );
          }
        }
      } catch {
        if (!cancelled) {
          setLive(null);
          setApiNote("Ag hatasi — APIye ulasilamadi. Asagidaki liste ornek.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    void run();
    return () => {
      cancelled = true;
    };
  }, [fighterName]);

  const fallback = useMemo(() => generateFightHistory(fighterName, 10), [fighterName]);
  const history = live ?? fallback;
  const filtered = useMemo(() => filterHistory(history, filter), [history, filter]);

  return (
    <div className="rounded-md border border-zinc-800 bg-zinc-900 p-3 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="font-medium text-zinc-200">Son maclar — {fighterName}</p>
        <div className="flex gap-1">
          {(
            [
              { id: "all" as const, label: "Tumu" },
              { id: "ufc" as const, label: "UFC" },
              { id: "other" as const, label: "Diger" },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`rounded px-2 py-0.5 text-[11px] border transition-colors ${
                filter === tab.id
                  ? "border-emerald-500/50 bg-emerald-500/20 text-emerald-100"
                  : "border-zinc-700 bg-zinc-950 text-zinc-400 hover:border-zinc-600"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>
      <p className="mt-1 flex flex-wrap items-center gap-2 text-[10px] text-zinc-500">
        {loading ? (
          <span>UFC Stats API deneniyor...</span>
        ) : (
          <>
            {live ? (
              <span className="rounded border border-emerald-500/40 bg-emerald-500/15 px-1.5 py-0.5 font-medium text-emerald-200">
                Gercek veri
              </span>
            ) : (
              <span className="rounded border border-amber-500/40 bg-amber-500/15 px-1.5 py-0.5 font-medium text-amber-200">
                Ornek liste
              </span>
            )}
            <span className="text-zinc-400">{apiNote ?? ""}</span>
          </>
        )}
      </p>
      <ul className="mt-2 max-h-48 space-y-1.5 overflow-y-auto pr-1">
        {filtered.map((row) => (
          <li
            key={row.id}
            className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5 border-b border-zinc-800/80 pb-1.5 last:border-0"
          >
            <span className="text-zinc-500">
              {new Date(row.dateISO).toLocaleDateString("tr-TR")}
            </span>
            <span className="flex flex-wrap items-center gap-1">
              {orgBadge(row.organization, row.orgLabel)}
              <span className={resultClass(row.result)}>{resultLabel(row.result)}</span>
              <span className="text-zinc-300">vs {row.opponent}</span>
            </span>
            <span className="w-full text-zinc-400 sm:w-auto sm:text-right">
              {row.method}
              {row.round != null ? ` R${row.round}` : ""} — {row.detail}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
