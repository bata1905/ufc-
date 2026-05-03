export type CommentaryLang = "tr" | "en";

export type FinishSlice = { koTko: number; submission: number; decision: number };

export type MatchCommentaryInput = {
  homeName: string;
  awayName: string;
  homePrice: number;
  awayPrice: number;
  homeWinMarket: number;
  awayWinMarket: number;
  homeWinAi: number;
  awayWinAi: number;
  homeReachIn: number;
  awayReachIn: number;
  homeStance: string;
  awayStance: string;
  homeAge: number;
  awayAge: number;
  homeWeight: string;
  awayWeight: string;
  homeFinish: FinishSlice;
  awayFinish: FinishSlice;
  aiWinnerName: string;
  aiWinnerPct: number;
  aiTopFinishLabel: string;
  aiTopFinishPct: number;
  edgeVsMarket: number;
  confidence: string;
};

export type MatchCommentary = {
  title: string;
  paragraphs: string[];
  footnote: string;
};

function abs(n: number): number {
  return n < 0 ? -n : n;
}

function confidenceLabel(lang: CommentaryLang, raw: string): string {
  if (lang === "tr") return raw;
  const map: Record<string, string> = {
    "Cok yuksek": "Very high",
    Yuksek: "High",
    Orta: "Medium",
    Dusuk: "Low",
  };
  return map[raw] ?? raw;
}

function buildMatchCommentaryTr(i: MatchCommentaryInput): MatchCommentary {
  const kitapFavori = i.homePrice < i.awayPrice ? i.homeName : i.awayName;
  const kitapOran = Math.min(i.homePrice, i.awayPrice);
  const kitapDis = i.homePrice < i.awayPrice ? i.awayName : i.homeName;
  const disOran = Math.max(i.homePrice, i.awayPrice);

  const reachDiff = i.homeReachIn - i.awayReachIn;
  const uzunTaraf = reachDiff > 0 ? i.homeName : reachDiff < 0 ? i.awayName : null;

  const wf = i.aiWinnerName === i.homeName ? i.homeFinish : i.awayFinish;
  const loser = i.aiWinnerName === i.homeName ? i.awayName : i.homeName;

  const paras: string[] = [];

  paras.push(
    `${i.homeName} ile ${i.awayName} karsilasmasinda kitaplarin ortalama H2H oranlari, ${kitapFavori} tarafini daha kisa (${kitapOran.toFixed(2)}) fiyatliyor; ${kitapDis} ise ${disOran.toFixed(2)} ile underdog konumunda. Bu tablo piyasanin konsensusunu gosterir, sonucu garanti etmez.`
  );

  paras.push(
    `Piyasa kazanma yuzdeleri kabaca %${i.homeWinMarket} (${i.homeName}) — %${i.awayWinMarket} (${i.awayName}) iken, sitedeki beta AI modeli %${i.homeWinAi} — %${i.awayWinAi} dengesine cekiyor. Model; oran farki, favori/underdog yapisi ve basit olasilik ayari ile calisir.`
  );

  if (abs(i.edgeVsMarket) >= 1.2) {
    paras.push(
      i.edgeVsMarket > 0
        ? `AI, piyasaya kiyasla ${i.aiWinnerName} lehine yaklasik %${abs(i.edgeVsMarket).toFixed(1)} ek fark goruyor; yani model bu macda kitabin hafif eksik fiyatladigi taraf olabilecegini dusunuyor. Bu 'deger' iddiasi degil, otomatik skor farkidir.`
        : `AI ile piyasa arasinda ${i.aiWinnerName} tarafinda yaklasik %${abs(i.edgeVsMarket).toFixed(1)} negatif fark var; model kitaba gore ayni tarafi daha az agresif goruyor. Mac siki fiyatlanmis olabilir.`
    );
  } else {
    paras.push(
      `Model ile piyasa neredeyse ayni cizgide (fark ~%${abs(i.edgeVsMarket).toFixed(1)}); belirgin bir 'model ayri dusuyor' sinyali yok.`
    );
  }

  if (uzunTaraf && abs(reachDiff) >= 2) {
    paras.push(
      `Profil verisine gore kol (reach) farki yaklasik ${abs(reachDiff)} inch lehine ${uzunTaraf}. Uzun mesafe ve kol kontrolu on plandaysa bu baslik senaryoya etki edebilir; gercek performans ve kilo gunu formu her zaman belirleyicidir.`
    );
  } else if (uzunTaraf && abs(reachDiff) === 1) {
    paras.push(
      `Reach farki cok dusuk (${abs(reachDiff)} inch); fiziksel kol mesafesi bu macda one cikan bir ayristirici degil.`
    );
  }

  paras.push(
    `Yas ve durus notu: ${i.homeName} ${i.homeAge} / ${i.homeStance}, ${i.awayName} ${i.awayAge} / ${i.awayStance}. Kilo sinifi profilleri ${i.homeWeight} — ${i.awayWeight} (simule kart); gercek tarti ve su kesimi her zaman resmi kaynaklardan dogrulanmalidir.`
  );

  paras.push(
    `AI galibiyeti ${i.aiWinnerName} (%${i.aiWinnerPct}) tarafinda goruyor; galibiyet gerceklesirse en guclu bitis etiketi ${i.aiTopFinishLabel} (%${i.aiTopFinishPct}). Bu galibiyet senaryosu icin model dagilimi: KO/TKO %${wf.koTko}, teslimiyet %${wf.submission}, karar %${wf.decision}. ${loser} tarafinin surpriz yolu genelde tempo degistirmek veya erken round aksiyonudur.`
  );

  const conf = confidenceLabel("tr", i.confidence);
  paras.push(
    `Guven etiketi '${conf}'. Dusuk veya orta guvenli maclarda tek mac riski yuksektir; canli spor, sakatlik ve taktik surprizlere aciktir.`
  );

  return {
    title: "AI mac yorumu",
    paragraphs: paras,
    footnote:
      "Bu metin BataBet beta modelinin sayisal ciktisinin Turkce ozetidir; yatirim veya bahis tavsiyesi degildir, sonuc garantisi yoktur.",
  };
}

