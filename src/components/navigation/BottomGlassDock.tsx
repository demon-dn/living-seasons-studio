"use client";

import { useEffect, useState } from "react";
import { AGENCY_BRAND, type NavSectionItem } from "@/content/agency";
import {
  computeScrollSeason,
  getNearestSeason,
  type SeasonDescriptor,
} from "@/components/hero/seasonScroll";
import {
  ENABLE_VERSION_SWITCHER,
  PreviewVersionSwitcher,
} from "./PreviewVersionSwitcher";

export function BottomGlassDock() {
  const [activeId, setActiveId] = useState<NavSectionItem["id"]>("hero");
  const [progress, setProgress] = useState<number>(0);
  const [season, setSeason] = useState<SeasonDescriptor>(() =>
    getNearestSeason(0)
  );

  useEffect(() => {
    if (typeof window === "undefined") return;

    const syncScrollState = () => {
      const doc = document.documentElement;
      const maxScroll = Math.max(1, doc.scrollHeight - window.innerHeight);
      const ratio = Math.min(1, Math.max(0, window.scrollY / maxScroll));
      setProgress(Math.round(ratio * 100));

      const sFloat = computeScrollSeason();
      setSeason(getNearestSeason(sFloat));

      const probe = window.innerHeight * 0.42;
      const ids: NavSectionItem["id"][] = [
        "hero",
        "services",
        "harvest",
        "tenders",
        "brief",
      ];
      let current: NavSectionItem["id"] = "hero";
      for (const id of ids) {
        const el = document.getElementById(id);
        if (el && el.getBoundingClientRect().top <= probe) {
          current = id;
        }
      }
      setActiveId(current);
    };

    syncScrollState();
    window.addEventListener("scroll", syncScrollState, { passive: true });
    window.addEventListener("resize", syncScrollState, { passive: true });

    return () => {
      window.removeEventListener("scroll", syncScrollState);
      window.removeEventListener("resize", syncScrollState);
    };
  }, []);

  const handleNavigate = (
    event: React.MouseEvent<HTMLAnchorElement>,
    id: NavSectionItem["id"]
  ) => {
    const target = document.getElementById(id);
    if (!target) return;
    event.preventDefault();
    const reduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;
    target.scrollIntoView({
      behavior: reduced ? "auto" : "smooth",
      block: "start",
    });
    setActiveId(id);
  };

  // Format virtual 12-second cinema timecode in V2 mode (e.g. 00:06.4)
  const scrubSec = ((progress / 100) * 12).toFixed(1).padStart(4, "0");

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-[18px] z-40 flex justify-center px-3 sm:px-6">
      <nav
        aria-label="Основная навигация по разделам"
        className="bottom-dock pointer-events-auto relative w-full max-w-[780px] overflow-hidden px-3 py-2 sm:px-4"
      >
        {/* Hairline scroll progress glowing with active season accent */}
        <div
          aria-hidden="true"
          className="absolute inset-x-0 top-0 h-[1.5px] bg-[rgba(246,243,236,0.08)]"
        >
          <div
            className="h-full transition-[width,background-color] duration-200 ease-out"
            style={{
              width: `${progress}%`,
              backgroundColor: season.accent,
            }}
          />
        </div>

        <div className="flex items-center justify-between gap-2 sm:gap-3">
          {/* Quiet live season indicator + V2 cinema timecode */}
          <div
            className="hidden shrink-0 items-center gap-2 pr-1 text-[12px] text-[var(--ink-soft)] md:flex"
            title={`Текущий сезон: ${season.name} — ${season.phase}`}
          >
            <span
              aria-hidden="true"
              className="inline-block h-2 w-2 rounded-full transition-colors duration-300"
              style={{ backgroundColor: season.accent }}
            />
            <span className="min-w-[44px] font-medium text-[var(--ink)]">
              {season.name}
            </span>
            <span className="font-mono text-[10.5px] text-[var(--ink-muted)]">
              00:{scrubSec}
            </span>
          </div>

          {/* Minimal sleek navigation links */}
          <ul className="flex min-w-0 flex-1 items-center gap-0.5 overflow-x-auto sm:justify-center sm:gap-1">
            {AGENCY_BRAND.navSections.map((item) => {
              const isActive = activeId === item.id;
              return (
                <li key={item.id} className="shrink-0">
                  <a
                    href={`#${item.id}`}
                    onClick={(e) => handleNavigate(e, item.id)}
                    aria-current={isActive ? "location" : undefined}
                    className={`inline-flex items-center rounded-[2px] px-2.5 py-1.5 text-[12.5px] font-medium whitespace-nowrap transition-colors sm:px-3 sm:text-[13px] ${
                      isActive
                        ? "bg-[rgba(246,243,236,0.14)] text-[var(--ink)]"
                        : "text-[var(--ink-soft)] hover:bg-[rgba(246,243,236,0.06)] hover:text-[var(--ink)]"
                    }`}
                  >
                    {item.label}
                  </a>
                </li>
              );
            })}
          </ul>

          {/* Compact V2 | V3 comparison switch (rendered only when ENABLE_VERSION_SWITCHER is true) */}
          {ENABLE_VERSION_SWITCHER ? (
            <div className="hidden shrink-0 sm:block">
              <PreviewVersionSwitcher compact />
            </div>
          ) : null}

          {/* Primary CTA */}
          <a
            href="#brief"
            onClick={(e) => handleNavigate(e, "brief")}
            className="inline-flex shrink-0 items-center rounded-[2px] bg-[var(--gold)] px-3.5 py-1.5 text-[12.5px] font-semibold whitespace-nowrap text-[#05070A] transition-colors hover:bg-[var(--gold-strong)] sm:px-4 sm:text-[13px]"
          >
            Заявка
          </a>
        </div>
      </nav>
    </div>
  );
}
