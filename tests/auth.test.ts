import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeAdminLogin, consumeLoginRateLimit } from '../lib/auth-helpers';

test('normalizeAdminLogin canonicaliza alias admin e e-mail com espaços/maiúsculas', () => {
  assert.equal(normalizeAdminLogin('admin'), 'admin@triosabores.local');
  assert.equal(normalizeAdminLogin('  ADMIN '), 'admin@triosabores.local');
  assert.equal(normalizeAdminLogin('  Admin@TrioSabores.Local '), 'admin@triosabores.local');
});

test('consumeLoginRateLimit consome IP e conta atomicamente antes da verificação de senha', async () => {
  const calls: string[] = [];
  const rule = { windowSeconds: 60, maxAttempts: 5, blockSeconds: 60 };

  const ok = await consumeLoginRateLimit('ip:1', 'acc:1', rule, async (key) => {
    calls.push(key);
    return { allowed: true, retryAfterSeconds: 0 };
  });
  assert.equal(ok.allowed, true);
  assert.deepEqual(calls, ['ip:1', 'acc:1']);

  const blocked = await consumeLoginRateLimit('ip:2', 'acc:2', rule, async (key) => ({
    allowed: key !== 'acc:2',
    retryAfterSeconds: key === 'acc:2' ? 42 : 0,
  }));
  assert.equal(blocked.allowed, false);
  assert.equal(blocked.scope, 'account');
  assert.equal(blocked.retryAfterSeconds, 42);
});
