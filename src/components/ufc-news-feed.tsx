"use client";

import { startTransition, useEffect, useState } from "react";

type UfcNewsItem = {
  title: string;
  url: string;
  publishedAt: string;
  source: string;
};

type ApiBody = {
  ok: boolean;
  items?: UfcNewsItem[];
  updatedAt?: string;
  feedsTried?: number;
};

export default function UfcNewsFeed() {
  const [items, setItems] = useState<UfcNewsItem[]>([]);
  const [meta, setMeta] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    startTransition(() => {
      setLoading(true);
      setMeta(null);
    });

    void (async () => {
      try {
        const res = await fetch("/api/news/ufc");
        const body = (await res.json()) as ApiBody;
        if (cancelled) return;
        if (body.ok && Array.isArray(body.items)) {
          setItems(body.items);
          setMeta(
            body.updatedAt
              ? `Son yenileme: ${new Date(body.updatedAt).toLocaleString("tr-TR")} · ${body.items.length} haber`
              : `${body.items.length} haber`
          );
        } else {
          setItems([]);
          setMeta("Haberler yuklenemedi.");
        }
      } catch {
        if (!cancelled) {
          setItems([]);
          setMeta("Baglanti hatasi.");
        }
      } finally {
        if (!cancelled) startTransition(() => setLoading(false));
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="mt-4 rounded-md border border-cyan-500/30 bg-cyan-950/25 p-4 text-sm text-cyan-50">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="font-semibold text-cyan-100">UFC / MMA haber akisi</p>
        <p className="text-[11px] text-cyan-300/90">
          {loading ? "Yukleniyor..." : meta}
        </p>
      </div>
      <p className="mt-1 text-[11px] leading-relaxed text-cyan-200/85">
        Basliklar RSS ile MMA Fighting, UFC.com ve LowKick MMA kaynaklarindan gelir; tam metin ve
        telif hakki ilgili sitededir. Liste:{" "}
        <code className="rounded bg-black/30 px-1 text-[10px]">src/lib/ufc-news-rss.ts</code>
      </p>
      {items.length === 0 && !loading ? (
        <p className="mt-2 text-xs text-cyan-300">Haber bulunamadi veya beslemeler gecici olarak yanit vermedi.</p>
      ) : (
        <ul className="mt-3 max-h-72 space-y-2 overflow-y-auto pr-1 text-xs">
          {items.map((row) => (
            <li key={row.url} className="border-b border-cyan-800/40 pb-2 last:border-0">
              <a
                href={row.url}
                target="_blank"
                rel="noopener noreferrer"
                className="font-medium text-white hover:underline"
              >
                {row.title}
              </a>
              <p className="mt-0.5 text-[11px] text-cyan-300/90">
                <span className="rounded border border-cyan-600/40 bg-cyan-900/40 px-1 py-0.5 text-[10px]">
                  {row.source}
                </span>{" "}
                {new Date(row.publishedAt).toLocaleString("tr-TR")}
              </p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
