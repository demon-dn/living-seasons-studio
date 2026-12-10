export type SeasonIndex = 0 | 1 | 2 | 3;

export interface SeasonDescriptor {
  index: SeasonIndex;
  id: "hero" | "services" | "harvest" | "brief";
  name: string;
  phase: string;
  accent: string;
}

export const SEASONS: readonly SeasonDescriptor[] = [
  {
    index: 0,
    id: "hero",
    name: "Весна",
    phase: "Запуск и цветение",
    accent: "#5ED673",
  },
  {
    index: 1,
    id: "services",
    name: "Лето",
    phase: "Рост и завязь",
    accent: "#D4B47C",
  },
  {
    index: 2,
    id: "harvest",
    name: "Осень",
    phase: "Урожай и контракты",
    accent: "#E05A2B",
  },
  {
    index: 3,
    id: "brief",
    name: "Зима",
    phase: "Кристальная ясность",
    accent: "#CFE1F5",
  },
] as const;

/**
 * Computes a continuous real-time season float in [0.0, 3.0] anchored to the page sections:
 * - #hero       -> 0.0 (peak Весна)
 * - #services   -> 1.0 (peak Лето)
 * - #ai-bots    -> 1.88 (early rich Осень)
 * - #tenders    -> 2.10 (peak fiery Осень with juicy ripe ruby fruits — ZERO early winter snow!)
 * - #brief      -> 3.0 (peak Зима with bare branches, white snow caps & snowfall)
 */
export function computeScrollSeason(): number {
  if (typeof window === "undefined") return 0;

  const viewportH = Math.max(1, window.innerHeight);
  const scrollY = window.scrollY;
  const maxScroll = Math.max(1, document.documentElement.scrollHeight - viewportH);

  if (scrollY <= 4) {
    return 0.0;
  }

  if (scrollY >= maxScroll - 32) {
    return 3.0;
  }

  const probeY = scrollY + viewportH * 0.42;

  const keyframes: Array<{ id: string; season: number; offsetRatio: number }> = [
    { id: "hero", season: 0.0, offsetRatio: 0.42 },
    { id: "services", season: 1.0, offsetRatio: 0.22 },
    { id: "ai-bots", season: 1.88, offsetRatio: 0.2 },
    { id: "tenders", season: 2.12, offsetRatio: 0.38 },
    { id: "brief", season: 3.0, offsetRatio: 0.26 },
  ];

  const anchors: Array<{ y: number; season: number }> = [];
  for (const kf of keyframes) {
    const el = document.getElementById(kf.id);
    if (!el) continue;
    const rect = el.getBoundingClientRect();
    const docTop = rect.top + scrollY;
    anchors.push({
      y:
        kf.id === "hero"
          ? docTop + viewportH * 0.42
          : docTop + Math.min(rect.height * kf.offsetRatio, viewportH * 0.36),
      season: kf.season,
    });
  }

  if (anchors.length < 2) {
    return Math.min(3, Math.max(0, (scrollY / maxScroll) * 3));
  }

  if (probeY <= anchors[0].y) return anchors[0].season;
  const last = anchors[anchors.length - 1];
  if (probeY >= last.y) return last.season;

  for (let i = 0; i < anchors.length - 1; i++) {
    const a = anchors[i];
    const b = anchors[i + 1];
    if (probeY >= a.y && probeY <= b.y) {
      const t = (probeY - a.y) / Math.max(1, b.y - a.y);
      return a.season + (b.season - a.season) * t;
    }
  }

  return 0;
}

export function getNearestSeason(seasonFloat: number): SeasonDescriptor {
  const idx = Math.min(3, Math.max(0, Math.round(seasonFloat))) as SeasonIndex;
  return SEASONS[idx];
}
