import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateFirstBillingMonth,
  isCalendarDate,
  isMonth,
  nextMonth,
  parseCalendarDate,
} from '../lib/faturamento';

// Regra 2 — o mês da 1ª cobrança depende do dia de fechamento do cartão:
// dia da compra >= closing_day → mês seguinte; caso contrário, mês da compra.

test('sem closing_day a 1ª cobrança cai no mês da compra', () => {
  const first = calculateFirstBillingMonth({ purchasedOn: new Date(Date.UTC(2026, 2, 15)), closingDay: null });
  assert.equal(first?.toISOString(), '2026-03-01T00:00:00.000Z');
});

test('dia da compra igual ao fechamento vira o mês seguinte (>=)', () => {
  const first = calculateFirstBillingMonth({ purchasedOn: new Date(Date.UTC(2026, 2, 20)), closingDay: 20 });
  assert.equal(first?.toISOString(), '2026-04-01T00:00:00.000Z');
});

test('dia anterior ao fechamento permanece no mês da compra', () => {
  const first = calculateFirstBillingMonth({ purchasedOn: new Date(Date.UTC(2026, 2, 19)), closingDay: 20 });
  assert.equal(first?.toISOString(), '2026-03-01T00:00:00.000Z');
});

test('virada de ano: compra em dezembro com fechamento no dia 10 cobra em janeiro', () => {
  const first = calculateFirstBillingMonth({ purchasedOn: new Date(Date.UTC(2026, 11, 25)), closingDay: 10 });
  assert.equal(first?.toISOString(), '2027-01-01T00:00:00.000Z');
});

test('override manual vence o fechamento', () => {
  const first = calculateFirstBillingMonth({
    purchasedOn: new Date(Date.UTC(2026, 2, 25)),
    closingDay: 10, // levaria para 2026-04
    override: '2026-06-15',
  });
  assert.equal(first?.toISOString(), '2026-06-01T00:00:00.000Z');
});

test('override inválido é rejeitado', () => {
  assert.throws(
    () => calculateFirstBillingMonth({ purchasedOn: new Date(Date.UTC(2026, 2, 1)), override: '2026-02-31' }),
    RangeError,
  );
  assert.throws(
    () => calculateFirstBillingMonth({ purchasedOn: new Date(Date.UTC(2026, 2, 1)), override: '03/2026' }),
    RangeError,
  );
});

test('closing_day é normalizado para 1-31 (fechamento dia 31 em fevereiro)', () => {
  const first = calculateFirstBillingMonth({ purchasedOn: new Date(Date.UTC(2026, 1, 5)), closingDay: 31 });
  assert.equal(first?.toISOString(), '2026-02-01T00:00:00.000Z'); // 5 < 31 → mês da compra
  const always = calculateFirstBillingMonth({ purchasedOn: new Date(Date.UTC(2026, 1, 5)), closingDay: 1 });
  assert.equal(always?.toISOString(), '2026-03-01T00:00:00.000Z'); // todo dia >= 1 → mês seguinte
});

test('isCalendarDate aceita datas reais e rejeita inventadas', () => {
  assert.equal(isCalendarDate('2026-02-28'), true);
  assert.equal(isCalendarDate('2024-02-29'), true); // bissexto
  assert.equal(isCalendarDate('2026-02-30'), false);
  assert.equal(isCalendarDate('2026-13-01'), false);
  assert.equal(isCalendarDate('2026-00-10'), false);
  assert.equal(isCalendarDate('2026-1-05'), false);
  assert.equal(isCalendarDate('05/01/2026'), false);
  assert.equal(isCalendarDate('2026-01-05T00:00:00Z'), false);
});

test('parseCalendarDate devolve meia-noite em UTC', () => {
  assert.equal(parseCalendarDate('2026-11-30')?.toISOString(), '2026-11-30T00:00:00.000Z');
  assert.equal(parseCalendarDate('2026-02-31'), null);
});

test('isMonth e nextMonth invertem o ano corretamente', () => {
  assert.equal(isMonth('2026-11'), true);
  assert.equal(isMonth('2026-13'), false);
  assert.equal(isMonth('2026-1'), false);
  assert.equal(nextMonth('2026-12'), '2027-01');
  assert.equal(nextMonth('2026-01'), '2026-02');
  assert.throws(() => nextMonth('2026-13'), RangeError);
});
