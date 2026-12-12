import { NextResponse } from 'next/server';
import { z } from 'zod';
import { authCookieOptions, authCookies, checkAdminCredentials, signAdminToken } from '@/lib/auth';
import { consumeLoginRateLimit, normalizeAdminLogin } from '@/lib/auth-helpers';
import {
  NO_STORE,
  clientIp,
  crossOriginRejected,
  isSameOrigin,
  jsonError,
  logSecurityEvent,
  newRequestId,
  rateLimitUnavailable,
  rateLimited,
  serverError,
} from '@/lib/http';
import {
  RATE_LIMITS,
  RateLimitUnavailableError,
  rateLimitKey,
  registerRateLimitAttempt,
  resetRateLimit,
} from '@/lib/rate-limit';

const schema = z.object({
  login: z.string().trim().min(1).max(150),
  password: z.string().min(8).max(72).refine((value) => new TextEncoder().encode(value).byteLength <= 72),
});

export async function POST(req: Request) {
  const requestId = newRequestId();
  if (!isSameOrigin(req)) return crossOriginRejected(requestId);

  let input: unknown;
  try {
    input = await req.json();
  } catch {
    return jsonError('Dados inválidos.', 400);
  }
  const parsed = schema.safeParse(input);
  if (!parsed.success) return jsonError('Dados inválidos.', 400);

  const ipKey = rateLimitKey('admin-login:ip', clientIp(req));
  const accountKey = rateLimitKey('admin-login:account', normalizeAdminLogin(parsed.data.login));
  const rule = RATE_LIMITS.adminLogin;

  try {
    const gate = await consumeLoginRateLimit(ipKey, accountKey, rule, registerRateLimitAttempt);
    if (!gate.allowed) {
      logSecurityEvent('admin_login_blocked', { requestId, scope: gate.scope });
      return rateLimited(gate.retryAfterSeconds, requestId);
    }
  } catch (error) {
    if (error instanceof RateLimitUnavailableError) return rateLimitUnavailable(requestId);
    return serverError(requestId, 'admin_login_rate_limit', error);
  }

  let user: Awaited<ReturnType<typeof checkAdminCredentials>> = null;
  try {
    user = await checkAdminCredentials(parsed.data.login, parsed.data.password);
  } catch (error) {
    return serverError(requestId, 'admin_login_credentials', error);
  }

  if (!user) {
    logSecurityEvent('admin_login_failed', { requestId });
    return jsonError('Credenciais inválidas.', 401);
  }

  await Promise.all([resetRateLimit(accountKey), resetRateLimit(ipKey)]);

  const token = await signAdminToken(user.id, user.sessionVersion);
  const response = NextResponse.json(
    { ok: true, mustChangePassword: user.mustChangePassword },
    { headers: NO_STORE },
  );
  response.cookies.set(authCookies.admin, token, authCookieOptions());
  logSecurityEvent('admin_login_success', { requestId });
  return response;
}
