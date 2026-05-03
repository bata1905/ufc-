import type { Metadata } from "next";
import SportAnalysisPage from "@/components/sport-analysis-page";

export const metadata: Metadata = {
  title: "NBA — Match Analysis",
  description: "NBA fikstur, moneyline odds ve A vs B analiz ekrani",
};

export default function NbaPage() {
  return (
    <SportAnalysisPage
      sport="nba"
      title="NBA Match Analysis"
      subtitle="AI moneyline analizi; takim/kadro ESPN (ucretsiz) veya istege BallDontLie anahtari. Ustte NBA haber RSS."
      gradientClass="from-orange-400 to-rose-500"
      footerLabel="© 2026 NBA Match Analysis — AI destekli analiz"
    />
  );
}
