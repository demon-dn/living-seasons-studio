import { NextResponse } from "next/server";
import { isSmtpConfigured, sendLeadEmail } from "@/lib/mailer";
import { createRateLimiter, getClientIp } from "@/lib/rateLimit";
import {
  isAllowedRequestOrigin,
  isHoneypotTriggered,
  leadSchema,
} from "@/lib/validation";

export const runtime = "nodejs";

const MAX_BODY_BYTES = 16_384;
const DEFAULT_RATE_LIMIT_MAX_PER_HOUR = 10;

function resolveRateLimitMax(env: NodeJS.ProcessEnv = process.env): number {
  const raw = env.RATE_LIMIT_MAX_PER_HOUR?.trim();
  if (!raw || !/^\d+$/.test(raw)) {
    return DEFAULT_RATE_LIMIT_MAX_PER_HOUR;
  }
  const parsed = Number(raw);
  if (!Number.isInteger(parsed) || parsed < 1 || parsed > 1000) {
    return DEFAULT_RATE_LIMIT_MAX_PER_HOUR;
  }
  return parsed;
}

const limiter = createRateLimiter({
  windowMs: 3_600_000,
  maxRequests: resolveRateLimitMax(),
  maxKeys: 10_000,
});

function jsonNoStore(
  body: Record<string, unknown>,
  status: number,
  extraHeaders?: Record<string, string>,
): NextResponse {
  return NextResponse.json(body, {
    status,
    headers: {
      "Cache-Control": "no-store",
      ...extraHeaders,
    },
  });
}

export async function POST(request: Request): Promise<NextResponse> {
  if (!isAllowedRequestOrigin(request.headers)) {
    return jsonNoStore({ ok: false, error: "Forbidden origin" }, 403);
  }

  const clientIp = getClientIp(request.headers);
  const rateResult = limiter.check(clientIp);
  if (!rateResult.allowed) {
    return jsonNoStore(
      { ok: false, error: "Too many requests" },
      429,
      { "Retry-After": String(rateResult.retryAfterSeconds) },
    );
  }

  const contentLengthHeader = request.headers.get("content-length");
  if (contentLengthHeader) {
    const declaredLength = Number(contentLengthHeader);
    if (Number.isFinite(declaredLength) && declaredLength > MAX_BODY_BYTES) {
      return jsonNoStore({ ok: false, error: "Payload too large" }, 400);
    }
  }

  let rawBody = "";
  try {
    rawBody = await request.text();
  } catch {
    return jsonNoStore({ ok: false, error: "Invalid request body" }, 400);
  }

  if (Buffer.byteLength(rawBody, "utf8") > MAX_BODY_BYTES) {
    return jsonNoStore({ ok: false, error: "Payload too large" }, 400);
  }

  let rawJson: unknown;
  try {
    rawJson = JSON.parse(rawBody);
  } catch {
    return jsonNoStore({ ok: false, error: "Invalid JSON" }, 400);
  }

  if (typeof rawJson !== "object" || rawJson === null || Array.isArray(rawJson)) {
    return jsonNoStore({ ok: false, error: "Validation failed" }, 400);
  }

  const parsed = leadSchema.safeParse(rawJson);
  if (!parsed.success) {
    return jsonNoStore({ ok: false, error: "Validation failed" }, 400);
  }

  if (isHoneypotTriggered(parsed.data)) {
    return jsonNoStore({ ok: true, accepted: true }, 200);
  }

  if (!isSmtpConfigured()) {
    return jsonNoStore(
      { ok: false, error: "Сервис приёма заявок временно не настроен" },
      503,
    );
  }

  try {
    await sendLeadEmail(parsed.data);
  } catch (error) {
    const errorCode = error instanceof Error ? error.name : "UnknownError";
    console.error(`[api/lead] Delivery failed: ${errorCode}`);
    return jsonNoStore(
      { ok: false, error: "Не удалось отправить заявку" },
      500,
    );
  }

  return jsonNoStore({ ok: true, message: "Заявка отправлена" }, 200);
}
