/**
 * Regra 1 — Distribuição de centavos em parcelas.
 *
 * A divisão usa arredondamento para baixo e o resto (o "centavo quebrado") é
 * concentrado na primeira parcela. A soma das parcelas é sempre exatamente
 * igual ao total — nunca há perda nem ganho de centavo.
 */

export function distributeInstallments(totalCents: number, installmentsCount: number): number[] {
  if (!Number.isInteger(totalCents) || totalCents < 0) {
    throw new RangeError("totalCents deve ser um inteiro não negativo.");
  }
  if (!Number.isInteger(installmentsCount) || installmentsCount < 1) {
    throw new RangeError("installmentsCount deve ser um inteiro maior ou igual a 1.");
  }

  const base = Math.floor(totalCents / installmentsCount);
  const remainder = totalCents - base * installmentsCount;

  const values: number[] = [];
  for (let index = 0; index < installmentsCount; index += 1) {
    values.push(base + (index === 0 ? remainder : 0));
  }
  return values;
}

export function sumInstallments(values: readonly number[]): number {
  return values.reduce((accumulator, value) => accumulator + value, 0);
}

/** Garantia de segurança: a soma deve bater com o total antes de gravar. */
export function assertInstallmentSum(values: readonly number[], totalCents: number): void {
  const sum = sumInstallments(values);
  if (sum !== totalCents) {
    throw new Error(`Soma das parcelas (${sum}) difere do total (${totalCents}).`);
  }
}