function buildMatchCommentaryEn(i: MatchCommentaryInput): MatchCommentary {
  const bookFav = i.homePrice < i.awayPrice ? i.homeName : i.awayName;
  const favOdds = Math.min(i.homePrice, i.awayPrice);
  const bookDog = i.homePrice < i.awayPrice ? i.awayName : i.homeName;
  const dogOdds = Math.max(i.homePrice, i.awayPrice);

  const reachDiff = i.homeReachIn - i.awayReachIn;
  const longer = reachDiff > 0 ? i.homeName : reachDiff < 0 ? i.awayName : null;

  const wf = i.aiWinnerName === i.homeName ? i.homeFinish : i.awayFinish;
  const loser = i.aiWinnerName === i.homeName ? i.awayName : i.homeName;

  const paras: string[] = [];

  paras.push(
    `Across books, average moneyline prices price ${bookFav} as the shorter favorite (${favOdds.toFixed(2)}) and ${bookDog} as the underdog (${dogOdds.toFixed(2)}). That reflects market consensus, not a guaranteed outcome.`
  );

  paras.push(
    `Implied win shares sit near %${i.homeWinMarket} (${i.homeName}) vs %${i.awayWinMarket} (${i.awayName}), while the on-site beta AI model tilts to %${i.homeWinAi} — %${i.awayWinAi}. The model uses the price gap, favorite/underdog structure, and a light probability adjustment.`
  );

  if (abs(i.edgeVsMarket) >= 1.2) {
    paras.push(
      i.edgeVsMarket > 0
        ? `Versus the market, the model leans roughly +${abs(i.edgeVsMarket).toFixed(1)} percentage points toward ${i.aiWinnerName} — meaning it sees a modest tilt, not a formal “value” claim.`
        : `Versus the market, the model is about ${abs(i.edgeVsMarket).toFixed(1)} points softer on ${i.aiWinnerName}; pricing may already be tight.`
    );
  } else {
    paras.push(
      `The model and market are almost aligned (edge ~${abs(i.edgeVsMarket).toFixed(1)} pts); there is no strong “model disagrees” signal.`
    );
  }

  if (longer && abs(reachDiff) >= 2) {
    paras.push(
      `Profile reach differs by about ${abs(reachDiff)} inches in favor of ${longer}. If range control matters in this matchup, that can shape scenarios — real fight night form and weight management still rule.`
    );
  } else if (longer && abs(reachDiff) === 1) {
    paras.push(
      `Reach is nearly even (${abs(reachDiff)} inch); arm length is not a big separator on paper.`
    );
  }

  paras.push(
    `Stance/age snapshot: ${i.homeName} — ${i.homeAge} y/o, ${i.homeStance}; ${i.awayName} — ${i.awayAge} y/o, ${i.awayStance}. Listed weights ${i.homeWeight} vs ${i.awayWeight} (demo card profile — always verify official weigh-ins).`
  );

  paras.push(
    `The model favors ${i.aiWinnerName} at ${i.aiWinnerPct}%; if that side wins, the top finish tag is ${i.aiTopFinishLabel} (${i.aiTopFinishPct}%). Under that winner scenario the split is KO/TKO ${wf.koTko}%, submission ${wf.submission}%, decision ${wf.decision}%. ${loser}’s upset path is usually pace disruption or an early blitz.`
  );

  const conf = confidenceLabel("en", i.confidence);
  paras.push(
    `Confidence tag: '${conf}'. On medium/low-confidence reads, single-fight variance is high — injuries, gameplans, and chaos still apply.`
  );

  return {
    title: "AI fight commentary",
    paragraphs: paras,
    footnote:
      "This text summarizes the beta model’s numeric output; it is not betting or financial advice and carries no outcome guarantee.",
  };
}

