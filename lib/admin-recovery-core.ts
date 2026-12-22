import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { z } from 'zod';

export const MAX_ADMIN_RECOVERY_EMAILS = 2;
export const RESET_TOKEN_TTL_MS = 30 * 60 * 1000; // 30 minutos

const emailSchema = z.string().trim().toLowerCase().email().max(150);

export type StoredResetToken = {
  tokenHash: string;
  expiresAt: string;
  requestedBy: string;
};

export function normalizeRecoveryEmails(input: string[]): { ok: true; emails: string[] } | { ok: false; error: string } {
  const cleaned = input
    .map((value) => (typeof value === 'string' ? value.trim().toLowerCase() : ''))
    .filter(Boolean);

  const unique = Array.from(new Set(cleaned));
  if (unique.length > MAX_ADMIN_RECOVERY_EMAILS) {
    return { ok: false, error: `É permitido cadastrar no máximo ${MAX_ADMIN_RECOVERY_EMAILS} e-mails de recuperação.` };
  }

  for (const email of unique) {
    const parsed = emailSchema.safeParse(email);
    if (!parsed.success) {
      return { ok: false, error: `E-mail inválido: ${email}` };
    }
  }

  return { ok: true, emails: unique };
}

export function isAuthorizedRecoveryEmail(email: string, allowedEmails: string[]): boolean {
  const normalized = email.trim().toLowerCase();
  if (!normalized) return false;
  return allowedEmails.some((allowed) => allowed.trim().toLowerCase() === normalized);
}

export function generateResetToken(): string {
  return randomBytes(32).toString('hex');
}

export function hashResetToken(token: string): string {
  return createHash('sha256').update(token.trim()).digest('hex');
}

export function verifyResetToken(token: string, stored: StoredResetToken | null, now: Date = new Date()): boolean {
  if (!stored || !token || typeof token !== 'string') return false;
  const trimmed = token.trim();
  if (trimmed.length < 32) return false;

  const expiresMs = Date.parse(stored.expiresAt);
  if (!Number.isFinite(expiresMs) || expiresMs <= now.getTime()) return false;

  const candidate = Buffer.from(hashResetToken(trimmed), 'hex');
  const expected = Buffer.from(stored.tokenHash, 'hex');
  if (candidate.length !== expected.length) return false;

  return timingSafeEqual(candidate, expected);
}
