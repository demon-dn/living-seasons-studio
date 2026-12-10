import { z } from "zod";

export const LEAD_DIRECTION_VALUES = [
  "complex",
  "seo",
  "yandex",
  "avito",
  "content",
  "ai-bots",
  "tenders",
] as const;

export type LeadDirectionValue = (typeof LEAD_DIRECTION_VALUES)[number];

export const LEAD_DIRECTION_LABELS: Record<LeadDirectionValue, string> = {
  complex: "Комплексная стратегия (PR + AI + Торги)",
  seo: "SEO-архитектура и органика",
  yandex: "Яндекс.Директ и сквозная аналитика",
  avito: "Сопровождение и витрина на Авито",
  content: "Контент-менеджмент, PR и SERM",
  "ai-bots": "Внедрение AI-ботов (Web / TG / MAX / Авито)",
  tenders: "Тендерное сопровождение и Tender AI-CRM",
};

export function sanitizeHeaderValue(value: string): string {
  return value
    .replace(/[\r\n\0]/g, " ")
    .replace(/[\x00-\x1F\x7F]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function sanitizeMessageText(value: string): string {
  return value.replace(/[\x00-\x08\x0B-\x1F\x7F]/g, "").trim();
}

export const leadSchema = z.object({
  name: z
    .string()
    .transform((value) => sanitizeHeaderValue(value))
    .pipe(z.string().min(2).max(100)),
  contact: z
    .string()
    .transform((value) => sanitizeHeaderValue(value))
    .pipe(z.string().min(3).max(120)),
  direction: z.enum(LEAD_DIRECTION_VALUES),
  message: z
    .string()
    .transform((value) => sanitizeMessageText(value))
    .pipe(z.string().max(1500))
    .optional()
    .default(""),
  website: z.string().max(200).optional().default(""),
});

export type LeadPayload = z.infer<typeof leadSchema>;

export function isHoneypotTriggered(payload: { website?: string }): boolean {
  return Boolean(payload.website && payload.website.trim().length > 0);
}

const PRODUCTION_HOST = "example.com";
const PRODUCTION_ORIGIN = "https://example.com";

const LOOPBACK_HOSTS = new Set([
  "127.0.0.1:3010",
  "localhost:3010",
  "127.0.0.1:3000",
  "localhost:3000",
  "127.0.0.1",
  "localhost",
]);

const LOOPBACK_ORIGINS = new Set([
  "http://127.0.0.1:3010",
  "http://localhost:3010",
  "http://127.0.0.1:3000",
  "http://localhost:3000",
  "http://127.0.0.1",
  "http://localhost",
]);

function isLoopbackHostname(hostname: string): boolean {
  const normalized = hostname.trim().toLowerCase();
  return normalized === "127.0.0.1" || normalized === "localhost" || normalized === "[::1]";
}

export function isAllowedRequestOrigin(
  headers: Headers,
  env: NodeJS.ProcessEnv = process.env,
): boolean {
  const rawHost = headers.get("host");
  if (!rawHost) {
    return false;
  }

  const normalizedHost = rawHost.trim().toLowerCase();
  if (!normalizedHost) {
    return false;
  }

  const trustedHosts = new Set<string>([PRODUCTION_HOST]);
  const trustedOrigins = new Set<string>([PRODUCTION_ORIGIN]);

  let siteUrlOrigin: string | null = null;
  let siteUrlHost: string | null = null;
  let siteUrlIsLoopback = false;

  const rawSiteUrl = env.SITE_URL?.trim();
  if (rawSiteUrl) {
    try {
      const parsedSiteUrl = new URL(rawSiteUrl);
      if (parsedSiteUrl.protocol === "http:" || parsedSiteUrl.protocol === "https:") {
        siteUrlOrigin = parsedSiteUrl.origin.toLowerCase();
        siteUrlHost = parsedSiteUrl.host.toLowerCase();
        siteUrlIsLoopback = isLoopbackHostname(parsedSiteUrl.hostname);
        trustedOrigins.add(siteUrlOrigin);
        trustedHosts.add(siteUrlHost);
      }
    } catch {
      return false;
    }
  }

  const allowLoopback =
    env.NODE_ENV !== "production" ||
    env.ALLOW_LOCALHOST_ORIGIN === "true" ||
    !rawSiteUrl ||
    siteUrlIsLoopback;

  if (allowLoopback) {
    for (const host of LOOPBACK_HOSTS) {
      trustedHosts.add(host);
    }
    for (const origin of LOOPBACK_ORIGINS) {
      trustedOrigins.add(origin);
    }
  }

  if (!trustedHosts.has(normalizedHost)) {
    return false;
  }

  const rawOrigin = headers.get("origin");
  if (rawOrigin === null) {
    return true;
  }

  const trimmedOrigin = rawOrigin.trim();
  if (!trimmedOrigin) {
    return false;
  }

  let parsedOrigin: URL;
  try {
    parsedOrigin = new URL(trimmedOrigin);
  } catch {
    return false;
  }

  const normalizedOrigin = parsedOrigin.origin.toLowerCase();
  if (!trustedOrigins.has(normalizedOrigin)) {
    return false;
  }

  const originHost = parsedOrigin.host.toLowerCase();
  if (originHost === normalizedHost) {
    return true;
  }

  if (siteUrlOrigin && siteUrlHost && normalizedOrigin === siteUrlOrigin && normalizedHost === siteUrlHost) {
    return true;
  }

  return false;
}
