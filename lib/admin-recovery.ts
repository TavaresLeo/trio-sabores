import nodemailer from 'nodemailer';
import { db } from './db';
import {
  MAX_ADMIN_RECOVERY_EMAILS,
  RESET_TOKEN_TTL_MS,
  generateResetToken,
  hashResetToken,
  normalizeRecoveryEmails,
  verifyResetToken,
  type StoredResetToken,
} from './admin-recovery-core';

const RECOVERY_EMAILS_KEY = 'admin_recovery_emails';
const RESET_TOKEN_KEY = 'admin_password_reset';

export async function getAdminRecoveryEmails(): Promise<string[]> {
  const setting = await db.siteSetting.findUnique({ where: { key: RECOVERY_EMAILS_KEY } });
  if (!setting?.value) return [];
  try {
    const parsed = JSON.parse(setting.value);
    if (!Array.isArray(parsed)) return [];
    const normalized = normalizeRecoveryEmails(parsed.filter((v): v is string => typeof v === 'string'));
    return normalized.ok ? normalized.emails : [];
  } catch {
    return [];
  }
}

export async function saveAdminRecoveryEmails(emails: string[]): Promise<{ ok: true; emails: string[] } | { ok: false; error: string }> {
  const normalized = normalizeRecoveryEmails(emails);
  if (!normalized.ok) return normalized;

  await db.siteSetting.upsert({
    where: { key: RECOVERY_EMAILS_KEY },
    create: { key: RECOVERY_EMAILS_KEY, value: JSON.stringify(normalized.emails) },
    update: { value: JSON.stringify(normalized.emails) },
  });

  return normalized;
}

export async function createAdminResetToken(requestedBy: string): Promise<string> {
  const token = generateResetToken();
  const payload: StoredResetToken = {
    tokenHash: hashResetToken(token),
    expiresAt: new Date(Date.now() + RESET_TOKEN_TTL_MS).toISOString(),
    requestedBy: requestedBy.trim().toLowerCase(),
  };

  await db.siteSetting.upsert({
    where: { key: RESET_TOKEN_KEY },
    create: { key: RESET_TOKEN_KEY, value: JSON.stringify(payload) },
    update: { value: JSON.stringify(payload) },
  });

  return token;
}

export async function readAndVerifyAdminResetToken(token: string): Promise<boolean> {
  const setting = await db.siteSetting.findUnique({ where: { key: RESET_TOKEN_KEY } });
  if (!setting?.value) return false;
  try {
    const stored = JSON.parse(setting.value) as StoredResetToken;
    return verifyResetToken(token, stored);
  } catch {
    return false;
  }
}

export async function clearAdminResetToken(): Promise<void> {
  await db.siteSetting.deleteMany({ where: { key: RESET_TOKEN_KEY } });
}

export function isSmtpConfigured(): boolean {
  return Boolean(process.env.SMTP_USER?.trim() && process.env.SMTP_PASS?.trim());
}

export async function sendAdminRecoveryEmail({ to, resetUrl }: { to: string; resetUrl: string }): Promise<void> {
  const user = process.env.SMTP_USER?.trim();
  const pass = process.env.SMTP_PASS?.trim();
  if (!user || !pass) {
    throw new Error('SMTP não configurado (SMTP_USER / SMTP_PASS ausentes).');
  }

  const from = process.env.SMTP_FROM?.trim() || `Trio Sabores <${user}>`;
  const transporter = nodemailer.createTransport({
    host: 'smtp.gmail.com',
    port: 465,
    secure: true,
    auth: { user, pass },
  });

  await transporter.sendMail({
    from,
    to,
    subject: 'Recuperação de senha do painel — Trio Sabores',
    text: [
      'Olá!',
      '',
      'Recebemos uma solicitação para redefinir a senha administrativa da Trio Sabores.',
      `Acesse o link abaixo para criar uma nova senha (válido por 30 minutos):`,
      '',
      resetUrl,
      '',
      'Se você não solicitou essa alteração, ignore este e-mail.',
    ].join('\n'),
    html: `
      <div style="font-family:Arial,sans-serif;max-width:520px;margin:0 auto;padding:24px;background:#fbf8f2;border:1px solid #e6dac6;border-radius:12px;color:#3f2020;">
        <p style="margin:0 0 8px;font-size:12px;letter-spacing:2px;color:#8c1930;font-weight:700;">TRIO SABORES</p>
        <h1 style="margin:0 0 14px;font-size:22px;color:#500012;">Recuperação de senha administrativa</h1>
        <p style="margin:0 0 18px;font-size:14px;line-height:1.6;">
          Recebemos uma solicitação para redefinir a senha de acesso ao painel da <strong>Trio Sabores</strong>.
          Clique no botão abaixo para cadastrar uma nova senha (o link expira em <strong>30 minutos</strong>):
        </p>
        <p style="margin:0 0 22px;">
          <a href="${resetUrl}" style="display:inline-block;padding:12px 22px;background:#500012;color:#ffffff;text-decoration:none;border-radius:8px;font-weight:700;font-size:14px;">
            Redefinir senha do admin
          </a>
        </p>
        <p style="margin:0;font-size:12px;color:#6e5a53;line-height:1.5;">
          Se você não solicitou esta recuperação, basta ignorar este e-mail. Sua senha atual continuará válida.
        </p>
      </div>
    `,
  });
}

export { MAX_ADMIN_RECOVERY_EMAILS };
