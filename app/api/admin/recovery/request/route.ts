import { NextResponse } from 'next/server';
import { z } from 'zod';
import {
  createAdminResetToken,
  getAdminRecoveryEmails,
  isSmtpConfigured,
  sendAdminRecoveryEmail,
} from '@/lib/admin-recovery';
import { isAuthorizedRecoveryEmail } from '@/lib/admin-recovery-core';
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

export const runtime = 'nodejs';

const schema = z.object({
  email: z.string().trim().toLowerCase().email().max(150),
});

export async function POST(req: Request) {
  const requestId = newRequestId();
  if (!isSameOrigin(req)) return crossOriginRejected(requestId);

  try {
    const limit = await registerRateLimitAttempt(
      rateLimitKey('admin-recovery:ip', clientIp(req)),
      RATE_LIMITS.adminRecovery,
    );
    if (!limit.allowed) return rateLimited(limit.retryAfterSeconds, requestId);
  } catch (error) {
    if (error instanceof RateLimitUnavailableError) return rateLimitUnavailable(requestId);
    return serverError(requestId, 'admin_recovery_rate_limit', error);
  }

  let input: unknown;
  try {
    input = await req.json();
  } catch {
    return jsonError('Dados inválidos.', 400);
  }
  const parsed = schema.safeParse(input);
  if (!parsed.success) return jsonError('Informe um e-mail válido.', 400);

  if (!isSmtpConfigured()) {
    return jsonError(
      'O envio de e-mail ainda não está configurado no servidor (defina SMTP_USER e SMTP_PASS na Vercel).',
      503,
    );
  }

  try {
    const allowedEmails = await getAdminRecoveryEmails();
    if (isAuthorizedRecoveryEmail(parsed.data.email, allowedEmails)) {
      const token = await createAdminResetToken(parsed.data.email);
      const baseUrl = (process.env.NEXT_PUBLIC_APP_URL || new URL(req.url).origin).replace(/\/$/, '');
      const resetUrl = `${baseUrl}/admin/recuperar-senha?token=${encodeURIComponent(token)}`;
      await sendAdminRecoveryEmail({ to: parsed.data.email, resetUrl });
      logSecurityEvent('admin_recovery_email_sent', { requestId });
    } else {
      logSecurityEvent('admin_recovery_email_not_authorized', { requestId });
    }

    return NextResponse.json(
      {
        ok: true,
        message: 'Se o e-mail estiver cadastrado como recuperação do admin, enviamos o link de redefinição.',
      },
      { headers: NO_STORE },
    );
  } catch (error) {
    return serverError(requestId, 'admin_recovery_request', error);
  }
}
