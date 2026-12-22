import { NextResponse } from 'next/server';
import { z } from 'zod';
import { verifyAdmin } from '@/lib/auth';
import { getAdminRecoveryEmails, saveAdminRecoveryEmails } from '@/lib/admin-recovery';
import { NO_STORE, crossOriginRejected, isSameOrigin, jsonError, newRequestId, serverError } from '@/lib/http';

const schema = z.object({
  emails: z.array(z.string().max(150)).max(2),
});

export async function GET() {
  const admin = await verifyAdmin(true);
  if (!admin) return jsonError('Sessão administrativa inválida.', 401);

  const emails = await getAdminRecoveryEmails();
  return NextResponse.json({ emails }, { headers: NO_STORE });
}

export async function PUT(req: Request) {
  const requestId = newRequestId();
  if (!isSameOrigin(req)) return crossOriginRejected(requestId);
  const admin = await verifyAdmin(true);
  if (!admin) return jsonError('Sessão administrativa inválida.', 401);

  let input: unknown;
  try {
    input = await req.json();
  } catch {
    return jsonError('Dados inválidos.', 400);
  }

  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return jsonError('Informe no máximo 2 e-mails válidos.', 400);
  }

  try {
    const saved = await saveAdminRecoveryEmails(parsed.data.emails);
    if (!saved.ok) return jsonError(saved.error, 400);
    return NextResponse.json({ ok: true, emails: saved.emails }, { headers: NO_STORE });
  } catch (error) {
    return serverError(requestId, 'admin_recovery_emails_save', error);
  }
}
