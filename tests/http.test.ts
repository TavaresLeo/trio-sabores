import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clientIp,
  crossOriginRejected,
  isSameOrigin,
  rateLimitUnavailable,
  rateLimited,
  serverError,
} from '../lib/http';

test('isSameOrigin rejeita Sec-Fetch-Site cross-site mesmo sem Origin', () => {
  const req = new Request('https://triosabores.com/api/orders', {
    method: 'POST',
    headers: {
      host: 'triosabores.com',
      'sec-fetch-site': 'cross-site',
    },
  });
  assert.equal(isSameOrigin(req), false);
});

test('isSameOrigin valida Referer quando Origin está ausente', () => {
  const cross = new Request('https://triosabores.com/api/orders', {
    method: 'POST',
    headers: {
      host: 'triosabores.com',
      referer: 'https://atacante.com/form',
    },
  });
  assert.equal(isSameOrigin(cross), false);

  const same = new Request('https://triosabores.com/api/orders', {
    method: 'POST',
    headers: {
      host: 'triosabores.com',
      referer: 'https://triosabores.com/checkout',
    },
  });
  assert.equal(isSameOrigin(same), true);
});

test('isSameOrigin valida esquema contra x-forwarded-proto quando presente', () => {
  const downgrade = new Request('https://triosabores.com/api/orders', {
    method: 'POST',
    headers: {
      host: 'triosabores.com',
      origin: 'http://triosabores.com',
      'x-forwarded-proto': 'https',
    },
  });
  assert.equal(isSameOrigin(downgrade), false);

  const ok = new Request('https://triosabores.com/api/orders', {
    method: 'POST',
    headers: {
      host: 'triosabores.com',
      origin: 'https://triosabores.com',
      'x-forwarded-proto': 'https',
    },
  });
  assert.equal(isSameOrigin(ok), true);
});

test('clientIp respeita TRUSTED_PROXY_HOPS e ignora x-forwarded-for quando hops=0', () => {
  const prevHops = process.env.TRUSTED_PROXY_HOPS;
  const prevVercel = process.env.VERCEL;
  try {
    delete process.env.VERCEL;
    process.env.TRUSTED_PROXY_HOPS = '0';
    const untrusted = new Request('https://triosabores.com/api/orders', {
      headers: { 'x-forwarded-for': '1.2.3.4' },
    });
    assert.equal(clientIp(untrusted), 'unknown');

    process.env.TRUSTED_PROXY_HOPS = '1';
    const oneHop = new Request('https://triosabores.com/api/orders', {
      headers: { 'x-forwarded-for': '9.9.9.9, 203.0.113.5' },
    });
    assert.equal(clientIp(oneHop), '203.0.113.5');

    process.env.TRUSTED_PROXY_HOPS = '2';
    const twoHops = new Request('https://triosabores.com/api/orders', {
      headers: { 'x-forwarded-for': '9.9.9.9, 203.0.113.5, 10.0.0.1' },
    });
    assert.equal(clientIp(twoHops), '203.0.113.5');
  } finally {
    if (prevHops === undefined) delete process.env.TRUSTED_PROXY_HOPS;
    else process.env.TRUSTED_PROXY_HOPS = prevHops;
    if (prevVercel === undefined) delete process.env.VERCEL;
    else process.env.VERCEL = prevVercel;
  }
});

test('respostas de erro incluem o header x-request-id para correlação', () => {
  const reqId = 'req-test-123';
  assert.equal(crossOriginRejected(reqId).headers.get('x-request-id'), reqId);
  assert.equal(rateLimited(30, reqId).headers.get('x-request-id'), reqId);
  assert.equal(rateLimitUnavailable(reqId).headers.get('x-request-id'), reqId);
  assert.equal(serverError(reqId, 'test_ctx', new Error('boom')).headers.get('x-request-id'), reqId);
});
