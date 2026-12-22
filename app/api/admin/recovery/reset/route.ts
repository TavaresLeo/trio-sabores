import { NextResponse } from 'next/server';
import { z } from 'zod';
import { authCookieOptions, authCookies, hashPassword } from '@/lib/auth';
import { clearAdminResetToken, readAndVerifyAdminResetToken } from '@/lib/admin-recovery';
import { db } from '@/lib/db';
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
import { RATE_LIMITS, RateLimitUnavailableError, rateLimitKey, registerRateLimitAttempt } from '@/lib/rate-limit';

const passwordSchema = z.string().min(8).max(72).refine((value) => new TextEncoder().encode(value).byteLength <= 72);
const schema = z.object({
  token: z.string().trim().min(32).max(200),
  newPassword: passwordSchema,
});

export async function POST(req: Request) {
  const requestId = newRequestId();
  if (!isSameOrigin(req)) return crossOriginRejected(requestId);

  try {
    const limit = await registerRateLimitAttempt(
      rateLimitKey('admin-recovery-reset:ip', clientIp(req)),
      RATE_LIMITS.adminRecovery,
    );
    if (!limit.allowed) return rateLimited(limit.retryAfterSeconds, requestId);
  } catch (error) {
    if (error instanceof RateLimitUnavailableError) return rateLimitUnavailable(requestId);
    return serverError(requestId, 'admin_recovery_reset_rate_limit', error);
  }

  let input: unknown;
  try {
    input = await req.json();
  } catch {
    return jsonError('Dados inválidos.', 400);
  }
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return jsonError('Token inválido ou senha fora do padrão (mínimo 8 caracteres, máximo 72 bytes).', 400);
  }

  try {
    const valid = await readAndVerifyAdminResetToken(parsed.data.token);
    if (!valid) {
      logSecurityEvent('admin_recovery_invalid_token', { requestId });
      return jsonError('Link de recuperação inválido ou expirado. Solicite um novo link.', 400);
    }

    const admin = await db.user.findFirst({ where: { role: 'ADMIN' }, select: { id: true } });
    if (!admin) return jsonError('Conta administrativa não encontrada.', 404);

    await db.user.update({
      where: { id: admin.id },
      data: {
        passwordHash: await hashPassword(parsed.data.newPassword),
        mustChangePassword: false,
        sessionVersion: { increment: 1 },
      },
    });
    await clearAdminResetToken();
    await db.rateLimitBucket.deleteMany({ where: { key: { startsWith: 'admin-login:' } } });

    logSecurityEvent('admin_recovery_password_updated', { requestId });
    const response = NextResponse.json({ ok: true }, { headers: NO_STORE });
    response.cookies.set(authCookies.admin, '', authCookieOptions(0));
    return response;
  } catch (error) {
    return serverError(requestId, 'admin_recovery_reset', error);
  }
}
