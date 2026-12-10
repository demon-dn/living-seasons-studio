"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { SERVICE_ITEMS, type ServiceItem } from "@/content/agency";
import { SectionHeader } from "@/components/ui/SectionHeader";

export function ServicesIndex() {
  const [openId, setOpenId] = useState<ServiceItem["id"]>(
    SERVICE_ITEMS[0]?.id ?? "seo"
  );

  return (
    <section
      id="services"
      aria-labelledby="services-heading"
      className="min-h-[86vh] border-t border-[var(--line)] py-24 sm:py-32"
    >
      {/* Keep primary width on left ~780px so the lush Summer canopy & growing fruits breathe on the right */}
      <div className="max-w-[820px]">
        <SectionHeader
          headingId="services-heading"
          seasonTag="Лето · Рост и созревание спроса"
          seasonColor="#D4B47C"
          title="Архитектура"
          accent="направлений"
          subtitle="Каждое направление строится под экономику бизнеса и работает в едином контуре аналитики — без шаблонных пакетов и разрозненных подрядчиков."
        />

        <div className="mt-12 border-t border-[var(--line-strong)]">
          {SERVICE_ITEMS.map((item) => {
            const isOpen = openId === item.id;
            const panelId = `service-panel-${item.id}`;

            return (
              <div
                key={item.id}
                className={`border-b border-[var(--line)] transition-colors duration-300 ${
                  isOpen ? "bg-[rgba(11,14,13,0.58)] backdrop-blur-xl" : "hover:bg-[rgba(246,243,236,0.03)]"
                }`}
              >
                <button
                  type="button"
                  aria-expanded={isOpen}
                  aria-controls={panelId}
                  onClick={() => setOpenId(item.id)}
                  className="flex w-full cursor-pointer items-center justify-between gap-4 px-4 py-6 text-left sm:px-6 sm:py-7"
                >
                  <div className="min-w-0">
                    <h3 className="text-[clamp(1.2rem,2.1vw,1.65rem)] font-medium tracking-[-0.022em] text-[var(--ink)]">
                      {item.title}
                    </h3>
                    <p className="mt-1 text-[13px] text-[var(--ink-muted)]">
                      {item.metricsHint}
                    </p>
                  </div>

                  <span
                    aria-hidden="true"
                    className={`grid h-8 w-8 shrink-0 place-items-center rounded-[2px] border transition-all duration-300 ${
                      isOpen
                        ? "rotate-45 border-[var(--gold)] bg-[var(--gold)] text-[#090B0A]"
                        : "border-[var(--line-strong)] text-[var(--ink-soft)]"
                    }`}
                  >
                    <Plus className="h-4 w-4" />
                  </span>
                </button>

                {isOpen ? (
                  <div
                    id={panelId}
                    className="px-4 pb-7 sm:px-6 sm:pb-8"
                  >
                    <p className="max-w-[60ch] text-[15px] leading-[1.65] text-[var(--ink-soft)]">
                      {item.lead}
                    </p>

                    <ul className="mt-5 space-y-2.5 border-t border-[var(--line)] pt-5">
                      {item.deliverables.map((line) => (
                        <li
                          key={line}
                          className="flex items-start gap-3 text-[14px] leading-[1.55] text-[var(--ink)]"
                        >
                          <span
                            aria-hidden="true"
                            className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--gold)]"
                          />
                          <span>{line}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
