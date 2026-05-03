import type { Metadata } from "next";
import SportAnalysisPage from "@/components/sport-analysis-page";

export const metadata: Metadata = {
  title: "UFC / MMA — Match Analysis",
  description: "UFC card, odds ve A vs B analiz ekrani",
};

export default function UfcPage() {
  return (
    <SportAnalysisPage
      sport="ufc"
      title="UFC Match Analysis"
      subtitle="AI destekli UFC mac analizi ve bahis onerileri. Gercek zamanli odds ve dovuscu istatistikleri."
      gradientClass="from-emerald-400 to-blue-500"
      footerLabel="© 2026 UFC Match Analysis — AI destekli analiz"
    />
  );
}
