import nodemailer from "nodemailer";
import type { LeadPayload } from "./validation.ts";
import { LEAD_DIRECTION_LABELS, sanitizeHeaderValue } from "./validation.ts";

export interface MailMessage {
  from: string;
  to: string;
  subject: string;
  text: string;
}

export interface MailTransport {
  sendMail(message: MailMessage): Promise<unknown>;
}

export interface SmtpConfig {
  leadToEmail: string;
  host: string;
  port: number;
  secure: boolean;
  user: string;
  pass: string;
  from: string;
}

export type TransportFactory = (config: SmtpConfig) => MailTransport;

function parseSmtpPort(rawPort: string | undefined): number | null {
  const trimmed = rawPort?.trim();
  if (!trimmed || !/^\d+$/.test(trimmed)) {
    return null;
  }
  const port = Number(trimmed);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    return null;
  }
  return port;
}

function readSmtpConfig(env: NodeJS.ProcessEnv = process.env): SmtpConfig | null {
  const leadToEmail = env.LEAD_TO_EMAIL?.trim() ?? "";
  const host = env.SMTP_HOST?.trim() ?? "";
  const port = parseSmtpPort(env.SMTP_PORT);
  const user = env.SMTP_USER?.trim() ?? "";
  const pass = env.SMTP_PASS?.trim() ?? "";
  const from = (env.SMTP_FROM?.trim() || user).trim();

  if (!leadToEmail || !host || port === null || !user || !pass || !from) {
    return null;
  }

  const rawSecure = env.SMTP_SECURE?.trim().toLowerCase();
  const secure =
    rawSecure === "true"
      ? true
      : rawSecure === "false"
        ? false
        : port === 465;

  return {
    leadToEmail,
    host,
    port,
    secure,
    user,
    pass,
    from,
  };
}

export function isSmtpConfigured(env: NodeJS.ProcessEnv = process.env): boolean {
  return readSmtpConfig(env) !== null;
}

function sanitizeBodyText(value: string): string {
  return value.replace(/[\x00-\x08\x0B-\x1F\x7F]/g, "").trim();
}

export function buildLeadEmail(payload: LeadPayload): { subject: string; text: string } {
  const safeName = sanitizeHeaderValue(payload.name);
  const safeContact = sanitizeHeaderValue(payload.contact);
  const directionLabel = sanitizeHeaderValue(
    LEAD_DIRECTION_LABELS[payload.direction] ?? payload.direction,
  );
  const safeMessage = sanitizeBodyText(payload.message ?? "");

  const subject = sanitizeHeaderValue(
    `Новая заявка с сайта: ${directionLabel} — ${safeName}`,
  );

  const lines = [
    "Новая заявка с сайта example.com",
    "",
    `Направление: ${directionLabel}`,
    `Имя: ${safeName}`,
    `Контакт: ${safeContact}`,
    `Комментарий: ${safeMessage || "—"}`,
    `Время (UTC): ${new Date().toISOString()}`,
  ];

  return {
    subject,
    text: lines.join("\n"),
  };
}

function createDefaultTransport(config: SmtpConfig): MailTransport {
  return nodemailer.createTransport({
    host: config.host,
    port: config.port,
    secure: config.secure,
    auth: {
      user: config.user,
      pass: config.pass,
    },
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 15_000,
  });
}

export async function sendLeadEmail(
  payload: LeadPayload,
  options: {
    env?: NodeJS.ProcessEnv;
    transportFactory?: TransportFactory;
  } = {},
): Promise<void> {
  const env = options.env ?? process.env;
  const resolvedConfig = readSmtpConfig(env);

  if (!resolvedConfig && !options.transportFactory) {
    throw new Error("SMTP_NOT_CONFIGURED");
  }

  const effectiveConfig: SmtpConfig = resolvedConfig ?? {
    leadToEmail: sanitizeHeaderValue(env.LEAD_TO_EMAIL?.trim() || "test@example.invalid"),
    host: sanitizeHeaderValue(env.SMTP_HOST?.trim() || "mock.invalid"),
    port: parseSmtpPort(env.SMTP_PORT) ?? 587,
    secure: env.SMTP_SECURE?.trim().toLowerCase() === "true",
    user: sanitizeHeaderValue(env.SMTP_USER?.trim() || "mock-user"),
    pass: "",
    from: sanitizeHeaderValue(
      env.SMTP_FROM?.trim() || env.SMTP_USER?.trim() || "noreply@example.invalid",
    ),
  };

  const transport = options.transportFactory
    ? options.transportFactory(effectiveConfig)
    : createDefaultTransport(effectiveConfig);

  const { subject, text } = buildLeadEmail(payload);

  await transport.sendMail({
    from: sanitizeHeaderValue(effectiveConfig.from),
    to: sanitizeHeaderValue(effectiveConfig.leadToEmail),
    subject,
    text,
  });
}
