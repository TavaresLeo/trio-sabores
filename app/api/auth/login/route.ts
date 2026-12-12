import { NextResponse } from 'next/server';
import { z } from 'zod';
import { authCookieOptions, authCookies, checkUserCredentials, signUserToken } from '@/lib/auth';
import { consumeLoginRateLimit } from '@/lib/auth-helpers';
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
  email: z.string().trim().email().max(150),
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
  if (!parsed.success) return jsonError('Informe um e-mail e senha válidos.', 400);

  const ipKey = rateLimitKey('user-login:ip', clientIp(req));
  const accountKey = rateLimitKey('user-login:account', parsed.data.email.trim().toLowerCase());
  const rule = RATE_LIMITS.userLogin;

  try {
    const gate = await consumeLoginRateLimit(ipKey, accountKey, rule, registerRateLimitAttempt);
    if (!gate.allowed) return rateLimited(gate.retryAfterSeconds, requestId);
  } catch (error) {
    if (error instanceof RateLimitUnavailableError) return rateLimitUnavailable(requestId);
    return serverError(requestId, 'user_login_rate_limit', error);
  }

  let user: Awaited<ReturnType<typeof checkUserCredentials>> = null;
  try {
    user = await checkUserCredentials(parsed.data.email, parsed.data.password);
  } catch (error) {
    return serverError(requestId, 'user_login_credentials', error);
  }

  if (!user) {
    logSecurityEvent('user_login_failed', { requestId });
    return jsonError('E-mail ou senha incorretos.', 401);
  }

  await Promise.all([resetRateLimit(accountKey), resetRateLimit(ipKey)]);

  const token = await signUserToken(user.id, user.sessionVersion);
  const response = NextResponse.json(
    { user: { id: user.id, name: user.name, email: user.email, phone: user.phone } },
    { headers: NO_STORE },
  );
  response.cookies.set(authCookies.user, token, authCookieOptions());
  return response;
}
