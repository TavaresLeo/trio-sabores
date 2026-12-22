'use client';

import Image from 'next/image';
import Link from 'next/link';
import { Search, ShoppingBag, Menu, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { useCart } from './shop-state';

const links = [
  ['Início', '/'],
  ['Produtos', '/cardapio'],
  ['Minha Conta', '/conta'],
  ['Sobre Nós', '/sobre'],
  ['Entrega', '/entrega'],
  ['Fale Conosco', '/contato'],
] as const;

export function SiteHeader() {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const total = useCart((s) => s.totalItems());

  useEffect(() => {
    void useCart.persist.rehydrate();
  }, []);

  if (pathname.startsWith('/admin')) return null;

  return (
    <header className="site-header sticky top-0 z-50 bg-wine text-cream">
      <div className="site-header-inner mx-auto flex max-w-7xl items-center justify-between gap-4 px-4">
        <button
          type="button"
          className="site-mobile-menu-trigger md:hidden"
          onClick={() => setOpen(!open)}
          aria-label={open ? 'Fechar menu' : 'Abrir menu'}
          aria-expanded={open}
        >
          {open ? <X size={23} /> : <Menu size={23} />}
        </button>

        <Link href="/" className="brand-image-link" aria-label="Trio Sabores — início">
          <Image src="/images/logomarca.jpeg" alt="Trio Sabores" width={48} height={48} preload className="brand-image" />
          <span className="site-wordmark">
            Trio <b>Sabores</b>
          </span>
        </Link>

        <nav className="hidden items-center gap-4 lg:gap-7 md:flex" aria-label="Navegação principal">
          {links.map(([label, href]) => {
            const active = href === '/' ? pathname === '/' : pathname.startsWith(href);
            return (
              <Link
                key={`${label}-${href}`}
                href={href}
                className={`nav-link${active ? ' nav-link-active' : ''}`}
                aria-current={active ? 'page' : undefined}
              >
                {label}
              </Link>
            );
          })}
        </nav>

        <div className="flex shrink-0 items-center gap-1 lg:gap-1.5">
          <Link href="/cardapio" aria-label="Buscar produtos" className="icon-button">
            <Search size={20} />
          </Link>
          <Link href="/carrinho" aria-label="Carrinho" className="icon-button relative">
            <ShoppingBag size={20} />
            {total > 0 && <span className="cart-badge">{total}</span>}
          </Link>
        </div>
      </div>

      {open && (
        <nav className="mobile-menu border-t border-gold/30 bg-wine px-5 py-3 md:hidden" aria-label="Menu mobile">
          {links.map(([label, href]) => {
            const active = href === '/' ? pathname === '/' : pathname.startsWith(href);
            return (
              <Link
                onClick={() => setOpen(false)}
                key={`${label}-${href}`}
                href={href}
                className={`mobile-menu-link${active ? ' mobile-menu-link-active' : ''}`}
              >
                {label}
              </Link>
            );
          })}
        </nav>
      )}
    </header>
  );
}
