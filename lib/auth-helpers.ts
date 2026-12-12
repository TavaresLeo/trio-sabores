import type { RateLimitRule } from './rate-limit-core';

export function normalizeAdminLogin(login: string): string {
  const normalized = login.trim().toLowerCase();
  return normalized === 'admin' ? 'admin@triosabores.local' : normalized;
}

export async function consumeLoginRateLimit(
  ipKey: string,
  accountKey: string,
  rule: RateLimitRule,
  registerAttempt: (key: string, rule: RateLimitRule) => Promise<{ allowed: boolean; retryAfterSeconds: number }>,
): Promise<
  | { allowed: true }
  | { allowed: false; scope: 'ip' | 'account'; retryAfterSeconds: number }
> {
  const ipResult = await registerAttempt(ipKey, rule);
  if (!ipResult.allowed) {
    return { allowed: false, scope: 'ip', retryAfterSeconds: ipResult.retryAfterSeconds };
  }
  const accountResult = await registerAttempt(accountKey, rule);
  if (!accountResult.allowed) {
    return { allowed: false, scope: 'account', retryAfterSeconds: accountResult.retryAfterSeconds };
  }
  return { allowed: true };
}
