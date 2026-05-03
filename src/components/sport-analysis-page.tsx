import SportNav from "@/components/sport-nav";
import OddsDashboard from "@/components/odds-dashboard";
import NbaLeagueHub from "@/components/nba-league-hub";
import NbaNewsFeed from "@/components/nba-news-feed";
import type { SportBranch } from "@/lib/sport-branch";

type SportAnalysisPageProps = {
  sport: SportBranch;
  title: string;
  subtitle: string;
  gradientClass: string;
  footerLabel: string;
};

export default function SportAnalysisPage({
  sport,
  title,
  subtitle,
  gradientClass,
  footerLabel,
}: SportAnalysisPageProps) {
  return (
    <main className="min-h-screen bg-zinc-950 px-6 py-10 text-zinc-100 sm:px-10">
      <div className="mx-auto max-w-6xl space-y-8">
        <SportNav />

        <div className="text-center space-y-4">
          <h1
            className={`text-4xl font-bold bg-gradient-to-r bg-clip-text text-transparent ${gradientClass}`}
          >
            {title}
          </h1>
          <p className="text-zinc-400 max-w-2xl mx-auto">{subtitle}</p>
        </div>

        {sport === "nba" ? (
          <>
            <NbaNewsFeed />
            <NbaLeagueHub />
          </>
        ) : null}

        <OddsDashboard sport={sport} />

        <footer className="text-center text-sm text-zinc-500 pt-8 border-t border-zinc-800">
          <p>{footerLabel}</p>
          <p className="mt-1">
            {sport === "nba"
              ? "Odds: The Odds API · Takim/kadro: BallDontLie (anahtar varsa) veya ESPN (ucretsiz) · Haberler: RSS"
              : "Veriler The Odds API ve ilgili kaynaklardan alınmaktadır"}
          </p>
        </footer>
      </div>
    </main>
  );
}