export function buildMatchCommentary(
  input: MatchCommentaryInput,
  lang: CommentaryLang
): MatchCommentary {
  return lang === "en" ? buildMatchCommentaryEn(input) : buildMatchCommentaryTr(input);
}

export type ProfileBrief = {
  height: string;
  weight: string;
  reachDisplay: string;
  reachIn: number;
  stance: string;
  age: number;
};

function buildFallbackTr(
  homeName: string,
  awayName: string,
  home: ProfileBrief,
  away: ProfileBrief
): MatchCommentary {
  const rd = home.reachIn - away.reachIn;
  const paras: string[] = [
    `${homeName} - ${awayName} icin su an yeterli H2H (kitap) orani toplanamadigi icin piyasa ve AI yuzde karsilastirmasi yapilmiyor. Baska bir mac secmek veya daha sonra tekrar denemek faydali olabilir.`,
    `Kart uzerindeki fiziksel ozet: ${homeName} — boy ${home.height}, ${home.weight}, kol ${home.reachDisplay}, ${home.age} yas, ${home.stance}. ${awayName} — boy ${away.height}, ${away.weight}, kol ${away.reachDisplay}, ${away.age} yas, ${away.stance}. (Profil verisi demo/tahmini; resmi tarti onceliklidir.)`,
  ];
  if (Math.abs(rd) >= 2) {
    paras.push(
      `Reach farki yaklasik ${Math.abs(rd)} inch; mesafe yonetimi ve durus farki mac senaryosunda rol oynayabilir.`
    );
  } else {
    paras.push(`Reach degerleri birbirine yakin; bu baslikta belirgin kol avantaji cikmiyor.`);
  }
  paras.push(
    `Oranlar yuklendiginde bu kutuda oran, piyasa, bitiris dagilimi ve guven etiketine dayali genis AI ozeti otomatik guncellenir.`
  );
  return {
    title: "AI mac yorumu",
    paragraphs: paras,
    footnote: "Otomatik ozet; bahis veya finansal tavsiye degildir.",
  };
}

