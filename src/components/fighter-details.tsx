"use client";

import { useState, useEffect } from "react";
import { generateFighterProfile } from "@/lib/fighter-stats";
import FighterFightHistory from "./fighter-fight-history";

type FighterStats = {
  name: string;
  record: string;
  height: string;
  weight: string;
  reach: string;
  stance: string;
  dob: string;
  fights: number;
  wins: number;
  losses: number;
  draws: number;
  nc: number;
  koWins: number;
  subWins: number;
  decisionWins: number;
  koLosses: number;
  subLosses: number;
  decisionLosses: number;
  sigStrikes: number;
  sigStrikeAccuracy: number;
  takedownAccuracy: number;
  takedownDefense: number;
};

type FighterDetailsProps = {
  fighterName: string;
  isActive?: boolean;
};

export default function FighterDetails({ fighterName, isActive = false }: FighterDetailsProps) {
  const [stats, setStats] = useState<FighterStats | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!isActive || !fighterName) return;

    const loadFighterStats = async () => {
      setLoading(true);
      setError("");
      
      try {
        const profile = generateFighterProfile(fighterName);
        // Simüle edilmiş dövüşçü verileri - gerçek API entegrasyonu için
        const mockStats: FighterStats = {
          name: fighterName,
          record: "16-4-0",
          height: profile.height,
          weight: profile.weight,
          reach: profile.reach,
          stance: profile.stance,
          dob: "1992-07-07",
          fights: 20,
          wins: 16,
          losses: 4,
          draws: 0,
          nc: 0,
          koWins: 8,
          subWins: 3,
          decisionWins: 5,
          koLosses: 2,
          subLosses: 1,
          decisionLosses: 1,
          sigStrikes: 4.5,
          sigStrikeAccuracy: 52,
          takedownAccuracy: 38,
          takedownDefense: 68,
        };
        
        // Simüle edilmiş gecikme
        await new Promise(resolve => setTimeout(resolve, 800));
        setStats(mockStats);
      } catch {
        setError("Dövüşçü bilgileri yüklenemedi");
      } finally {
        setLoading(false);
      }
    };

    loadFighterStats();
  }, [fighterName, isActive]);

  if (!isActive) {
    return (
      <div className="rounded-lg border border-zinc-800 bg-zinc-900 p-4">
        <p className="text-sm text-zinc-400">Dövüşçü detayları için maç seçin</p>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="rounded-lg border border-zinc-800 bg-zinc-900 p-4">
        <p className="text-sm text-zinc-300">Dövüşçü bilgileri yükleniyor...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-lg border border-red-500/30 bg-red-500/10 p-4">
        <p className="text-sm text-red-200">{error}</p>
      </div>
    );
  }

  if (!stats) {
    return (
      <div className="rounded-lg border border-zinc-800 bg-zinc-900 p-4">
        <p className="text-sm text-zinc-400">Dövüşçü bilgileri bulunamadı</p>
      </div>
    );
  }

  const winRate = ((stats.wins / stats.fights) * 100).toFixed(1);
  const finishRate = (((stats.koWins + stats.subWins) / stats.wins) * 100).toFixed(1);

  return (
    <div className="rounded-lg border border-zinc-800 bg-zinc-900 p-4 space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-semibold">{stats.name}</h3>
        <span className="text-2xl font-bold text-emerald-400">{stats.record}</span>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-sm">
        <div className="text-center">
          <p className="text-zinc-400">Boy</p>
          <p className="font-medium">{stats.height}</p>
        </div>
        <div className="text-center">
          <p className="text-zinc-400">Kilo</p>
          <p className="font-medium">{stats.weight}</p>
        </div>
        <div className="text-center">
          <p className="text-zinc-400">Kol Açıklığı</p>
          <p className="font-medium">{stats.reach}</p>
        </div>
        <div className="text-center">
          <p className="text-zinc-400">Duruş</p>
          <p className="font-medium">{stats.stance}</p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="rounded-md border border-zinc-800 bg-zinc-950 p-3">
          <h4 className="font-medium text-sm mb-2">Genel İstatistikler</h4>
          <div className="space-y-1 text-xs">
            <p>Galibiyet Oranı: <span className="text-emerald-400 font-medium">%{winRate}</span></p>
            <p>Bitirme Oranı: <span className="text-emerald-400 font-medium">%{finishRate}</span></p>
            <p>Toplam Maç: {stats.fights}</p>
            <p>Yaş: {new Date().getFullYear() - new Date(stats.dob).getFullYear()}</p>
          </div>
        </div>

        <div className="rounded-md border border-zinc-800 bg-zinc-950 p-3">
          <h4 className="font-medium text-sm mb-2">Zafer Türleri</h4>
          <div className="space-y-1 text-xs">
            <p>KO/TKO: <span className="text-emerald-400">{stats.koWins}</span></p>
            <p>Teslimiyet: <span className="text-emerald-400">{stats.subWins}</span></p>
            <p>Karar: <span className="text-emerald-400">{stats.decisionWins}</span></p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="rounded-md border border-zinc-800 bg-zinc-950 p-3">
          <h4 className="font-medium text-sm mb-2">Yenilgi Türleri</h4>
          <div className="space-y-1 text-xs">
            <p>KO/TKO: <span className="text-red-400">{stats.koLosses}</span></p>
            <p>Teslimiyet: <span className="text-red-400">{stats.subLosses}</span></p>
            <p>Karar: <span className="text-red-400">{stats.decisionLosses}</span></p>
          </div>
        </div>

        <div className="rounded-md border border-zinc-800 bg-zinc-950 p-3">
          <h4 className="font-medium text-sm mb-2">Dövüş İstatistikleri</h4>
          <div className="space-y-1 text-xs">
            <p>Sig. Strikes/dak: <span className="text-blue-400">{stats.sigStrikes}</span></p>
            <p>İsabet Oranı: <span className="text-blue-400">%{stats.sigStrikeAccuracy}</span></p>
            <p>TD Başarısı: <span className="text-blue-400">%{stats.takedownAccuracy}</span></p>
            <p>TD Savunma: <span className="text-blue-400">%{stats.takedownDefense}</span></p>
          </div>
        </div>
      </div>

      <FighterFightHistory fighterName={stats.name} />
    </div>
  );
}
