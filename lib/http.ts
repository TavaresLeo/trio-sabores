import { NextResponse } from 'next/server';

export const NO_STORE = { 'Cache-Control': 'no-store, max-age=0' } as const;

export function newRequestId() {
  return globalThis.crypto.randomUUID();
}

/**
 * Número de proxies de confiança à frente da aplicação.
 *
 * `X-Forwarded-For`/`X-Real-IP` são forjáveis pelo cliente: confiar neles sem
 * proxy gerenciador permite trocar de "IP" a cada request e escapar do rate
 * limit. Fora de um proxy conhecido os headers são ignorados.
 *
 * - `TRUSTED_PROXY_HOPS=N` define explicitamente (0 = ignorar headers);
 * - na Vercel o edge gerencia o encaminhamento, então o default é 1;
 * - fora da Vercel o default é 0 (nenhum header é confiado).
 */
function trustedProxyHops(): number {
  const explicit = process.env.TRUSTED_PROXY_HOPS;
  if (explicit !== undefined && explicit !== '') {
    const hops = Number(explicit);
    return Number.isInteger(hops) && hops >= 0 && hops <= 5 ? hops : 0;
  }
  return process.env.VERCEL ? 1 : 0;
}

/**
 * IP do cliente para rate limiting. Com proxies configurados, usa o
 * `x-forwarded-for` andando `hops` posições a partir da direita (os últimos
 * `hops` elementos são os proxies que conhecemos). Sem proxy confiável,
 * devolve `unknown` — todos os requests sem proxy confiável compartilham a
 * mesma janela, o que é conservador (nunca permite burlar o limite).
 */
export function clientIp(req: Request): string {
  const hops = trustedProxyHops();
  if (hops > 0) {
    const forwarded = req.headers.get('x-forwarded-for');
    if (forwarded) {
      const parts = forwarded.split(',').map((part) => part.trim()).filter(Boolean);
      if (parts.length > 0) {
        const index = Math.max(0, parts.length - hops);
        const candidate = parts[index] ?? parts[parts.length - 1];
        if (candidate) return candidate;
      }
    }
    const realIp = req.headers.get('x-real-ip')?.trim();
    if (realIp) return realIp;
  }
  return 'unknown';
}

/**
 * Aceita apenas requisições same-origin para operações que alteram estado.
 * Requisições sem `Origin` (clientes não-navegador, curl, webhooks internos)
 * são permitidas; se houver `Origin`, ele precisa bater com o host da aplicação.
 */
export function isSameOrigin(req: Request): boolean {
  const fetchSite = req.headers.get('sec-fetch-site')?.trim().toLowerCase();
  if (fetchSite === 'cross-site') return false;

  const candidate = req.headers.get('origin') || req.headers.get('referer');
  if (!candidate) return true;

  const host = req.headers.get('host');
  if (!host) return false;

  const forwardedProto = req.headers.get('x-forwarded-proto')?.split(',')[0]?.trim().toLowerCase();
  try {
    const parsed = new URL(candidate);
    if (parsed.host !== host) return false;
    if (forwardedProto && parsed.protocol !== `${forwardedProto}:`) return false;
    return true;
  } catch {
    return false;
  }
}

export function jsonError(message: string, status: number, extraHeaders: Record<string, string> = {}) {
  return NextResponse.json({ error: message }, { status, headers: { ...NO_STORE, ...extraHeaders } });
}

export function crossOriginRejected(requestId: string) {
  logSecurityEvent('cross_origin_rejected', { requestId });
  return jsonError('Requisição não permitida.', 403, { 'x-request-id': requestId });
}

export function rateLimited(retryAfterSeconds: number, requestId: string) {
  const retryAfter = Math.max(1, Math.ceil(retryAfterSeconds));
  logSecurityEvent('rate_limited', { requestId, retryAfter });
  return jsonError('Muitas tentativas. Aguarde alguns minutos e tente novamente.', 429, {
    'Retry-After': String(retryAfter),
    'x-request-id': requestId,
  });
}

export function rateLimitUnavailable(requestId: string) {
  logServerError('rate_limit_store_unavailable', new Error('rate limit store unavailable'), requestId);
  return jsonError('Serviço temporariamente indisponível. Tente novamente em instantes.', 503, {
    'x-request-id': requestId,
  });
}

/** Registro técnico interno. Nunca inclui senhas, tokens, e-mails ou corpos de requisição. */
export function logServerError(context: string, error: unknown, requestId?: string) {
  console.error(
    JSON.stringify({
      level: 'error',
      context,
      requestId,
      message: error instanceof Error ? error.message : String(error),
      stack: process.env.NODE_ENV === 'production' ? undefined : error instanceof Error ? error.stack : undefined,
    }),
  );
}

/** Evento de segurança estruturado, sem dados pessoais. */
export function logSecurityEvent(event: string, details: Record<string, string | number | boolean> = {}) {
  console.warn(JSON.stringify({ level: 'warn', event, ...details }));
}

export function serverError(requestId: string, context: string, error: unknown) {
  logServerError(context, error, requestId);
  return jsonError('Não foi possível concluir a operação. Tente novamente.', 500, {
    'x-request-id': requestId,
  });
}
