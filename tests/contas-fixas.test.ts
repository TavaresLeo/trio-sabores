import test from 'node:test';
import assert from 'node:assert/strict';
import { config as loadEnv } from 'dotenv';
import { cloneFixedExpenses, computeClonePlan } from '../lib/contas-fixas';

// Regra 3 — clonagem idempotente de contas fixas via (fixed_group_id, target_month).
// A maior parte é pura; a parte de banco roda apenas contra host local.

const sources = [
  { fixed_group_id: 'agua', description: 'Água', amount_cents: 4500 },
  { fixed_group_id: 'luz', description: 'Luz', amount_cents: 120000 },
];

test('plano clona tudo para o mês alvo', () => {
  const plan = computeClonePlan({ sourceMonth: '2026-10', targetMonth: '2026-11', sources });
  assert.ok(plan.ok);
  if (!plan.ok) return;
  assert.equal(plan.toCreate.length, 2);
  assert.deepEqual(
    plan.toCreate.map((item) => item.target_month),
    ['2026-11', '2026-11'],
  );
  assert.deepEqual(plan.skippedGroupIds, []);
});

test('idempotente no plano: grupo já existente no mês alvo é pulado', () => {
  const plan = computeClonePlan({
    sourceMonth: '2026-10',
    targetMonth: '2026-11',
    sources,
    existingGroupIds: ['agua'],
  });
  assert.ok(plan.ok);
  if (!plan.ok) return;
  assert.deepEqual(plan.toCreate.map((item) => item.fixed_group_id), ['luz']);
  assert.deepEqual(plan.skippedGroupIds, ['agua']);
});

test('idempotente no plano: grupo repetido na própria origem não duplica', () => {
  const plan = computeClonePlan({
    sourceMonth: '2026-10',
    targetMonth: '2026-11',
    sources: [...sources, { fixed_group_id: 'agua', description: 'Água (2ª linha)', amount_cents: 99 }],
  });
  assert.ok(plan.ok);
  if (!plan.ok) return;
  assert.deepEqual(plan.toCreate.map((item) => item.fixed_group_id), ['agua', 'luz']);
  assert.deepEqual(plan.skippedGroupIds, ['agua']);
});

test('filtro de grupos seleciona só os pedidos', () => {
  const plan = computeClonePlan({
    sourceMonth: '2026-10',
    targetMonth: '2026-11',
    sources,
    groupIds: ['luz'],
  });
  assert.ok(plan.ok);
  if (!plan.ok) return;
  assert.deepEqual(plan.toCreate.map((item) => item.fixed_group_id), ['luz']);
});

test('rejeita meses inválidos, mês alvo igual à origem e grupos inexistentes', () => {
  assert.equal(computeClonePlan({ sourceMonth: '2026-13', targetMonth: '2026-11', sources }).ok, false);
  assert.equal(computeClonePlan({ sourceMonth: '2026-10', targetMonth: '11-2026', sources }).ok, false);
  assert.equal(computeClonePlan({ sourceMonth: '2026-10', targetMonth: '2026-10', sources }).ok, false);
  assert.equal(
    computeClonePlan({ sourceMonth: '2026-10', targetMonth: '2026-11', sources, groupIds: ['internet'] }).ok,
    false,
  );
});

test('rejeita valores inválidos e despesa sem grupo', () => {
  assert.equal(
    computeClonePlan({
      sourceMonth: '2026-10',
      targetMonth: '2026-11',
      sources: [{ fixed_group_id: 'agua', description: 'Água', amount_cents: 0 }],
    }).ok,
    false,
  );
  assert.equal(
    computeClonePlan({
      sourceMonth: '2026-10',
      targetMonth: '2026-11',
      sources: [{ fixed_group_id: '  ', description: 'Sem grupo', amount_cents: 100 }],
    }).ok,
    false,
  );
});

// --- Banco opcional: só roda se DATABASE_URL apontar para host local ---

loadEnv({ path: '.env.local', quiet: true });
loadEnv({ quiet: true });

let localDbHost: string | null = null;
try {
  const parsed = process.env.DATABASE_URL ? new URL(process.env.DATABASE_URL) : null;
  if (parsed && ['localhost', '127.0.0.1', '::1'].includes(parsed.hostname)) {
    localDbHost = parsed.hostname;
  }
} catch {
  localDbHost = null;
}

test(
  'clonagem idempotente de verdade (createMany + constraint única)',
  { skip: localDbHost ? false : 'DATABASE_URL não aponta para banco local' },
  async (t) => {
    const sourceMonth = '2099-01';
    const targetMonth = '2099-02';
    const groupId = `teste-idem-${Date.now()}`;
    const { db } = await import('../lib/db');

    try {
      await db.fixedExpense.deleteMany({ where: { fixed_group_id: groupId } });
      await db.fixedExpense.create({
        data: { fixed_group_id: groupId, description: 'Teste', amount_cents: 1234, target_month: sourceMonth },
      });

      const readSources = await db.fixedExpense.findMany({
        where: { target_month: sourceMonth },
        select: { fixed_group_id: true, description: true, amount_cents: true },
      });
      // Plano "obsoleto" (existingGroupIds vazio), como duas requisições concorrentes.
      const stalePlan = computeClonePlan({ sourceMonth, targetMonth, sources: readSources });
      assert.ok(stalePlan.ok);

      const first = await cloneFixedExpenses(stalePlan);
      assert.equal(first.created, 1, 'primeira clonagem cria a linha');

      // Mesmo plano obsoleto de novo: a constraint única do banco pula a duplicata.
      const second = await cloneFixedExpenses(stalePlan);
      assert.equal(second.created, 0, 'segunda clonagem não duplica');
      assert.ok(second.skipped >= 1);

      // Plano com a visão atualizada já pula antes de tocar no banco.
      const refreshed = await db.fixedExpense.findMany({
        where: { target_month: targetMonth },
        select: { fixed_group_id: true, description: true, amount_cents: true },
      });
      const freshPlan = computeClonePlan({ sourceMonth, targetMonth, sources: readSources, existingGroupIds: refreshed.map((e) => e.fixed_group_id) });
      assert.ok(freshPlan.ok);
      if (freshPlan.ok) assert.equal(freshPlan.toCreate.length, 0);

      const total = await db.fixedExpense.count({ where: { fixed_group_id: groupId, target_month: targetMonth } });
      assert.equal(total, 1, 'após três tentativas existe exatamente uma linha no mês alvo');
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      if (/ECONNREFUSED|ENOTFOUND|connect|P1001|P2021/i.test(message)) {
        t.skip(`banco local indisponível: ${message}`);
        return;
      }
      throw error;
    } finally {
      await db.fixedExpense.deleteMany({ where: { fixed_group_id: groupId } }).catch(() => undefined);
    }
  },
);
