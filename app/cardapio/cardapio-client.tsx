'use client';

import { useEffect, useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { ProductCard } from '@/components/product-card';
import type { ShopProduct } from '@/types/shop';

export function CardapioClient({ initialCategory }: { initialCategory: string }) {
  const [products, setProducts] = useState<ShopProduct[]>([]);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState(initialCategory);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('/api/products')
      .then((response) => response.json())
      .then((data) => setProducts(data.products || []))
      .finally(() => setLoading(false));
  }, []);

  const categories = useMemo(
    () => Array.from(new Map(products.map((product) => [product.category.slug, product.category])).values()),
    [products],
  );
  const shown = products.filter(
    (product) =>
      (!query || `${product.name} ${product.description}`.toLowerCase().includes(query.toLowerCase())) &&
      (!category || product.category.slug === category),
  );

  return (
    <main>
      <section className="catalog-hero bg-wine px-5 py-14 text-center text-cream">
        <div className="mx-auto max-w-4xl">
          <div className="text-gold font-semibold uppercase tracking-widest">Cardápio</div>
          <h1 className="mt-2 font-serif text-5xl">Nossos produtos</h1>
          <p className="mt-3 text-cream/80">Sabor, qualidade e muito carinho em cada detalhe.</p>
        </div>
      </section>
      <section className="catalog-content mx-auto max-w-7xl px-4 py-8 md:px-6">
        <div className="mb-6 space-y-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#8c7b70]" size={18} />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              className="w-full rounded-xl border border-[#e6dac6] bg-white py-3 pl-10 pr-4 text-sm outline-none focus:border-gold"
              placeholder="Buscar bolos, salgados, mini pizzas..."
              aria-label="Buscar produtos"
            />
          </div>
          {categories.length > 0 && (
            <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="Filtrar por categoria">
              <button
                type="button"
                role="tab"
                aria-selected={!category}
                onClick={() => setCategory('')}
                className={`rounded-full border px-4 py-2 text-xs font-semibold transition ${
                  !category
                    ? 'border-wine bg-wine text-white'
                    : 'border-[#e6dac6] bg-white text-brown hover:border-gold'
                }`}
              >
                Todos
              </button>
              {categories.map((item) => {
                const active = category === item.slug;
                return (
                  <button
                    key={item.slug}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setCategory(item.slug)}
                    className={`rounded-full border px-4 py-2 text-xs font-semibold transition ${
                      active
                        ? 'border-wine bg-wine text-white'
                        : 'border-[#e6dac6] bg-white text-brown hover:border-gold'
                    }`}
                  >
                    {item.name}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {loading ? (
          <div className="catalog-products grid gap-4 md:grid-cols-2 lg:grid-cols-4" aria-live="polite">
            {Array.from({ length: 8 }).map((_, index) => (
              <div
                key={index}
                className="overflow-hidden rounded-xl border border-[#e6dac6] bg-white p-2.5 animate-pulse"
              >
                <div className="aspect-[4/3] rounded-lg bg-[#efe7da]" />
                <div className="mt-3 h-4 w-3/4 rounded bg-[#efe7da]" />
                <div className="mt-2 h-4 w-1/3 rounded bg-[#efe7da]" />
                <div className="mt-4 h-9 w-full rounded-lg bg-[#efe7da]" />
              </div>
            ))}
          </div>
        ) : shown.length === 0 ? (
          <div className="rounded-2xl border border-[#e6dac6] bg-white px-6 py-12 text-center">
            <h2 className="font-serif text-2xl text-wine">Nenhum produto encontrado</h2>
            <p className="mt-2 text-sm text-[#6e5a53]">
              Tente outro termo de busca ou visualize todas as categorias do cardápio.
            </p>
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setCategory('');
              }}
              className="btn-primary mt-5 text-sm"
            >
              Limpar filtros
            </button>
          </div>
        ) : (
          <div className="catalog-products grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            {shown.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
