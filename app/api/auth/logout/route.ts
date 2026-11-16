import { NextResponse } from 'next/server';
import { authCookieOptions, authCookies, verifyUser } from '@/lib/auth';
import { db } from '@/lib/db';
import { crossOriginRejected, isSameOrigin, logServerError, newRequestId } from '@/lib/http';

export async function POST(req: Request) {
  const requestId = newRequestId();
  if (!isSameOrigin(req)) return crossOriginRejected(requestId);

  // B1: o logout revoga a sessão no servidor (sessionVersion++), e não apenas
  // apaga o cookie — um token roubado deixa de valer na hora.
  try {
    const user = await verifyUser();
    if (user) {
      await db.user.update({
        where: { id: user.id },
        data: { sessionVersion: { increment: 1 } },
      });
    }
  } catch (error) {
    // Melhor esforço: o cookie é apagado de qualquer forma.
    logServerError('auth_logout_revoke', error, requestId);
  }

  const response = NextResponse.json({ ok: true });
  response.cookies.set(authCookies.user, '', authCookieOptions(0));
  return response;
}
