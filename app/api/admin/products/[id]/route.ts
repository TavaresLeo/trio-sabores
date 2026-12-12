import { revalidatePath } from 'next/cache';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { db } from '@/lib/db';
import { verifyAdmin } from '@/lib/auth';
import { isSafeImageUrl } from '@/lib/validators';
import { crossOriginRejected, isSameOrigin, newRequestId } from '@/lib/http';

const schema = z.object({
  name: z.string().min(2).max(120).optional(),
  description: z.string().trim().min(5).max(500).optional(),
  priceCents: z.number().int().positive().optional(),
  imageUrl: z.string().trim().min(1).max(2048).refine(isSafeImageUrl, 'Informe uma URL de imagem válida.').optional(),
  categoryId: z.string().min(1).optional(),
  availability: z.enum(['AVAILABLE', 'SOLD_OUT', 'PREORDER']).optional(),
  featured: z.boolean().optional(),
});

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const requestId = newRequestId();
  if (!isSameOrigin(req)) return crossOriginRejected(requestId);
  if (!await verifyAdmin()) return NextResponse.json({ error: 'Não autorizado.' }, { status: 401 });
  const { id } = await params;
  try {
    const body = schema.parse(await req.json());
    if (body.categoryId) {
      const category = await db.category.findUnique({ where: { id: body.categoryId }, select: { id: true } });
      if (!category) return NextResponse.json({ error: 'Categoria não encontrada.' }, { status: 404 });
    }
    const product = await db.product.update({ where: { id }, data: body });
    revalidatePath('/');
    revalidatePath('/cardapio');
    revalidatePath(`/produto/${product.slug}`);
    return NextResponse.json({ product });
  } catch {
    return NextResponse.json({ error: 'Produto não encontrado ou dados inválidos.' }, { status: 400 });
  }
}

export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const requestId = newRequestId();
  if (!isSameOrigin(req)) return crossOriginRejected(requestId);
  if (!await verifyAdmin()) return NextResponse.json({ error: 'Não autorizado.' }, { status: 401 });
  const { id } = await params;
  try {
    const ordersCount = await db.orderItem.count({ where: { productId: id } });
    if (ordersCount > 0) {
      const archivedProduct = await db.product.update({
        where: { id },
        data: { availability: 'SOLD_OUT' },
      });
      revalidatePath('/');
      revalidatePath('/cardapio');
      revalidatePath(`/produto/${archivedProduct.slug}`);
      return NextResponse.json({
        ok: true,
        archived: true,
        message: 'Produto arquivado como esgotado para preservar o histórico de pedidos.',
      });
    }
    const deleted = await db.product.delete({ where: { id } });
    revalidatePath('/');
    revalidatePath('/cardapio');
    revalidatePath(`/produto/${deleted.slug}`);
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: 'Não foi possível excluir o produto.' }, { status: 400 });
  }
}