function buildFallbackEn(
  homeName: string,
  awayName: string,
  home: ProfileBrief,
  away: ProfileBrief
): MatchCommentary {
  const rd = home.reachIn - away.reachIn;
  const paras: string[] = [
    `We don’t yet have enough pooled H2H prices for ${homeName} vs ${awayName}, so market vs model percentages are skipped. Try another bout or check back later.`,
    `Physical snapshot: ${homeName} — ${home.height}, ${home.weight}, reach ${home.reachDisplay}, age ${home.age}, ${home.stance}. ${awayName} — ${away.height}, ${away.weight}, reach ${away.reachDisplay}, age ${away.age}, ${away.stance}. (Demo profile — verify official weigh-ins.)`,
  ];
  if (Math.abs(rd) >= 2) {
    paras.push(
      `Reach differs by about ${Math.abs(rd)} inches; range management and stance can still matter for how the fight is fought.`
    );
  } else {
    paras.push(`Reach is close; arm length is not a headline separator here.`);
  }
  paras.push(
    `Once odds load, this box will auto-fill with the longer odds-driven AI commentary.`
  );
  return {
    title: "AI fight commentary",
    paragraphs: paras,
    footnote: "Auto summary; not betting or financial advice.",
  };
}

export function buildFallbackCommentaryNoOdds(
  homeName: string,
  awayName: string,
  home: ProfileBrief,
  away: ProfileBrief,
  lang: CommentaryLang
): MatchCommentary {
  return lang === "en" ? buildFallbackEn(homeName, awayName, home, away) : buildFallbackTr(homeName, awayName, home, away);
}

export type BasketballCommentaryInput = {
  homeName: string;
  awayName: string;
  homePrice: number;
  awayPrice: number;
  homeWinMarket: number;
  awayWinMarket: number;
  homeWinAi: number;
  awayWinAi: number;
  aiWinnerName: string;
  aiWinnerPct: number;
  edgeVsMarket: number;
  confidence: string;
};

function buildBasketballCommentaryTr(i: BasketballCommentaryInput): MatchCommentary {
  const kitapFavori = i.homePrice < i.awayPrice ? i.homeName : i.awayName;
  const kitapOran = Math.min(i.homePrice, i.awayPrice);
  const kitapDis = i.homePrice < i.awayPrice ? i.awayName : i.homeName;
  const disOran = Math.max(i.homePrice, i.awayPrice);
  const conf = confidenceLabel("tr", i.confidence);

  const paras: string[] = [
    `${i.homeName} - ${i.awayName} NBA macinda kitaplarin ortalama moneyline'i ${kitapFavori} tarafini daha kisa (${kitapOran.toFixed(2)}) fiyatliyor; ${kitapDis} ${disOran.toFixed(2)} ile underdog. Bu tablo piyasa konsensusudur, sonucu garanti etmez.`,
    `Piyasa kazanma paylari kabaca %${i.homeWinMarket} (${i.homeName}) — %${i.awayWinMarket} (${i.awayName}) iken, sitedeki beta model %${i.homeWinAi} — %${i.awayWinAi} dengesine cekiyor (oran farki ve favori/underdog yapisina dayali hafif ayar).`,
  ];

  if (abs(i.edgeVsMarket) >= 1.2) {
    paras.push(
      i.edgeVsMarket > 0
        ? `Model, piyasaya kiyasla ${i.aiWinnerName} lehine yaklasik %${abs(i.edgeVsMarket).toFixed(1)} fark goruyor; bu otomatik skor, resmi 'deger' analizi degildir.`
        : `Model, ${i.aiWinnerName} tarafinda piyasaya gore yaklasik %${abs(i.edgeVsMarket).toFixed(1)} daha yumusak; mac siki fiyatlanmis olabilir.`
    );
  } else {
    paras.push(
      `Model ile piyasa neredeyse ayni cizgide (fark ~%${abs(i.edgeVsMarket).toFixed(1)}).`
    );
  }

  paras.push(
    `Model galibiyeti ${i.aiWinnerName} (%${i.aiWinnerPct}) olarak goruyor. Guven etiketi '${conf}'. Sakatlik, yorgunluk ve rotasyon haberleri moneyline'i hizli degistirebilir.`
  );

  return {
    title: "AI mac yorumu (NBA)",
    paragraphs: paras,
    footnote:
      "NBA icin beta moneyline ozeti; bahis veya finansal tavsiye degildir, sonuc garantisi yoktur.",
  };
}

