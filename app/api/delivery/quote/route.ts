import { NextResponse } from 'next/server';
import { quoteDelivery } from '@/lib/delivery';
import {
  clientIp,
  crossOriginRejected,
  isSameOrigin,
  jsonError,
  newRequestId,
  rateLimitUnavailable,
  rateLimited,
  serverError,
} from '@/lib/http';
import { RATE_LIMITS, RateLimitUnavailableError, rateLimitKey, registerRateLimitAttempt } from '@/lib/rate-limit';

export async function POST(req: Request) {
  const requestId = newRequestId();
  if (!isSameOrigin(req)) return crossOriginRejected(requestId);

  // B5: limita consultas de frete por IP para não virar oráculo gratuito.
  try {
    const limit = await registerRateLimitAttempt(
      rateLimitKey('delivery-quote:ip', clientIp(req)),
      RATE_LIMITS.deliveryQuote,
    );
    if (!limit.allowed) return rateLimited(limit.retryAfterSeconds, requestId);
  } catch (error) {
    if (error instanceof RateLimitUnavailableError) return rateLimitUnavailable(requestId);
    return serverError(requestId, 'delivery_quote_rate_limit', error);
  }

  let input: unknown;
  try {
    input = await req.json();
  } catch {
    return jsonError('Dados inválidos.', 400);
  }

  const distanceKm = Number((input as { distanceKm?: unknown } | null)?.distanceKm);
  if (!Number.isFinite(distanceKm) || distanceKm < 0 || distanceKm > 100) {
    return jsonError('Informe uma distância válida.', 400);
  }

  try {
    const result = await quoteDelivery(distanceKm);
    return NextResponse.json(result, { status: result.available ? 200 : 422 });
  } catch (error) {
    return serverError(requestId, 'delivery_quote', error);
  }
}
