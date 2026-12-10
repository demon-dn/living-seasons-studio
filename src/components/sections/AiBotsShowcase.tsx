"use client";

import { useState } from "react";
import { BOT_CHANNELS, type BotChannelId } from "@/content/agency";
import { SectionHeader } from "@/components/ui/SectionHeader";

export function AiBotsShowcase() {
  const [activeChannel, setActiveChannel] = useState<BotChannelId>("web");
  const scenario =
    BOT_CHANNELS.find((ch) => ch.id === activeChannel) ?? BOT_CHANNELS[0];

  return (
    <section
      id="ai-bots"
      aria-labelledby="ai-bots-heading"
      className="border-t border-[var(--line)] py-24 sm:py-32"
    >
      <SectionHeader
        headingId="ai-bots-heading"
        seasonTag="Осень · Автоматизация и сбор урожая"
        seasonColor="#E05A2B"
        title="AI чат-боты"
        accent="в четырёх каналах"
        subtitle="Внедряем интеллектуальных ассистентов в Web, Telegram, MAX и Авито. Агент отвечает по вашей базе знаний за секунды, квалифицирует клиента и заводит сделку в CRM."
      />

      <div className="mt-12 grid max-w-[1060px] grid-cols-1 gap-8 lg:grid-cols-[0.78fr_1.22fr] lg:items-start">
        {/* Sleek open channel tabs (no nested box spam) */}
        <div
          role="tablist"
          aria-label="Каналы AI-автоматизации"
          className="flex flex-col border-t border-[var(--line)]"
        >
          {BOT_CHANNELS.map((ch) => {
            const isActive = ch.id === activeChannel;
            return (
              <button
                key={ch.id}
                role="tab"
                type="button"
                aria-selected={isActive}
                onClick={() => setActiveChannel(ch.id)}
                className={`cursor-pointer border-b border-[var(--line)] px-4 py-5 text-left transition-all duration-200 ${
                  isActive
                    ? "bg-[rgba(11,14,13,0.68)] text-[var(--ink)] backdrop-blur-xl"
                    : "text-[var(--ink-soft)] hover:bg-[rgba(246,243,236,0.03)] hover:text-[var(--ink)]"
                }`}
              >
                <div className="flex items-baseline justify-between gap-3">
                  <span
                    className={`text-[18px] font-medium tracking-[-0.02em] ${
                      isActive ? "text-[var(--gold)]" : "text-[var(--ink)]"
                    }`}
                  >
                    {ch.label}
                  </span>
                  <span className="font-mono text-[11px] text-[var(--ink-muted)]">
                    {ch.sla}
                  </span>
                </div>
                <p className="mt-1.5 text-[13.5px] leading-[1.5] text-[var(--ink-soft)]">
                  {ch.summary}
                </p>
              </button>
            );
          })}
        </div>

        {/* Single smoked optical glass live dialogue console */}
        <div
          role="tabpanel"
          aria-label={`Сценарий канала ${scenario.label}`}
          className="glass-panel p-5 sm:p-7"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--line)] pb-4 text-[12.5px]">
            <span className="font-medium text-[var(--ink)]">
              Канал: {scenario.label}
            </span>
            <span className="font-mono text-[11px] text-[var(--gold)]">
              {scenario.crmRoute}
            </span>
          </div>

          <div className="mt-5 space-y-3.5">
            {scenario.messages.map((msg, idx) => {
              const isAi = msg.role === "ai";
              return (
                <div
                  key={`${scenario.id}-${idx}`}
                  className={`flex flex-col ${isAi ? "items-start" : "items-end"}`}
                >
                  <div
                    className={`max-w-[88%] rounded-[3px] px-4 py-3 text-[14px] leading-[1.55] ${
                      isAi
                        ? "border border-[rgba(212,180,124,0.28)] bg-[rgba(212,180,124,0.1)] text-[var(--ink)]"
                        : "border border-[var(--line)] bg-[rgba(246,243,236,0.06)] text-[var(--ink-soft)]"
                    }`}
                  >
                    {msg.text}
                  </div>
                  {msg.meta ? (
                    <span className="mt-1 font-mono text-[10.5px] text-[var(--ink-muted)]">
                      {msg.meta}
                    </span>
                  ) : null}
                </div>
              );
            })}
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--line)] pt-4 font-mono text-[11px] text-[var(--ink-muted)]">
            <span>RAG · База знаний + CRM</span>
            <span>Синтетический демо-диалог</span>
          </div>
        </div>
      </div>
    </section>
  );
}
