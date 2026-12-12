import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveOrderPixCode } from '../lib/order-access';

test('resolveOrderPixCode retorna null quando pedido é nulo ou não é PIX', () => {
  assert.equal(resolveOrderPixCode(null), null);
  assert.equal(
    resolveOrderPixCode({ id: 'ord_1', totalCents: 4590, paymentMethod: 'CARD' }),
    null,
  );
  assert.equal(
    resolveOrderPixCode({ id: 'ord_1', totalCents: 4590, paymentMethod: 'CASH' }),
    null,
  );
});

test('resolveOrderPixCode deriva o código PIX exclusivamente dos dados do pedido no servidor', () => {
  const code = resolveOrderPixCode({
    id: 'ord_abc123',
    totalCents: 12345,
    paymentMethod: 'PIX',
    status: 'CONFIRMED',
  });
  assert.equal(
    code,
    '00020126580014BR.GOV.BCB.PIX0136trio-sabores-demo-ord_abc123520400005303986540123.45',
  );
});

test('resolveOrderPixCode retorna null para pedido PENDING aguardando conferência de entrega', () => {
  assert.equal(
    resolveOrderPixCode({
      id: 'ord_pending',
      totalCents: 5000,
      paymentMethod: 'PIX',
      status: 'PENDING',
    }),
    null,
  );
});
