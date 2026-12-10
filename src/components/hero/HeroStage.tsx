import { ArrowDown, ArrowUpRight } from "lucide-react";
import { AGENCY_BRAND } from "@/content/agency";
import { PreviewVersionSwitcher } from "@/components/navigation/PreviewVersionSwitcher";

interface HeroStageProps {
  hasTimelapseVideo?: boolean;
}

const IS_STATIC_DEMO = process.env.NEXT_PUBLIC_STATIC_DEMO === "true";
const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

export function HeroStage({ hasTimelapseVideo = false }: HeroStageProps) {
  return (
    <section
      id="hero"
      className="relative flex min-h-screen flex-col justify-between pt-7 pb-28 sm:pt-9 sm:pb-32"
    >
      {/* Minimal top brand mark (main nav lives in fixed bottom liquid-glass dock) */}
      <header className="flex items-center justify-between gap-4 text-[12px] tracking-[0.18em] text-[var(--ink-soft)] uppercase">
        <span className="font-semibold text-[var(--ink)]">
          {AGENCY_BRAND.name}
        </span>
        <div className="flex flex-wrap items-center justify-end gap-3 sm:gap-4">
          <span className="text-[var(--ink-soft)]">{AGENCY_BRAND.city}</span>
          <PreviewVersionSwitcher />
          {IS_STATIC_DEMO ? (
            <a
              href={`${BASE_PATH}/studio/`}
              className="inline-flex items-center gap-1 rounded-[2px] border border-[var(--line-strong)] bg-[rgba(9,13,19,0.68)] px-2.5 py-1 text-[11px] font-medium tracking-[0.06em] text-[var(--gold)] normal-case backdrop-blur-md transition-colors hover:border-[var(--gold)] hover:text-[var(--gold-strong)]"
            >
              <span>Studio</span>
              <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
            </a>
          ) : null}
        </div>
      </header>

      {/* Open full-bleed left editorial focus — right side stays open for the 4-season cinema canopy */}
      <div className="my-auto py-14 sm:py-20">
        <div className="max-w-[660px]">
          <h1 className="text-[clamp(2.75rem,6.8vw,5.75rem)] font-semibold leading-[0.94] tracking-[-0.038em] text-[var(--ink)]">
            <span className="block">{AGENCY_BRAND.hero.titleLine1}</span>
            <span className="block text-[var(--ink)]">
              {AGENCY_BRAND.hero.titleLine2}
            </span>
          </h1>

          <p className="mt-7 max-w-[54ch] text-[15px] leading-[1.6] text-[var(--ink-soft)] sm:text-[17px]">
            {AGENCY_BRAND.hero.subtitle}
          </p>

          <p className="mt-3 max-w-[50ch] text-[14px] leading-[1.6] text-[var(--ink-muted)] sm:text-[15px]">
            {AGENCY_BRAND.hero.leadText}
          </p>

          <div className="mt-9 flex flex-wrap items-center gap-3.5">
            <a
              href="#brief"
              className="inline-flex items-center gap-2 rounded-[3px] bg-[var(--gold)] px-6 py-3.5 text-sm font-semibold text-[#05070A] transition-colors hover:bg-[var(--gold-strong)]"
            >
              <span>{AGENCY_BRAND.hero.primaryCta}</span>
              <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
            </a>

            <a
              href="#services"
              className="inline-flex items-center gap-2 rounded-[3px] border border-[var(--line-strong)] bg-[rgba(9,13,19,0.48)] px-5 py-3.5 text-sm font-medium text-[var(--ink)] backdrop-blur-md transition-colors hover:border-[var(--gold)] hover:bg-[rgba(9,13,19,0.72)]"
            >
              <span>{AGENCY_BRAND.hero.secondaryCta}</span>
              <ArrowDown
                className="h-4 w-4 text-[var(--gold)]"
                aria-hidden="true"
              />
            </a>
          </div>
        </div>
      </div>

      {/* Subtle scroll & wind cue at base of hero */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[var(--line)] pt-5 text-[12.5px] text-[var(--ink-soft)] [text-shadow:0_1px_12px_rgba(5,7,10,0.92)]">
        <span>Двигайте курсор — частицы летят по направлению ветра</span>
        <span>
          {hasTimelapseVideo
            ? "Скролл управляет AI-таймлапсом в реальном времени"
            : "Прокрутите вниз — скролл ведёт кино-камеру через 4 сезона"}
        </span>
      </div>
    </section>
  );
}
