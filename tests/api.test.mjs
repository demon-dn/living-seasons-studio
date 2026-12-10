import test from "node:test";
import assert from "node:assert/strict";

import {
  LEAD_DIRECTION_VALUES,
  isAllowedRequestOrigin,
  isHoneypotTriggered,
  leadSchema,
  sanitizeHeaderValue,
} from "../src/lib/validation.ts";
import { createRateLimiter, getClientIp } from "../src/lib/rateLimit.ts";
import {
  buildLeadEmail,
  isSmtpConfigured,
  sendLeadEmail,
} from "../src/lib/mailer.ts";

test("leadSchema accepts valid payload and trims fields", () => {
  const result = leadSchema.safeParse({
    name: "  Алексей Смирнов  ",
    contact: "  @alex_smirnov  ",
    direction: "ai-bots",
    message: "  Нужен AI-ассистент для Telegram и сайта.  ",
  });

  assert.equal(result.success, true);
  assert.deepEqual(result.data, {
    name: "Алексей Смирнов",
    contact: "@alex_smirnov",
    direction: "ai-bots",
    message: "Нужен AI-ассистент для Telegram и сайта.",
    website: "",
  });
});

test("leadSchema accepts every direction in LEAD_DIRECTION_VALUES", () => {
  for (const direction of LEAD_DIRECTION_VALUES) {
    const result = leadSchema.safeParse({
      name: "Мария",
      contact: "+7 999 000-11-22",
      direction,
    });
    assert.equal(result.success, true, `Expected direction "${direction}" to pass`);
  }
});

test("leadSchema rejects short name, short contact, invalid direction, and oversized message", () => {
  const shortName = leadSchema.safeParse({
    name: " А ",
    contact: "test@example.com",
    direction: "seo",
  });
  assert.equal(shortName.success, false);

  const shortContact = leadSchema.safeParse({
    name: "Иван",
    contact: " ab ",
    direction: "seo",
  });
  assert.equal(shortContact.success, false);

  const invalidDirection = leadSchema.safeParse({
    name: "Иван",
    contact: "ivan@example.com",
    direction: "unknown-service",
  });
  assert.equal(invalidDirection.success, false);

  const oversizedMessage = leadSchema.safeParse({
    name: "Иван",
    contact: "ivan@example.com",
    direction: "tenders",
    message: "x".repeat(1501),
  });
  assert.equal(oversizedMessage.success, false);
});

test("sanitizeHeaderValue strips CR, LF, NUL, and control characters", () => {
  const dirty = "Иван\r\nBcc: attacker@evil.com\0\x07\x1F\t  Тест\x7F";
  const clean = sanitizeHeaderValue(dirty);

  assert.equal(clean, "Иван Bcc: attacker@evil.com Тест");
  assert.equal(/[\r\n\0\x00-\x1F\x7F]/.test(clean), false);
});

test("isHoneypotTriggered detects filled website field and ignores empty/whitespace", () => {
  assert.equal(isHoneypotTriggered({}), false);
  assert.equal(isHoneypotTriggered({ website: "" }), false);
  assert.equal(isHoneypotTriggered({ website: "   \t\n  " }), false);
  assert.equal(isHoneypotTriggered({ website: "https://spam.invalid" }), true);
});

