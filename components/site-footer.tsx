'use client';

import Image from 'next/image';
import Link from 'next/link';
import { MessageCircle, Clock3, MapPin } from 'lucide-react';
import { usePathname } from 'next/navigation';
import { whatsappDisplayNumber, whatsappLink } from '@/lib/whatsapp';

export function SiteFooter() {
  const pathname = usePathname();
  if (pathname.startsWith('/admin')) return null;

  return (
    <footer className="site-footer bg-brown text-cream">
      <div className="mx-auto grid max-w-7xl gap-8 px-5 py-12 md:grid-cols-3">
        <div className="flex items-start gap-4">
          <Image src="/images/logomarca.jpeg" alt="Trio Sabores" width={72} height={72} className="footer-logo" />
          <div>
            <strong className="font-serif text-xl text-gold">Trio Sabores</strong>
            <p className="mt-2 max-w-sm text-sm leading-relaxed opacity-85">
              Carinho para preparar. Tradição para inspirar. Sabor para reunir.
            </p>
          </div>
        </div>
        <div>
          <h3 className="font-serif text-lg text-gold">Atendimento</h3>
          <p className="mt-2 flex items-start gap-2 text-sm opacity-90">
            <Clock3 size={16} className="mt-0.5 shrink-0 text-gold" />
            <span>Seg a Sáb: 08h às 20h<br />Dom: 08h às 14h</span>
          </p>
          <p className="mt-2.5 flex items-start gap-2 text-sm opacity-90">
            <MapPin size={16} className="mt-0.5 shrink-0 text-gold" />
            <span>Rua Mangueiral, n° 2A — Campo Grande, Rio de Janeiro — RJ, CEP 23042-330</span>
          </p>
        </div>
        <div>
          <h3 className="font-serif text-lg text-gold">Navegação</h3>
          <div className="mt-2 flex flex-col gap-2.5 text-sm">
            <Link href="/cardapio" className="hover:text-gold">Cardápio</Link>
            <Link href="/entrega" className="hover:text-gold">Entrega</Link>
            <Link href="/pedidos" className="hover:text-gold">Acompanhar pedido</Link>
            <Link href="/politica-de-privacidade" className="hover:text-gold">Política de privacidade</Link>
          </div>
        </div>
      </div>
      <div className="mx-auto flex flex-wrap items-center justify-between gap-3 border-t border-gold/20 px-5 py-5 text-xs opacity-80 max-w-7xl">
        <span>© 2026 Trio Sabores. Todos os direitos reservados.</span>
        <a
          href={whatsappLink('Olá! Gostaria de fazer um pedido na Trio Sabores.')}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1.5 text-gold hover:underline"
        >
          <MessageCircle size={16} />
          <span>WhatsApp {whatsappDisplayNumber}</span>
        </a>
      </div>
    </footer>
  );
}