function buildBasketballCommentaryEn(i: BasketballCommentaryInput): MatchCommentary {
  const bookFav = i.homePrice < i.awayPrice ? i.homeName : i.awayName;
  const favOdds = Math.min(i.homePrice, i.awayPrice);
  const bookDog = i.homePrice < i.awayPrice ? i.awayName : i.homeName;
  const dogOdds = Math.max(i.homePrice, i.awayPrice);
  const conf = confidenceLabel("en", i.confidence);

  const paras: string[] = [
    `For ${i.homeName} vs ${i.awayName}, pooled moneylines price ${bookFav} shorter (${favOdds.toFixed(2)}) and ${bookDog} longer (${dogOdds.toFixed(2)}). That's market consensus, not a lock.`,
    `Implied win shares sit near %${i.homeWinMarket} (${i.homeName}) vs %${i.awayWinMarket} (${i.awayName}); the on-site beta model tilts to %${i.homeWinAi} — %${i.awayWinAi} using the same light price-gap adjustment as MMA mode.`,
  ];

  if (abs(i.edgeVsMarket) >= 1.2) {
    paras.push(
      i.edgeVsMarket > 0
        ? `Versus the market, the model leans ~+${abs(i.edgeVsMarket).toFixed(1)} pts toward ${i.aiWinnerName} — an automatic tilt, not a formal value call.`
        : `Versus the market, the model is ~${abs(i.edgeVsMarket).toFixed(1)} pts softer on ${i.aiWinnerName}; pricing may be tight.`
    );
  } else {
    paras.push(`Model and market are nearly aligned (edge ~${abs(i.edgeVsMarket).toFixed(1)} pts).`);
  }

  paras.push(
    `The model favors ${i.aiWinnerName} at ${i.aiWinnerPct}%. Confidence tag: '${conf}'. Injuries, rest, and rotation news can move NBA prices quickly.`
  );

  return {
    title: "AI game commentary (NBA)",
    paragraphs: paras,
    footnote: "Beta NBA moneyline summary; not betting or financial advice.",
  };
}

export function buildBasketballMatchCommentary(
  input: BasketballCommentaryInput,
  lang: CommentaryLang
): MatchCommentary {
  return lang === "en" ? buildBasketballCommentaryEn(input) : buildBasketballCommentaryTr(input);
}

function buildBasketballFallbackTr(homeName: string, awayName: string): MatchCommentary {
  return {
    title: "AI mac yorumu (NBA)",
    paragraphs: [
      `${homeName} - ${awayName} icin su an yeterli H2H orani toplanamadi; piyasa ve model yuzdeleri gosterilmiyor. Baska bir mac secmek veya sonra tekrar deneyin.`,
      "NBA'da rotasyon, sakatlik ve pace farklari moneyline'i belirler; resmi kadro ve injury raporlarini takip edin.",
    ],
    footnote: "Otomatik ozet; bahis tavsiyesi degildir.",
  };
}

function buildBasketballFallbackEn(homeName: string, awayName: string): MatchCommentary {
  return {
    title: "AI game commentary (NBA)",
    paragraphs: [
      `Not enough pooled moneylines for ${homeName} vs ${awayName} yet; market vs model percentages are skipped. Try another game or check back.`,
      "Rest days, injuries, and pace matter for NBA sides — verify official reports.",
    ],
    footnote: "Auto summary; not betting advice.",
  };
}

export function buildBasketballFallbackNoOdds(
  homeName: string,
  awayName: string,
  lang: CommentaryLang
): MatchCommentary {
  return lang === "en"
    ? buildBasketballFallbackEn(homeName, awayName)
    : buildBasketballFallbackTr(homeName, awayName);
}
