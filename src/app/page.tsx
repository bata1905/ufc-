import Link from "next/link";
import SportNav from "@/components/sport-nav";

export default function Home() {
  return (
    <main className="min-h-screen bg-zinc-950 px-6 py-10 text-zinc-100 sm:px-10">
      <div className="mx-auto max-w-3xl space-y-10">
        <div className="text-center space-y-3">
          <h1 className="text-3xl font-bold text-zinc-100 sm:text-4xl">
            Match Analysis
          </h1>
          <p className="text-zinc-400">
            Spor bransini sec; ayni analiz motoru UFC/MMA ve NBA moneyline icin acilir.
          </p>
        </div>

        <SportNav />

        <div className="grid gap-4 sm:grid-cols-2">
          <Link
            href="/ufc"
            className="group rounded-xl border border-zinc-800 bg-zinc-900 p-6 text-left shadow-sm transition hover:border-emerald-500/50 hover:bg-zinc-900/90"
          >
            <p className="text-xs font-semibold uppercase tracking-wide text-emerald-400">
              UFC / MMA
            </p>
            <p className="mt-2 text-lg font-semibold text-white group-hover:text-emerald-100">
              Card, odds, dovuscu gecmisi
            </p>
            <p className="mt-2 text-sm text-zinc-400">
              Haber akisi, mac gecmisi API, bitis senaryolari ve kupon onerileri.
            </p>
            <p className="mt-4 text-sm font-medium text-emerald-400">UFC sayfasina git →</p>
          </Link>

          <Link
            href="/nba"
            className="group rounded-xl border border-zinc-800 bg-zinc-900 p-6 text-left shadow-sm transition hover:border-orange-500/50 hover:bg-zinc-900/90"
          >
            <p className="text-xs font-semibold uppercase tracking-wide text-orange-400">
              NBA
            </p>
            <p className="mt-2 text-lg font-semibold text-white group-hover:text-orange-100">
              Fikstur ve moneyline analizi
            </p>
            <p className="mt-2 text-sm text-zinc-400">
              Takim record ve player props sonraki surumlerde; simdilik H2H odakli dashboard.
            </p>
            <p className="mt-4 text-sm font-medium text-orange-400">NBA sayfasina git →</p>
          </Link>
        </div>

        <footer className="border-t border-zinc-800 pt-8 text-center text-sm text-zinc-500">
          <p>Brans secerek devam et</p>
        </footer>
      </div>
    </main>
  );
}
