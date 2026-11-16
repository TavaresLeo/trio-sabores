import { NextResponse } from 'next/server';
import { verifyAdmin } from '@/lib/auth';
import { db } from '@/lib/db';
import { crossOriginRejected, isSameOrigin, newRequestId, serverError } from '@/lib/http';

/**
 * Exclui a conta de um cliente preservando o histórico de pedidos, mas sem
 * deixar PII para trás: nome, e-mail, telefone, observações e endereços são
 * anonimizados/apagados na mesma transação em que a conta é removida.
 */
export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const requestId = newRequestId();
  if (!isSameOrigin(req)) return crossOriginRejected(requestId);
  if (!(await verifyAdmin())) return NextResponse.json({ error: 'Não autorizado.' }, { status: 401 });

  const { id } = await params;
  try {
    const deleted = await db.$transaction(async (tx) => {
      const user = await tx.user.findUnique({ where: { id }, select: { id: true, role: true } });
      if (!user || user.role !== 'USER') return false;

      const addresses = await tx.address.findMany({ where: { userId: id }, select: { id: true } });
      const addressIds = addresses.map((address) => address.id);

      // PII nos pedidos: inclui pedidos do usuário e pedidos que só apontam
      // para um endereço dele (userId pode já estar nulo).
      await tx.order.updateMany({
        where: {
          OR: [
            { userId: id },
            ...(addressIds.length ? [{ addressId: { in: addressIds } }] : []),
          ],
        },
        data: {
          userId: null,
          addressId: null,
          customerName: 'Cliente removido',
          // Domínio .invalid (RFC 2606): nunca entrega mensagem, mas mantém o
          // formato e um valor único por conta para não colidir com dedupe.
          customerEmail: `removido+${id}@example.invalid`,
          customerPhone: '',
          notes: null,
        },
      });

      await tx.address.deleteMany({ where: { userId: id } });
      await tx.user.delete({ where: { id } });
      return true;
    });

    if (!deleted) return NextResponse.json({ error: 'Conta de cliente não encontrada.' }, { status: 404 });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return serverError(requestId, 'admin_delete_customer', error);
  }
}
