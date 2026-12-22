// A home lê o banco a cada visita. Sem ISR: o build não tem banco disponível
// para pré-renderizar a página, então ela é renderizada na requisição.
export const dynamic = 'force-dynamic';
import Image from 'next/image';
import Link from 'next/link';
import { db } from '@/lib/db';
import { ProductCard } from '@/components/product-card';
import { Heart, PackageCheck, ShieldCheck, Sparkles } from 'lucide-react';

const benefits = [
  {
    Icon: PackageCheck,
    title: 'Entrega rápida e segura',
    subtitle: 'Direto da nossa cozinha até você',
  },
  {
    Icon: Sparkles,
    title: 'Ingredientes selecionados',
    subtitle: 'Qualidade e frescor todos os dias',
  },
  {
    Icon: Heart,
    title: 'Feito com amor',
    subtitle: 'Receitas artesanais para sua família',
  },
  {
    Icon: ShieldCheck,
    title: 'Pagamento facilitado',
    subtitle: 'PIX, cartão ou dinheiro na entrega',
  },
];

export default async function Home() {
  const products = await db.product.findMany({
    where: { featured: true, availability: { not: 'SOLD_OUT' } },
    include: { category: true },
    orderBy: { sortOrder: 'asc' },
    take: 8,
  });
  const categories = await db.category.findMany({
    where: { active: true },
    orderBy: { sortOrder: 'asc' },
    take: 4,
  });
  const categoryImages: Record<string, string> = {
    'bolos-caseiros': '/images/bolo-de-laranja-caseiro.jpeg',
    'mini-pizzas': '/images/mini-pizzas.jpeg',
    salgados: '/images/salgadinhos-fritos.jpeg',
    empadoes: '/images/empadao-artesanal.jpeg',
    doces: '/images/pudim-de-milho.jpeg',
    cafes: '/images/banner-vertical.jpeg',
  };

  return (
    <main className="home-main">
      <h1 className="sr-only">Trio Sabores — Bolos caseiros, salgados, mini pizzas e doces artesanais</h1>

      <section className="hero-shell" aria-label="Trio Sabores — Sabores que acolhem. Momentos que ficam.">
        <div className="hero-real">
          <Image
            src="/images/banner-horizontal.jpeg"
            alt="Banner Trio Sabores com bolos, salgados, mini pizzas e a identidade visual da marca."
            width={1600}
            height={420}
            preload
            sizes="(max-width: 700px) 100vw, 1280px"
            className="hero-banner-img"
          />
        </div>
      </section>

      <section className="home-benefits-wrap" aria-label="Benefícios Trio Sabores">
        <div className="home-benefits">
          {benefits.map(({ Icon, title, subtitle }) => (
            <article key={title} className="benefit-tile">
              <div className="benefit-icon" aria-hidden="true">
                <Icon size={20} />
              </div>
              <div className="benefit-copy">
                <strong>{title}</strong>
                <span>{subtitle}</span>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="home-categories" aria-label="Categorias">
        <div className="home-section-heading">
          <div>
            <h2>Categorias</h2>
            <p>Escolha pelo seu sabor favorito</p>
          </div>
          <Link href="/cardapio" className="section-pill-link">Ver todas</Link>
        </div>
        <div className="home-category-grid">
          {categories.map((category) => (
            <Link
              key={category.id}
              href={`/cardapio?categoria=${category.slug}`}
              className={`home-category-card home-category-${category.slug}`}
            >
              <Image
                src={categoryImages[category.slug] ?? '/images/banner-horizontal.jpeg'}
                alt={category.name}
                width={320}
                height={200}
                sizes="(max-width: 700px) 50vw, 25vw"
                className="object-cover"
              />
              <span>{category.name}</span>
            </Link>
          ))}
        </div>
      </section>

      <section className="home-featured" aria-label="Produtos em destaque">
        <div className="home-section-heading">
          <div>
            <h2>Produtos em Destaque</h2>
            <p>Os favoritos da nossa cozinha artesanal</p>
          </div>
          <Link href="/cardapio" className="section-pill-link">Ver todos</Link>
        </div>
        <div className="home-product-grid">
          {products.map((p) => (
            <ProductCard
              key={p.id}
              product={{ ...p, category: { name: p.category.name, slug: p.category.slug } }}
            />
          ))}
        </div>
        <div className="home-see-menu-wrap">
          <Link href="/cardapio" className="btn-primary home-see-menu">
            Ver cardápio completo
          </Link>
        </div>
      </section>
    </main>
  );
}