test("isAllowedRequestOrigin validates Host and Origin against trusted allowlist", () => {
  const prodEnv = {
    NODE_ENV: "production",
    SITE_URL: "https://example.com",
  };

  assert.equal(
    isAllowedRequestOrigin(
      new Headers({
        host: "example.com",
        origin: "https://example.com",
      }),
      prodEnv,
    ),
    true,
  );

  assert.equal(
    isAllowedRequestOrigin(
      new Headers({
        host: "evil.com",
        origin: "https://evil.com",
      }),
      prodEnv,
    ),
    false,
  );

  assert.equal(
    isAllowedRequestOrigin(
      new Headers({
        host: "example.com",
        origin: "https://evil.com",
      }),
      prodEnv,
    ),
    false,
  );

  assert.equal(
    isAllowedRequestOrigin(
      new Headers({
        origin: "https://example.com",
      }),
      prodEnv,
    ),
    false,
  );

  assert.equal(
    isAllowedRequestOrigin(
      new Headers({
        host: "127.0.0.1:3010",
        origin: "http://127.0.0.1:3010",
      }),
      prodEnv,
    ),
    false,
  );

  assert.equal(
    isAllowedRequestOrigin(
      new Headers({
        host: "127.0.0.1:3010",
        origin: "http://127.0.0.1:3010",
      }),
      {
        ...prodEnv,
        ALLOW_LOCALHOST_ORIGIN: "true",
      },
    ),
    true,
  );

  assert.equal(
    isAllowedRequestOrigin(
      new Headers({
        host: "127.0.0.1:3010",
        origin: "http://127.0.0.1:3010",
      }),
      {
        NODE_ENV: "production",
      },
    ),
    true,
  );

  assert.equal(
    isAllowedRequestOrigin(
      new Headers({
        host: "127.0.0.1:3010",
        origin: "http://127.0.0.1:3010",
      }),
      {
        NODE_ENV: "production",
        SITE_URL: "http://127.0.0.1:3010",
      },
    ),
    true,
  );

  assert.equal(
    isAllowedRequestOrigin(
      new Headers({
        host: "example.com",
        origin: "null",
      }),
      prodEnv,
    ),
    false,
  );

  assert.equal(
    isAllowedRequestOrigin(
      new Headers({
        host: "example.com",
        origin: "https://example.com.evil.com",
      }),
      prodEnv,
    ),
    false,
  );

  assert.equal(
    isAllowedRequestOrigin(
      new Headers({
        host: "example.com",
        origin: "https://example.com",
      }),
      prodEnv,
    ),
    true,
  );

  assert.equal(
    isAllowedRequestOrigin(
      new Headers({
        host: "example.com",
        origin: "https://example.com",
        "x-forwarded-host": "evil.com",
      }),
      prodEnv,
    ),
    true,
  );
});

test("leadSchema rejects control-characters-only name and contact that sanitize to empty strings", () => {
  const controlOnlyName = leadSchema.safeParse({
    name: "\x00\x01\x02",
    contact: "valid@example.com",
    direction: "seo",
  });
  assert.equal(controlOnlyName.success, false);

  const controlOnlyContact = leadSchema.safeParse({
    name: "Алексей",
    contact: "\x00\x01\x02\x03",
    direction: "seo",
  });
  assert.equal(controlOnlyContact.success, false);
});

test("createRateLimiter enforces sliding window, resets after window, and isolates per IP", () => {
  const limiter = createRateLimiter({
    windowMs: 60_000,
    maxRequests: 2,
    maxKeys: 100,
  });

  const t0 = 1_700_000_000_000;

  const r1 = limiter.check("10.0.0.1", t0);
  assert.equal(r1.allowed, true);
  assert.equal(r1.remaining, 1);
  assert.equal(r1.retryAfterSeconds, 0);

  const r2 = limiter.check("10.0.0.1", t0 + 1_000);
  assert.equal(r2.allowed, true);
  assert.equal(r2.remaining, 0);

  const r3 = limiter.check("10.0.0.1", t0 + 2_000);
  assert.equal(r3.allowed, false);
  assert.equal(r3.remaining, 0);
  assert.ok(r3.retryAfterSeconds > 0);

  // Isolated per IP
  const otherIp = limiter.check("10.0.0.2", t0 + 2_000);
  assert.equal(otherIp.allowed, true);
  assert.equal(otherIp.remaining, 1);

  // Sliding window: oldest request (t0) expired, t0+1000 still active
  const afterFirstExpires = limiter.check("10.0.0.1", t0 + 60_001);
  assert.equal(afterFirstExpires.allowed, true);
  assert.equal(afterFirstExpires.remaining, 0);

  // Full window reset after all prior requests expire
  const afterFullWindow = limiter.check("10.0.0.1", t0 + 121_000);
  assert.equal(afterFullWindow.allowed, true);
  assert.equal(afterFullWindow.remaining, 1);
});

