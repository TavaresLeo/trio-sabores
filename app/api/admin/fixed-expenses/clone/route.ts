import { NextResponse } from 'next/server';
import { z } from 'zod';
import { verifyAdmin } from '@/lib/auth';
import { cloneFixedExpenses, computeClonePlan } from '@/lib/contas-fixas';
import { isMonth } from '@/lib/faturamento';
import { db } from '@/lib/db';
import { crossOriginRejected, isSameOrigin, jsonError, newRequestId, serverError } from '@/lib/http';

const monthSchema = z.string().refine(isMonth, 'use o formato AAAA-MM (ex.: 2026-11).');

const schema = z.object({
  sourceMonth: monthSchema,
  targetMonth: monthSchema,
  groupIds: z.array(z.string().trim().min(1).max(120)).min(1).max(200).optional(),
});

/**
 * Clona as contas fixas de um mês para outro. Idempotente por design:
 * a chave única (fixed_group_id, target_month) + createMany(skipDuplicates)
 * garantem que repetir a chamada não duplica nada.
 */
export async function POST(req: Request) {
  const requestId = newRequestId();
  if (!isSameOrigin(req)) return crossOriginRejected(requestId);
  if (!(await verifyAdmin())) return jsonError('Não autorizado.', 401);

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return jsonError('Dados inválidos.', 400);
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return jsonError('Períodos inválidos: informe mês de origem e alvo no formato AAAA-MM.', 400);
  }
  const { sourceMonth, targetMonth, groupIds } = parsed.data;

  try {
    const [sources, existing] = await Promise.all([
      db.fixedExpense.findMany({
        where: { target_month: sourceMonth },
        select: { fixed_group_id: true, description: true, amount_cents: true },
      }),
      db.fixedExpense.findMany({
        where: { target_month: targetMonth },
        select: { fixed_group_id: true },
      }),
    ]);
    if (sources.length === 0) {
      return jsonError(`Nenhuma conta fixa encontrada em ${sourceMonth}.`, 404);
    }

    const plan = computeClonePlan({
      sourceMonth,
      targetMonth,
      sources,
      existingGroupIds: existing.map((expense) => expense.fixed_group_id),
      groupIds,
    });
    if (!plan.ok) return jsonError(plan.error, 400);

    const result = await cloneFixedExpenses(plan);
    return NextResponse.json({ ok: true, ...result });
  } catch (error) {
    return serverError(requestId, 'admin_clone_fixed_expenses', error);
  }
}
