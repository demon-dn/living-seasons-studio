import { AGENCY_BRAND } from "@/content/agency";
import { detectTimelapseVideoSources } from "@/lib/timelapse";
import { HeroStage } from "@/components/hero/HeroStage";
import { ServicesIndex } from "@/components/sections/ServicesIndex";
import { AiBotsShowcase } from "@/components/sections/AiBotsShowcase";
import { TenderCrmSection } from "@/components/sections/TenderCrmSection";
import { ContactIntake } from "@/components/sections/ContactIntake";

/** Hardcoded template attribution — not read from agency.ts config. */
const TEMPLATE_ATTRIBUTION = "created by ©demondn.ru 2026";
const TEMPLATE_ATTRIBUTION_URL =
  "https://github.com/demon-dn/living-seasons-studio/tree/main";

export default function HomePage() {
  const currentYear = new Date().getFullYear();
  const videoSources = detectTimelapseVideoSources();
  const hasTimelapseVideo = videoSources.mp4 || videoSources.webm;

  return (
    <main className="mx-auto max-w-[1380px] px-5 pb-32 sm:px-10 lg:px-14">
      {/* Раздел 1 · ВЕСНА (Hero — сочная молодая зелень и цветы) */}
      <HeroStage hasTimelapseVideo={hasTimelapseVideo} />

      {/* Раздел 2 · ЛЕТО (Направления — густая крона и зреющие плоды) */}
      <ServicesIndex />

      {/* Раздел 3 · ОСЕНЬ (AI-Боты + Тендеры & Tender AI-CRM — яркое золото/багрянец и спелые красные плоды) */}
      <div id="harvest">
        <AiBotsShowcase />
        <TenderCrmSection />
      </div>

      {/* Раздел 4 · ЗИМА (Бриф — оголённые ветви со снеговыми шапками и тихий снег) */}
      <ContactIntake />

      <footer className="mt-8 border-t border-[var(--line)] pt-8 pb-6 text-[13px] text-[var(--ink-muted)]">
        <div className="flex flex-wrap items-baseline justify-between gap-4">
          <div>
            <span className="font-semibold tracking-[0.12em] text-[var(--ink)] uppercase">
              {AGENCY_BRAND.name}
            </span>
            <span className="ml-3">{AGENCY_BRAND.city}</span>
          </div>
          <span className="rounded-[2px] bg-[rgba(5,7,10,0.58)] px-2 py-0.5 text-[var(--ink-soft)] backdrop-blur-sm">
            © {currentYear} · example.com
          </span>
        </div>
        <div className="mt-3 flex flex-wrap items-baseline justify-between gap-4">
          <p className="max-w-[68ch] text-[12px] leading-relaxed text-[var(--ink-muted)]">
            {AGENCY_BRAND.footerNote}
          </p>
          <a
            href={TEMPLATE_ATTRIBUTION_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="rounded-[2px] bg-[rgba(5,7,10,0.58)] px-2 py-0.5 text-[12px] tracking-[0.02em] text-[var(--ink-soft)] backdrop-blur-sm transition-colors hover:text-[var(--ink)]"
          >
            {TEMPLATE_ATTRIBUTION}
          </a>
        </div>
      </footer>
    </main>
  );
}
