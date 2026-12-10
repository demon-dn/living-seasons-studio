"use client";

import { useState } from "react";
import {
  TENDER_DEMO_LABEL,
  TENDER_DEMO_LOTS,
  TENDER_PILLARS,
  type TenderDemoLot,
  type TenderRegime,
} from "@/content/agency";
import { SectionHeader } from "@/components/ui/SectionHeader";

const FILTERS: ReadonlyArray<{ id: TenderRegime; label: string }> = [
  { id: "all", label: "Все торги" },
  { id: "44-fz", label: "44-ФЗ" },
  { id: "223-fz", label: "223-ФЗ" },
  { id: "commercial", label: "Коммерческие" },
];

const RISK_STYLES: Record<
  TenderDemoLot["riskLevel"],
  { label: string; colorClass: string }
> = {
  low: {
    label: "Низкий риск",
    colorClass: "text-[#6EE7A8]",
  },
  medium: {
    label: "Требует запроса",
    colorClass: "text-[var(--gold)]",
  },
  high: {
    label: "Высокий риск",
    colorClass: "text-[#F87171]",
  },
};

export function TenderCrmSection() {
  const [regime, setRegime] = useState<TenderRegime>("all");

  const visibleLots =
    regime === "all"
      ? TENDER_DEMO_LOTS
      : TENDER_DEMO_LOTS.filter((lot) => lot.law === regime);

  return (
    <section
      id="tenders"
      aria-labelledby="tenders-heading"
      className="border-t border-[var(--line)] py-24 sm:py-32"
    >
      <SectionHeader
        headingId="tenders-heading"
        seasonTag="Осень · Тендерный урожай и AI-CRM"
        seasonColor="#D93B2B"
        title="Тендеры РФ"
        accent="и своя AI-CRM"
        subtitle="Сопровождаем участие на всех федеральных и коммерческих площадках России. Внутренняя Tender AI-CRM разбирает сотни страниц ТЗ за минуты, выявляет скрытые риски и ведёт прозрачную воронку контрактов."
      />

      <div className="mt-12 grid max-w-[1140px] grid-cols-1 gap-10 lg:grid-cols-[0.82fr_1.18fr] lg:items-start">
        {/* Clean editorial pillar list — zero card boxes, zero left-border stripes */}
        <div className="divide-y divide-[var(--line)] border-y border-[var(--line)]">
          {TENDER_PILLARS.map((pillar) => (
            <div key={pillar.code} className="py-5 first:pt-4 last:pb-4">
              <div className="flex items-baseline justify-between gap-3">
                <h3 className="text-[17px] font-medium text-[var(--ink)]">
                  {pillar.title}
                </h3>
                <span className="shrink-0 font-mono text-[11.5px] text-[var(--gold)]">
                  {pillar.code}
                </span>
              </div>
              <p className="mt-2 text-[14px] leading-[1.6] text-[var(--ink-soft)]">
                {pillar.detail}
              </p>
            </div>
          ))}
        </div>

        {/* Single smoked-glass Tender AI-CRM workbench refracting the autumn canopy behind */}
        <div className="glass-panel overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--line)] px-5 py-4">
            <span className="text-[13.5px] font-medium text-[var(--ink)]">
              Tender AI-CRM · Скоринг закупок
            </span>
            <span className="font-mono text-[11px] text-[var(--ink-muted)]">
              {TENDER_DEMO_LABEL}
            </span>
          </div>

          <div
            role="tablist"
            aria-label="Фильтр закупок по закону"
            className="flex flex-wrap items-center gap-1.5 border-b border-[var(--line)] px-5 py-3"
          >
            {FILTERS.map((f) => {
              const active = regime === f.id;
              return (
                <button
                  key={f.id}
                  role="tab"
                  type="button"
                  aria-selected={active}
                  onClick={() => setRegime(f.id)}
                  className={`cursor-pointer rounded-[2px] px-3 py-1.5 text-[12px] font-medium transition-colors ${
                    active
                      ? "bg-[var(--gold)] text-[#090B0A]"
                      : "bg-[rgba(246,243,236,0.05)] text-[var(--ink-soft)] hover:bg-[rgba(246,243,236,0.1)] hover:text-[var(--ink)]"
                  }`}
                >
                  {f.label}
                </button>
              );
            })}
          </div>

          <div className="divide-y divide-[var(--line)] px-5">
            {visibleLots.map((lot) => {
              const risk = RISK_STYLES[lot.riskLevel];
              return (
                <article key={lot.id} className="py-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px]">
                    <div className="flex items-center gap-2.5 text-[var(--gold)]">
                      <span>{lot.lawLabel}</span>
                      <span className="text-[var(--ink-muted)]">·</span>
                      <span className="text-[var(--ink-soft)]">{lot.etp}</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className={risk.colorClass}>{risk.label}</span>
                      <span className="font-semibold text-[var(--ink)]">
                        {lot.matchScore}% FIT
                      </span>
                    </div>
                  </div>

                  <h4 className="mt-2 text-[14.5px] font-medium leading-snug text-[var(--ink)]">
                    {lot.title}
                  </h4>

                  <p className="mt-1.5 text-[13px] leading-[1.55] text-[var(--ink-soft)]">
                    {lot.aiVerdict}
                  </p>

                  <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 font-mono text-[11.5px] text-[var(--ink-muted)]">
                    <span className="text-[var(--ink)]">НМЦК: {lot.nmck}</span>
                    <span>Подача до: {lot.deadline}</span>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
