"use client";

import { useEffect, useState } from "react";

type NbaNewsItem = {
  title: string;
  url: string;
  publishedAt: string;
  source: string;
};

export default function NbaNewsFeed() {
  const [items, setItems] = useState<NbaNewsItem[]>([]);
  const [status, setStatus] = useState<"loading" | "ok" | "err">("loading");
  const [note, setNote] = useState<string>("");

  useEffect(() => {
    let cancelled = false;
    const run = async () => {
      try {
        const res = await fetch("/api/news/nba", { cache: "no-store" });
        const body = (await res.json()) as {
          ok?: boolean;
          items?: NbaNewsItem[];
          feedsTried?: number;
        };
        if (cancelled) return;
        if (!res.ok || !body.ok) {
          setStatus("err");
          setNote("Haber API cevap vermedi.");
          return;
        }
        setItems(body.items ?? []);
        setNote(`${body.feedsTried ?? 0} RSS kaynagi tarandi.`);
        setStatus("ok");
      } catch {
        if (!cancelled) {
          setStatus("err");
          setNote("Baglanti hatasi.");
        }
      }
    };
    void run();
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <section className="mt-4 rounded-lg border border-orange-500/30 bg-zinc-900 p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-lg font-semibold text-zinc-100">NBA haber akisi</h2>
        {status === "loading" ? (
          <span className="text-xs text-zinc-500">Yukleniyor...</span>
        ) : (
          <span className="text-xs text-zinc-500">{note}</span>
        )}
      </div>
      <p className="mt-1 text-xs text-zinc-500">
        ESPN ve Yahoo Sports NBA RSS; son gelismeler icin baglantiyi kaynakta acin.
      </p>
      {status === "err" ? (
        <p className="mt-3 text-sm text-red-300">{note}</p>
      ) : null}
      {items.length > 0 ? (
        <ul className="mt-3 max-h-80 space-y-2 overflow-y-auto text-sm">
          {items.map((item) => (
            <li key={item.url} className="rounded-md border border-zinc-800 bg-zinc-950/60 px-3 py-2">
              <a
                href={item.url}
                target="_blank"
                rel="noopener noreferrer"
                className="font-medium text-orange-200 hover:text-orange-100"
              >
                {item.title}
              </a>
              <p className="mt-1 text-[11px] text-zinc-500">
                {item.source} · {new Date(item.publishedAt).toLocaleString("tr-TR")}
              </p>
            </li>
          ))}
        </ul>
      ) : status === "ok" ? (
        <p className="mt-3 text-sm text-zinc-400">Su an haber basligi yok (RSS bos veya erisim).</p>
      ) : null}
    </section>
  );
}
