import Image from 'next/image';

export default function Sobre() {
  return (
    <main>
      <section className="bg-wine px-5 py-16 text-center text-cream">
        <div className="ornament">❧ ♥ ❧</div>
        <h1 className="mt-3 font-serif text-5xl">Sobre a Trio Sabores</h1>
        <p className="mx-auto mt-4 max-w-2xl text-cream/80">
          Mais que uma loja, somos uma família que ama o que faz.
        </p>
      </section>
      <section className="mx-auto grid max-w-6xl items-center gap-10 px-5 py-16 lg:grid-cols-2 lg:py-20">
        <div>
          <h2 className="font-serif text-4xl text-wine">Nossa história</h2>
          <p className="mt-5 leading-8">
            A Trio Sabores nasceu do carinho pela comida caseira e da vontade de reunir pessoas em torno de receitas que lembram casa. Trabalhamos com bolos, salgados, doces e cafés preparados com ingredientes selecionados e atenção aos detalhes.
          </p>
          <p className="mt-4 leading-8">
            Cada pedido representa uma oportunidade de transformar uma refeição simples em um momento especial.
          </p>
        </div>
        <div className="relative min-h-[210px] overflow-hidden rounded-2xl border border-[#e6dac6] bg-[#3e000d] shadow-sm lg:min-h-[235px]">
          <Image
            src="/images/banner-horizontal.jpeg"
            alt="Banner Trio Sabores — Bolos caseiros, mini pizzas, salgados e empadões."
            fill
            sizes="(max-width: 1024px) 100vw, 50vw"
            className="object-cover object-center"
          />
        </div>
      </section>
      <section className="bg-beige px-5 py-14">
        <div className="mx-auto grid max-w-6xl gap-5 md:grid-cols-3">
          {[
            ['♥', 'Amor', 'Cuidar de cada etapa.'],
            ['❧', 'Tradição', 'Respeitar receitas e sabores.'],
            ['★', 'Sabor', 'Entregar uma experiência gostosa.'],
          ].map(([i, t, d]) => (
            <article key={t} className="category-card">
              <div className="text-3xl text-gold">{i}</div>
              <h3 className="mt-2 font-serif text-2xl">{t}</h3>
              <p className="mt-2 text-sm text-brown/70">{d}</p>
            </article>
          ))}
        </div>
      </section>
    </main>
  );
}
