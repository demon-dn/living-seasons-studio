"use client";

import { useState, type FormEvent } from "react";
import {
  AlertCircle,
  ArrowUpRight,
  CheckCircle2,
  Loader2,
  Mail,
  Send,
} from "lucide-react";
import {
  AGENCY_BRAND,
  LEAD_DIRECTIONS,
  type LeadDirection,
} from "@/content/agency";
import { SectionHeader } from "@/components/ui/SectionHeader";

type SubmitStatus =
  | { state: "idle" }
  | { state: "submitting" }
  | { state: "success"; message: string }
  | { state: "error"; message: string };

interface FieldErrors {
  name?: string;
  contact?: string;
  consent?: string;
}

export function ContactIntake() {
  const [name, setName] = useState("");
  const [contact, setContact] = useState("");
  const [direction, setDirection] = useState<LeadDirection>(
    LEAD_DIRECTIONS[0]?.value ?? "complex"
  );
  const [message, setMessage] = useState("");
  const [website, setWebsite] = useState("");
  const [consent, setConsent] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [status, setStatus] = useState<SubmitStatus>({ state: "idle" });

  const telegramSlug = AGENCY_BRAND.telegramHandle.replace(/^@/, "");
  const telegramUrl = `https://t.me/${encodeURIComponent(telegramSlug)}`;

  const validateClient = (): FieldErrors => {
    const errors: FieldErrors = {};
    const trimmedName = name.trim();
    const trimmedContact = contact.trim();

    if (trimmedName.length < 2) {
      errors.name = "Укажите имя или название компании (от 2 символов).";
    } else if (trimmedName.length > 100) {
      errors.name = "Имя не должно превышать 100 символов.";
    }

    if (trimmedContact.length < 3) {
      errors.contact = "Укажите Telegram, телефон или email для ответа.";
    } else if (trimmedContact.length > 120) {
      errors.contact = "Контакт не должен превышать 120 символов.";
    }

    if (!consent) {
      errors.consent = "Подтвердите согласие на обработку контактных данных.";
    }

    return errors;
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const errors = validateClient();
    setFieldErrors(errors);

    if (Object.keys(errors).length > 0) {
      setStatus({
        state: "error",
        message: "Заполните обязательные поля брифа перед отправкой.",
      });
      return;
    }

    if (process.env.NEXT_PUBLIC_STATIC_DEMO === "true") {
      setStatus({
        state: "success",
        message:
          "Демо-режим GitHub Pages: поля брифа проверены. На боевом Docker-сервере заявка отправляется через SMTP (/api/lead).",
      });
      return;
    }

    setStatus({ state: "submitting" });

    try {
      const response = await fetch("/api/lead", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          contact: contact.trim(),
          direction,
          message: message.trim(),
          website,
        }),
      });

      let payloadMessage: string | undefined;
      try {
        const data = (await response.json()) as {
          ok?: boolean;
          message?: string;
        };
        if (typeof data.message === "string" && data.message.trim().length > 0) {
          payloadMessage = data.message;
        }
      } catch {
        payloadMessage = undefined;
      }

      if (response.ok) {
        setName("");
        setContact("");
        setMessage("");
        setWebsite("");
        setConsent(false);
        setFieldErrors({});
        setStatus({
          state: "success",
          message:
            payloadMessage ??
            "Заявка принята. Вернёмся с первичным разбором в течение 2 рабочих часов.",
        });
        return;
      }

      if (response.status === 400) {
        setStatus({
          state: "error",
          message:
            "Проверьте корректность введённых данных (имя, контакт, описание) и повторите отправку.",
        });
        return;
      }

      if (response.status === 429) {
        const retryAfter = response.headers.get("Retry-After");
        setStatus({
          state: "error",
          message: retryAfter
            ? `Превышен лимит отправок. Повторите через ${retryAfter} сек. или напишите в Telegram.`
            : "Превышен лимит отправок. Повторите позже или напишите в Telegram.",
        });
        return;
      }

      if (response.status === 503) {
        setStatus({
          state: "error",
          message: `Почтовый шлюз ещё не настроен в .env. Напишите напрямую на ${AGENCY_BRAND.emailDisplay} или в ${AGENCY_BRAND.telegramHandle}.`,
        });
        return;
      }

      setStatus({
        state: "error",
        message: `Ошибка сервера (${response.status}). Напишите на ${AGENCY_BRAND.emailDisplay} или в ${AGENCY_BRAND.telegramHandle}.`,
      });
    } catch {
      setStatus({
        state: "error",
        message: `Сетевая ошибка при отправке. Проверьте соединение или напишите на ${AGENCY_BRAND.emailDisplay}.`,
      });
    }
  };

  const isSubmitting = status.state === "submitting";

  return (
    <section
      id="brief"
      aria-labelledby="brief-heading"
      className="min-h-[82vh] border-t border-[var(--line)] py-24 sm:py-32"
    >
      <SectionHeader
        headingId="brief-heading"
        seasonTag="Зима · Кристальная ясность и старт нового цикла"
        seasonColor="#CFE1F5"
        title="Обсудим стратегию"
        accent="под вашу задачу"
        subtitle="Опишите бизнес, каналы привлечения или номер интересующей закупки — вернёмся с предметным разбором и дорожной картой без шаблонных КП."
      />

      <div className="mt-12 grid max-w-[1080px] grid-cols-1 gap-10 lg:grid-cols-[0.82fr_1.18fr] lg:items-start">
        <div className="flex flex-col justify-between gap-8">
          <ol className="divide-y divide-[var(--line)] border-y border-[var(--line)]">
            <li className="py-4 text-[14.5px] leading-[1.6] text-[var(--ink-soft)]">
              <strong className="block font-medium text-[var(--ink)]">
                Фиксация цели
              </strong>
              Спрос из SEO, Яндекса и Авито, запуск AI-ботов или тендерное сопровождение.
            </li>
            <li className="py-4 text-[14.5px] leading-[1.6] text-[var(--ink-soft)]">
              <strong className="block font-medium text-[var(--ink)]">
                Экспресс-аудит
              </strong>
              Разбираем сайт, рекламные кабинеты, воронку чатов или закупочную документацию.
            </li>
            <li className="py-4 text-[14.5px] leading-[1.6] text-[var(--ink-soft)]">
              <strong className="block font-medium text-[var(--ink)]">
                Дорожная карта
              </strong>
              Согласовываем KPI, смету и запуск в едином окне с доступом к Tender AI-CRM.
            </li>
          </ol>

          <div className="space-y-3">
            <a
              href={`mailto:${AGENCY_BRAND.emailDisplay}`}
              className="flex items-center justify-between gap-3 border-b border-[var(--line)] py-3 text-sm text-[var(--ink)] transition-colors hover:border-[var(--gold)] hover:text-[var(--gold)]"
            >
              <span className="inline-flex items-center gap-2.5">
                <Mail className="h-4 w-4 text-[var(--gold)]" aria-hidden="true" />
                <span>{AGENCY_BRAND.emailDisplay}</span>
              </span>
              <ArrowUpRight className="h-4 w-4 text-[var(--ink-muted)]" aria-hidden="true" />
            </a>

            <a
              href={telegramUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-between gap-3 border-b border-[var(--line)] py-3 text-sm text-[var(--ink)] transition-colors hover:border-[var(--gold)] hover:text-[var(--gold)]"
            >
              <span className="inline-flex items-center gap-2.5">
                <Send className="h-4 w-4 text-[var(--gold)]" aria-hidden="true" />
                <span>{AGENCY_BRAND.telegramHandle}</span>
              </span>
              <ArrowUpRight className="h-4 w-4 text-[var(--ink-muted)]" aria-hidden="true" />
            </a>
          </div>
        </div>

        {/* Single smoked-glass brief panel refracting the snowy bare winter branches behind */}
        <form
          onSubmit={handleSubmit}
          noValidate
          className="glass-panel relative p-6 sm:p-8"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -left-[9999px] h-0 w-0 overflow-hidden opacity-0"
          >
            <label htmlFor="brief-website">Website</label>
            <input
              id="brief-website"
              name="website"
              type="text"
              tabIndex={-1}
              autoComplete="off"
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
            />
          </div>

          <div className="space-y-5">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="brief-name"
                  className="block text-[12.5px] font-medium text-[var(--ink-soft)]"
                >
                  Имя или компания *
                </label>
                <input
                  id="brief-name"
                  name="name"
                  type="text"
                  required
                  minLength={2}
                  maxLength={100}
                  autoComplete="name"
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    if (fieldErrors.name) {
                      setFieldErrors((prev) => ({ ...prev, name: undefined }));
                    }
                  }}
                  aria-invalid={Boolean(fieldErrors.name)}
                  aria-describedby={fieldErrors.name ? "brief-name-error" : undefined}
                  placeholder="Алексей · ТехноПром"
                  className="mt-1.5 w-full rounded-[2px] border border-[var(--line-strong)] bg-[rgba(9,11,10,0.68)] px-3.5 py-2.5 text-sm text-[var(--ink)] placeholder:text-[var(--ink-muted)] focus:border-[var(--gold)]"
                />
                {fieldErrors.name ? (
                  <p id="brief-name-error" className="mt-1 text-xs text-[#F87171]">
                    {fieldErrors.name}
                  </p>
                ) : null}
              </div>

              <div>
                <label
                  htmlFor="brief-contact"
                  className="block text-[12.5px] font-medium text-[var(--ink-soft)]"
                >
                  Telegram / телефон / email *
                </label>
                <input
                  id="brief-contact"
                  name="contact"
                  type="text"
                  required
                  minLength={3}
                  maxLength={120}
                  value={contact}
                  onChange={(e) => {
                    setContact(e.target.value);
                    if (fieldErrors.contact) {
                      setFieldErrors((prev) => ({ ...prev, contact: undefined }));
                    }
                  }}
                  aria-invalid={Boolean(fieldErrors.contact)}
                  aria-describedby={fieldErrors.contact ? "brief-contact-error" : undefined}
                  placeholder="@username или +7 999 ..."
                  className="mt-1.5 w-full rounded-[2px] border border-[var(--line-strong)] bg-[rgba(9,11,10,0.68)] px-3.5 py-2.5 text-sm text-[var(--ink)] placeholder:text-[var(--ink-muted)] focus:border-[var(--gold)]"
                />
                {fieldErrors.contact ? (
                  <p id="brief-contact-error" className="mt-1 text-xs text-[#F87171]">
                    {fieldErrors.contact}
                  </p>
                ) : null}
              </div>
            </div>

            <div>
              <label
                htmlFor="brief-direction"
                className="block text-[12.5px] font-medium text-[var(--ink-soft)]"
              >
                Приоритетное направление
              </label>
              <select
                id="brief-direction"
                name="direction"
                value={direction}
                onChange={(e) => setDirection(e.target.value as LeadDirection)}
                className="mt-1.5 w-full rounded-[2px] border border-[var(--line-strong)] bg-[#0C100E] px-3.5 py-2.5 text-sm text-[var(--ink)] focus:border-[var(--gold)]"
              >
                {LEAD_DIRECTIONS.map((dir) => (
                  <option key={dir.value} value={dir.value}>
                    {dir.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="brief-message"
                  className="block text-[12.5px] font-medium text-[var(--ink-soft)]"
                >
                  Задача и контекст
                </label>
                <span className="font-mono text-[10.5px] text-[var(--ink-muted)]">
                  {message.length}/1500
                </span>
              </div>
              <textarea
                id="brief-message"
                name="message"
                rows={4}
                maxLength={1500}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Сайт, текущие каналы заявок, регион работы или ссылка на тендер"
                className="mt-1.5 w-full resize-y rounded-[2px] border border-[var(--line-strong)] bg-[rgba(9,11,10,0.68)] px-3.5 py-2.5 text-sm leading-relaxed text-[var(--ink)] placeholder:text-[var(--ink-muted)] focus:border-[var(--gold)]"
              />
            </div>

            <div>
              <label className="flex cursor-pointer items-start gap-2.5 text-xs leading-relaxed text-[var(--ink-soft)]">
                <input
                  id="brief-consent"
                  name="consent"
                  type="checkbox"
                  required
                  checked={consent}
                  onChange={(e) => {
                    setConsent(e.target.checked);
                    if (fieldErrors.consent) {
                      setFieldErrors((prev) => ({ ...prev, consent: undefined }));
                    }
                  }}
                  aria-invalid={Boolean(fieldErrors.consent)}
                  aria-describedby={fieldErrors.consent ? "brief-consent-error" : undefined}
                  className="mt-0.5 h-4 w-4 shrink-0 rounded-[2px] border border-[var(--line-strong)] accent-[var(--gold)]"
                />
                <span>
                  Согласен на обработку контактных данных для обратной связи и подготовки расчёта.
                </span>
              </label>
              {fieldErrors.consent ? (
                <p id="brief-consent-error" className="mt-1 text-xs text-[#F87171]">
                  {fieldErrors.consent}
                </p>
              ) : null}
            </div>

            {status.state === "success" ? (
              <div
                role="status"
                aria-live="polite"
                className="flex items-start gap-2.5 rounded-[2px] border border-[rgba(110,231,168,0.32)] bg-[rgba(46,139,87,0.16)] p-3.5 text-sm text-[var(--ink)]"
              >
                <CheckCircle2
                  className="mt-0.5 h-4 w-4 shrink-0 text-[#6EE7A8]"
                  aria-hidden="true"
                />
                <span>{status.message}</span>
              </div>
            ) : null}

            {status.state === "error" ? (
              <div
                role="alert"
                aria-live="assertive"
                className="flex items-start gap-2.5 rounded-[2px] border border-[rgba(248,113,113,0.35)] bg-[rgba(217,59,43,0.14)] p-3.5 text-sm text-[#FECACA]"
              >
                <AlertCircle
                  className="mt-0.5 h-4 w-4 shrink-0 text-[#F87171]"
                  aria-hidden="true"
                />
                <span>{status.message}</span>
              </div>
            ) : null}

            <div className="pt-1">
              <button
                type="submit"
                disabled={isSubmitting}
                className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-[3px] bg-[var(--gold)] px-6 py-3.5 text-sm font-semibold text-[#090B0A] transition-colors hover:bg-[var(--gold-strong)] disabled:cursor-not-allowed disabled:opacity-65 sm:w-auto"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    <span>Отправка…</span>
                  </>
                ) : (
                  <>
                    <span>Отправить заявку</span>
                    <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                  </>
                )}
              </button>
            </div>
          </div>
        </form>
      </div>
    </section>
  );
}
