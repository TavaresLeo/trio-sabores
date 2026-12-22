import { redirect } from 'next/navigation';
import { verifyAdmin } from '@/lib/auth';
import { db } from '@/lib/db';
import { ProductAdminForm } from './client';
import { ProductRow } from './editor';

export default async function AdminProdutos() {
  if (!await verifyAdmin()) redirect('/admin/login');

  const [products, categories] = await Promise.all([
    db.product.findMany({ orderBy: { name: 'asc' } }),
    db.category.findMany({ orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }] }),
  ]);

  const allCategories = categories.map(({ id, name }) => ({ id, name }));
  const activeCategories = categories.filter((category) => category.active).map(({ id, name }) => ({ id, name }));

  return (
    <main className="admin-dashboard">
      <div className="admin-page-title">
        <div>
          <span>CARDÁPIO</span>
          <h1>Produtos</h1>
        </div>
        <ProductAdminForm categories={activeCategories} />
      </div>
      <div className="admin-dashboard-card">
        <div className="admin-table-wrap !mt-0">
          <table className="admin-orders-table">
            <thead>
              <tr>
                <th>Produto</th>
                <th>Categoria</th>
                <th>Preço</th>
                <th>Status</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {products.map((product) => (
                <ProductRow
                  key={product.id}
                  product={{
                    id: product.id,
                    name: product.name,
                    slug: product.slug,
                    imageUrl: product.imageUrl,
                    description: product.description,
                    priceCents: product.priceCents,
                    categoryId: product.categoryId,
                    availability: product.availability,
                  }}
                  categories={allCategories}
                />
              ))}
            </tbody>
          </table>
          {products.length === 0 && <p className="admin-empty-state">Ainda não há produtos cadastrados.</p>}
        </div>
      </div>
    </main>
  );
}
