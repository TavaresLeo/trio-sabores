import { createHmac, timingSafeEqual } from 'node:crypto';

/**
 * Token de acesso ao acompanhamento de um pedido.
 *
 * O `publicNumber` (#TS-ANO-NNNN) é curto e enumerável, então ele nunca deve
 * ser suficiente para ler um pedido: serve apenas de identificador legível.
 * O acesso é concedido ao dono autenticado ou a quem apresenta este token,
 * derivado do id do pedido por HMAC-SHA256 com o JWT_SECRET (segredo do
 * servidor). Não exige coluna nova no banco nem migration.
 */
const TOKEN_BYTES = 16; // 128 bits -> 22 caracteres em base64url

function orderAccessSecret() {
  const value = process.env.JWT_SECRET;
  if (!value || new TextEncoder().encode(value).byteLength < 32) {
    throw new Error('JWT_SECRET must contain at least 32 UTF-8 bytes.');
  }
  return value;
}

function computeToken(orderId: string) {
  return createHmac('sha256', orderAccessSecret())
    .update(`order-access:${orderId}`)
    .digest('base64url')
    .slice(0, Math.ceil((TOKEN_BYTES * 4) / 3));
}

export function orderAccessToken(orderId: string) {
  return computeToken(orderId);
}

export function isValidOrderAccessToken(orderId: string, token: string | undefined | null) {
  if (!token) return false;
  const expected = computeToken(orderId);
  const provided = token.trim();
  if (provided.length !== expected.length) return false;
  return timingSafeEqual(Buffer.from(provided), Buffer.from(expected));
}

export function resolveOrderPixCode(
  order: { id: string; totalCents: number; paymentMethod: string; status?: string } | null | undefined,
): string | null {
  if (!order || order.paymentMethod !== 'PIX' || order.status === 'PENDING') return null;
  return `00020126580014BR.GOV.BCB.PIX0136trio-sabores-demo-${order.id}520400005303986540${(order.totalCents / 100).toFixed(2)}`;
}
