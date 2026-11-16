import { NextResponse } from 'next/server';
import { authCookieOptions, authCookies, verifyAdmin } from '@/lib/auth';
import { db } from '@/lib/db';
import { crossOriginRejected, isSameOrigin, logServerError, newRequestId } from '@/lib/http';

export async function POST(req: Request) {
  const requestId = newRequestId();
  if (!isSameOrigin(req)) return crossOriginRejected(requestId);

  // B1: revoga a sessão no servidor (sessionVersion++), não só o cookie.
  try {
    const admin = await verifyAdmin(true);
    if (admin) {
      await db.user.update({
        where: { id: admin.id },
        data: { sessionVersion: { increment: 1 } },
      });
    }
  } catch (error) {
    logServerError('admin_logout_revoke', error, requestId);
  }

  const response = NextResponse.json({ ok: true });
  response.cookies.set(authCookies.admin, '', authCookieOptions(0));
  return response;
}
