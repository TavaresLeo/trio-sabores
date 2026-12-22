import test from 'node:test';
import assert from 'node:assert/strict';
import {
  generateResetToken,
  hashResetToken,
  isAuthorizedRecoveryEmail,
  normalizeRecoveryEmails,
  verifyResetToken,
} from '../lib/admin-recovery-core';

test('normalizeRecoveryEmails aceita 0, 1 ou 2 e-mails e normaliza maiúsculas/espaços', () => {
  assert.deepEqual(normalizeRecoveryEmails(['', '   ']), { ok: true, emails: [] });
  assert.deepEqual(normalizeRecoveryEmails(['  Leo@Gmail.com ', '']), {
    ok: true,
    emails: ['leo@gmail.com'],
  });
  assert.deepEqual(normalizeRecoveryEmails(['Leo@Gmail.com', 'Operador@Gmail.com']), {
    ok: true,
    emails: ['leo@gmail.com', 'operador@gmail.com'],
  });
});

test('normalizeRecoveryEmails remove duplicados e rejeita mais de 2 e-mails ou formato inválido', () => {
  assert.deepEqual(normalizeRecoveryEmails(['leo@gmail.com', 'LEO@gmail.com']), {
    ok: true,
    emails: ['leo@gmail.com'],
  });
  const tooMany = normalizeRecoveryEmails(['a@a.com', 'b@b.com', 'c@c.com']);
  assert.equal(tooMany.ok, false);

  const invalid = normalizeRecoveryEmails(['nao-e-email']);
  assert.equal(invalid.ok, false);
});

test('isAuthorizedRecoveryEmail valida somente os e-mails cadastrados', () => {
  const allowed = ['leo@gmail.com', 'operador@gmail.com'];
  assert.equal(isAuthorizedRecoveryEmail('  LEO@GMAIL.COM ', allowed), true);
  assert.equal(isAuthorizedRecoveryEmail('invasor@gmail.com', allowed), false);
  assert.equal(isAuthorizedRecoveryEmail('leo@gmail.com', []), false);
});

test('verifyResetToken aceita token válido dentro do prazo e rejeita expirado ou adulterado', () => {
  const token = generateResetToken();
  const stored = {
    tokenHash: hashResetToken(token),
    expiresAt: new Date(Date.now() + 60_000).toISOString(),
    requestedBy: 'leo@gmail.com',
  };

  const tampered = `${token.slice(0, -1)}${token.endsWith('0') ? '1' : '0'}`;
  assert.equal(verifyResetToken(token, stored), true);
  assert.equal(verifyResetToken(tampered, stored), false);
  assert.equal(verifyResetToken(token, { ...stored, expiresAt: new Date(Date.now() - 1000).toISOString() }), false);
  assert.equal(verifyResetToken(token, null), false);
});
