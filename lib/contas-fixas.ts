/**
 * Regra 3 — Clonagem idempotente de contas fixas.
 *
 * Cada despesa fixa carrega um `fixed_group_id` estável (ex.: "agua") e a
 * chave única `(fixed_group_id, target_month)` no banco impede duplicata no
 * mês alvo. O plano abaixo é puro (testável sem banco); a clonagem usa
 * `createMany({ skipDuplicates: true })`, que pula linhas já existentes —
 * rodar a mesma clonagem duas vezes nunca duplica nada.
 */
import { isMonth } from "./faturamento";

export type FixedExpenseSource = {
  fixed_group_id: string;
  description: string;
  amount_cents: number;
};

export type ClonePlanItem = FixedExpenseSource & { target_month: string };

export type ClonePlan =
  | { ok: true; toCreate: ClonePlanItem[]; skippedGroupIds: string[] }
  | { ok: false; error: string };

export type ClonePlanInput = {
  sourceMonth: string;
  targetMonth: string;
  /** Despesas do mês de origem (já filtradas pelo chamador). */
  sources: readonly FixedExpenseSource[];
  /** `fixed_group_id` já existentes no mês alvo (para simular o skip). */
  existingGroupIds?: readonly string[];
  /** Subconjunto opcional de grupos a clonar. */
  groupIds?: readonly string[];
};

export function computeClonePlan({
  sourceMonth,
  targetMonth,
  sources,
  existingGroupIds = [],
  groupIds,
}: ClonePlanInput): ClonePlan {
  if (!isMonth(sourceMonth)) return { ok: false, error: "Mês de origem inválido (use AAAA-MM)." };
  if (!isMonth(targetMonth)) return { ok: false, error: "Mês alvo inválido (use AAAA-MM)." };
  if (sourceMonth === targetMonth) {
    return { ok: false, error: "Mês alvo deve ser diferente do mês de origem." };
  }
  if (groupIds && groupIds.some((id) => typeof id !== "string" || !id.trim())) {
    return { ok: false, error: "Identificador de grupo inválido." };
  }

  const wanted = groupIds ? new Set(groupIds) : null;
  const alreadyInTarget = new Set(existingGroupIds);
  const seenInPlan = new Set<string>();

  const toCreate: ClonePlanItem[] = [];
  const skippedGroupIds: string[] = [];

  for (const source of sources) {
    const groupId = source.fixed_group_id;
    if (typeof groupId !== "string" || !groupId.trim()) {
      return { ok: false, error: "Despesa sem fixed_group_id não pode ser clonada." };
    }
    if (!Number.isInteger(source.amount_cents) || source.amount_cents <= 0) {
      return { ok: false, error: `Valor inválido para o grupo "${groupId}".` };
    }
    if (wanted && !wanted.has(groupId)) continue;
    // Idempotência: já existe no mês alvo OU já previsto nesta rodada.
    if (alreadyInTarget.has(groupId) || seenInPlan.has(groupId)) {
      skippedGroupIds.push(groupId);
      continue;
    }
    seenInPlan.add(groupId);
    toCreate.push({
      fixed_group_id: groupId,
      description: source.description,
      amount_cents: source.amount_cents,
      target_month: targetMonth,
    });
  }

  if (wanted) {
    for (const id of wanted) {
      if (!sources.some((source) => source.fixed_group_id === id) && !alreadyInTarget.has(id)) {
        return { ok: false, error: `Grupo "${id}" não existe no mês de origem.` };
      }
    }
  }

  return { ok: true, toCreate, skippedGroupIds };
}

export type CloneResult = { created: number; skipped: number };

/**
 * Executa o plano no banco. `skipDuplicates` + a constraint única
 * `(fixed_group_id, target_month)` garantem idempotência mesmo com duas
 * requisições concorrentes.
 *
 * O import de `./db` é lazy para que os testes possam importar este módulo
 * (e exercer `computeClonePlan`) sem exigir um banco disponível.
 */
export async function cloneFixedExpenses(plan: ClonePlan): Promise<CloneResult> {
  if (!plan.ok) throw new Error(plan.error);
  if (plan.toCreate.length === 0) return { created: 0, skipped: plan.skippedGroupIds.length };

  const { db } = await import("./db");
  const now = new Date();
  const result = await db.fixedExpense.createMany({
    data: plan.toCreate.map((item) => ({ ...item, updated_at: now })),
    skipDuplicates: true,
  });
  return {
    created: result.count,
    skipped: plan.toCreate.length - result.count + plan.skippedGroupIds.length,
  };
}
