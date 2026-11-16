import test from 'node:test';
import assert from 'node:assert/strict';
import { assertInstallmentSum, distributeInstallments, sumInstallments } from '../lib/parcelamento';

// Regra 1 — o resto da divisão (o "centavo quebrado") vai para a 1ª parcela
// e a soma bate exatamente com o total.

test('centavo quebrado: 10 em 3 vira 4 + 3 + 3', () => {
  const values = distributeInstallments(10, 3);
  assert.deepEqual(values, [4, 3, 3]);
  assert.equal(sumInstallments(values), 10);
});

test('centavo quebrado: R$ 100,00 em 3 vira 3334 + 3333 + 3333', () => {
  const values = distributeInstallments(10000, 3);
  assert.deepEqual(values, [3334, 3333, 3333]);
  assert.equal(sumInstallments(values), 10000);
});

test('parcela única devolve o total inteiro', () => {
  assert.deepEqual(distributeInstallments(4790, 1), [4790]);
});

test('soma exata para todos os totais de 0 a 60 em 1 a 12 parcelas', () => {
  for (let total = 0; total <= 60; total += 1) {
    for (let count = 1; count <= 12; count += 1) {
      const values = distributeInstallments(total, count);
      assert.equal(values.length, count, `${total} em ${count}x: quantidade`);
      assert.equal(sumInstallments(values), total, `${total} em ${count}x: soma`);
      // Resto sempre na 1ª parcela: ela é >= as demais e a diferença é < 1 centavo por parcela.
      const base = Math.floor(total / count);
      assert.equal(values[0], base + (total - base * count), `${total} em ${count}x: 1ª parcela`);
      for (const value of values.slice(1)) assert.equal(value, base, `${total} em ${count}x: demais parcelas`);
    }
  }
});

test('assertInstallmentSum aceita soma correta e falha em divergência', () => {
  assert.doesNotThrow(() => assertInstallmentSum([334, 333, 333], 1000));
  assert.throws(() => assertInstallmentSum([334, 333, 333], 999), /difere do total/);
});

test('rejeita entradas fora do domínio', () => {
  assert.throws(() => distributeInstallments(-1, 3), RangeError);
  assert.throws(() => distributeInstallments(100, 0), RangeError);
  assert.throws(() => distributeInstallments(100, 1.5), RangeError);
  assert.throws(() => distributeInstallments(10.5, 2), RangeError);
});
