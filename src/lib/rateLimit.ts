export interface RateLimiterOptions {
  windowMs?: number;
  maxRequests?: number;
  maxKeys?: number;
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetAt: number;
  retryAfterSeconds: number;
}

export interface RateLimiter {
  check(ip: string, now?: number): RateLimitResult;
  clear(): void;
}

export function createRateLimiter(options: RateLimiterOptions = {}): RateLimiter {
  const windowMs =
    typeof options.windowMs === "number" && options.windowMs > 0
      ? options.windowMs
      : 3_600_000;
  const maxRequests =
    typeof options.maxRequests === "number" && options.maxRequests >= 1
      ? Math.floor(options.maxRequests)
      : 10;
  const maxKeys =
    typeof options.maxKeys === "number" && options.maxKeys >= 1
      ? Math.floor(options.maxKeys)
      : 10_000;

  const store = new Map<string, number[]>();

  function pruneExpired(now: number): void {
    const cutoff = now - windowMs;
    for (const [key, timestamps] of store.entries()) {
      const active = timestamps.filter((ts) => ts > cutoff);
      if (active.length === 0) {
        store.delete(key);
      } else if (active.length !== timestamps.length) {
        store.set(key, active);
      }
    }
  }

  function ensureCapacityFor(key: string, now: number): void {
    if (store.has(key) || store.size < maxKeys) {
      return;
    }

    pruneExpired(now);

    while (store.size >= maxKeys) {
      const oldestKey = store.keys().next().value;
      if (oldestKey === undefined) {
        break;
      }
      store.delete(oldestKey);
    }
  }

  return {
    check(ip: string, now = Date.now()): RateLimitResult {
      const key = ip.trim().slice(0, 64) || "127.0.0.1";
      const cutoff = now - windowMs;
      const existing = store.get(key) ?? [];
      const active = existing.filter((ts) => ts > cutoff);

      if (active.length >= maxRequests) {
        const oldestTimestamp = active[0] ?? now;
        const resetAt = oldestTimestamp + windowMs;
        const retryAfterSeconds = Math.max(1, Math.ceil((resetAt - now) / 1000));
        store.delete(key);
        store.set(key, active);
        return {
          allowed: false,
          remaining: 0,
          resetAt,
          retryAfterSeconds,
        };
      }

      ensureCapacityFor(key, now);
      active.push(now);
      if (active.length > 1 && active[active.length - 1] < active[active.length - 2]) {
        active.sort((a, b) => a - b);
      }
      store.delete(key);
      store.set(key, active);

      const oldestTimestamp = active[0] ?? now;
      return {
        allowed: true,
        remaining: Math.max(0, maxRequests - active.length),
        resetAt: oldestTimestamp + windowMs,
        retryAfterSeconds: 0,
      };
    },

    clear(): void {
      store.clear();
    },
  };
}

export function getClientIp(headers: Headers): string {
  const realIp = headers.get("x-real-ip")?.trim();
  if (realIp) {
    return realIp.slice(0, 64);
  }

  const forwardedFor = headers.get("x-forwarded-for");
  if (forwardedFor) {
    const firstIp = forwardedFor.split(",")[0]?.trim();
    if (firstIp) {
      return firstIp.slice(0, 64);
    }
  }

  return "127.0.0.1";
}