test("createRateLimiter bounds memory via maxKeys eviction", () => {
  const limiter = createRateLimiter({
    windowMs: 60_000,
    maxRequests: 1,
    maxKeys: 2,
  });

  const t0 = 1_700_000_000_000;

  assert.equal(limiter.check("192.168.1.1", t0).allowed, true);
  assert.equal(limiter.check("192.168.1.1", t0 + 100).allowed, false);

  assert.equal(limiter.check("192.168.1.2", t0 + 200).allowed, true);
  assert.equal(limiter.check("192.168.1.3", t0 + 300).allowed, true);

  // Oldest key ("192.168.1.1") was evicted when maxKeys=2 was exceeded
  const rechecked = limiter.check("192.168.1.1", t0 + 400);
  assert.equal(rechecked.allowed, true);
});

test("getClientIp prefers x-real-ip over x-forwarded-for", () => {
  const bothHeaders = new Headers({
    "x-real-ip": "203.0.113.10",
    "x-forwarded-for": "198.51.100.1, 10.0.0.1",
  });
  assert.equal(getClientIp(bothHeaders), "203.0.113.10");

  const forwardedOnly = new Headers({
    "x-forwarded-for": "198.51.100.1, 10.0.0.1",
  });
  assert.equal(getClientIp(forwardedOnly), "198.51.100.1");

  assert.equal(getClientIp(new Headers()), "127.0.0.1");
});

test("isSmtpConfigured validates required env vars and port bounds", () => {
  assert.equal(isSmtpConfigured({}), false);

  const validEnv = {
    LEAD_TO_EMAIL: "leads@example.com",
    SMTP_HOST: "smtp.example.org",
    SMTP_PORT: "465",
    SMTP_USER: "bot@example.com",
    SMTP_PASS: "app-secret",
  };
  assert.equal(isSmtpConfigured(validEnv), true);

  assert.equal(isSmtpConfigured({ ...validEnv, SMTP_PORT: "abc" }), false);
  assert.equal(isSmtpConfigured({ ...validEnv, SMTP_PORT: "0" }), false);
  assert.equal(isSmtpConfigured({ ...validEnv, SMTP_PORT: "65536" }), false);
  assert.equal(isSmtpConfigured({ ...validEnv, SMTP_PORT: "" }), false);
});

test("sendLeadEmail throws SMTP_NOT_CONFIGURED without config or transportFactory", async () => {
  await assert.rejects(
    () =>
      sendLeadEmail(
        {
          name: "Ольга",
          contact: "olga@example.com",
          direction: "complex",
          message: "Запрос",
          website: "",
        },
        { env: {} },
      ),
    (error) => error instanceof Error && error.message === "SMTP_NOT_CONFIGURED",
  );
});

test("buildLeadEmail and sendLeadEmail send sanitized plain-text email via mock transportFactory", async () => {
  const payload = {
    name: "Дмитрий\r\nBcc: evil@attacker.org",
    contact: "+7 900 123-45-67\nSubject: Hijack",
    direction: "tenders",
    message: "Нужен скоринг 44-ФЗ\x00 и настройка CRM.",
    website: "",
  };

  const built = buildLeadEmail(payload);
  assert.equal(/[\r\n\0]/.test(built.subject), false);
  assert.equal(built.text.includes("44-ФЗ"), true);
  assert.equal("html" in built, false);

  const sentMessages = [];
  await sendLeadEmail(payload, {
    env: {},
    transportFactory: () => ({
      async sendMail(message) {
        sentMessages.push(message);
        return { accepted: [message.to] };
      },
    }),
  });

  assert.equal(sentMessages.length, 1);
  const sent = sentMessages[0];
  assert.equal(typeof sent.text, "string");
  assert.equal("html" in sent, false);
  assert.equal(/[\r\n\0]/.test(sent.subject), false);
  assert.equal(/[\r\n\0]/.test(sent.from), false);
  assert.equal(/[\r\n\0]/.test(sent.to), false);
  assert.equal(sent.text.includes("Дмитрий Bcc: evil@attacker.org"), true);
  assert.equal(sent.text.includes("\x00"), false);
});
