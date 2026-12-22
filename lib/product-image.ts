type ProductImageSource = {
  slug: string;
  imageUrl: string;
  name?: string;
};

export const FALLBACK_PRODUCT_IMAGE = '/images/banner-horizontal.jpeg';

const productImages: Record<string, string> = {
  'bolo-de-laranja': '/images/bolo-de-laranja-caseiro.jpeg',
  'pudim-de-leite': '/images/pudim-leite-condensado.jpeg',
  'pudim-de-milho': '/images/pudim-de-milho.jpeg',
  'bolo-de-fuba': '/images/bolo-de-fuba-com-laranja.jpeg',
  'mini-pizzas': '/images/mini-pizzas.jpeg',
  'empadao': '/images/empadao-artesanal.jpeg',
  'empadao-de-frango': '/images/empadao-artesanal.jpeg',
  'coxinha-de-frango': '/images/combo-de-coxinhas.jpeg',
  'coxinha': '/images/combo-de-coxinhas.jpeg',
  'coxinhas': '/images/combo-de-coxinhas.jpeg',
  'combo-de-coxinhas': '/images/combo-de-coxinhas.jpeg',
  'salgadinhos-fritos': '/images/salgadinhos-fritos.jpeg',
  'salgados': '/images/salgadinhos-fritos.jpeg',
  'bolo-de-chocolate': '/images/bolo-de-chocolate.jpeg',
  'bolo-de-cenoura': '/images/bolo-de-cenoura-com-chocolate.jpeg',
  'bolo-de-fuba-coco': '/images/bolo-de-fuba-com-coco.jpeg',
  'bolo-de-milho-cremoso': '/images/bolo-de-milho-cremoso.jpeg',
  'bolo-de-pudim': '/images/bolo-de-pudim.jpeg',
  'bolo-formigueiro': '/images/bolo-formigueiro.jpeg',
  'cappuccino': '/images/banner-vertical.jpeg',
};

const legacyProductImages: Record<string, string> = {
  '/products/bolo-laranja.svg': '/images/bolo-de-laranja-caseiro.jpeg',
  '/products/pudim.svg': '/images/pudim-leite-condensado.jpeg',
  '/products/bolo-fuba.svg': '/images/bolo-de-fuba-com-laranja.jpeg',
  '/products/mini-pizza.svg': '/images/mini-pizzas.jpeg',
  '/products/empadao.svg': '/images/empadao-artesanal.jpeg',
  '/products/empadao': '/images/empadao-artesanal.jpeg',
  '/produtos/empadao': '/images/empadao-artesanal.jpeg',
  '/products/coxinha.svg': '/images/combo-de-coxinhas.jpeg',
  '/products/bolo-chocolate.svg': '/images/bolo-de-chocolate.jpeg',
  '/products/cafe.svg': '/images/banner-vertical.jpeg',
};

const VALID_IMAGE_EXTENSIONS = /\.(jpeg|jpg|jfif|png|webp|avif|svg)$/i;
const VERCEL_BLOB_HOST = /\.public\.blob\.vercel-storage\.com$/i;

export function isValidImageUrl(url?: string): boolean {
  if (!url || typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('data:image/')) return true;
  if (trimmed.startsWith('blob:')) return true;
  if (trimmed.startsWith('https://')) {
    try {
      const parsed = new URL(trimmed);
      return parsed.protocol === 'https:' && Boolean(parsed.hostname);
    } catch {
      return false;
    }
  }
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) {
    const cleanPath = trimmed.split(/[?#]/)[0] ?? '';
    if (cleanPath.split('/').includes('..')) return false;
    return VALID_IMAGE_EXTENSIONS.test(cleanPath);
  }
  return false;
}

/**
 * Indica se o Next.js Image Optimizer pode otimizar a URL com segurança
 * (assets locais ou Vercel Blob autorizado em next.config.ts).
 * URLs externas da web usam `unoptimized` para não quebrar por remotePatterns
 * nem transformar `/_next/image` em proxy aberto.
 */
export function isOptimizableImageSrc(src: string): boolean {
  const trimmed = src.trim();
  if (trimmed.startsWith('/api/uploads/')) return false;
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) return true;
  if (trimmed.startsWith('https://')) {
    try {
      const parsed = new URL(trimmed);
      return VERCEL_BLOB_HOST.test(parsed.hostname);
    } catch {
      return false;
    }
  }
  return false;
}

export function isExternalImageSrc(src: string): boolean {
  return src.trim().startsWith('https://');
}

export function productImageFor(product: ProductImageSource): string {
  const trimmedUrl = typeof product.imageUrl === 'string' ? product.imageUrl.trim() : '';

  // 1. Mapeamento de caminhos legados conhecidos (/products/*.svg)
  if (trimmedUrl && legacyProductImages[trimmedUrl]) {
    return legacyProductImages[trimmedUrl];
  }

  // 2. Prioridade para URL válida cadastrada/editada no banco (upload, /images/, /uploads/ ou link https://)
  if (isValidImageUrl(trimmedUrl)) {
    return trimmedUrl;
  }

  // 3. Fallback por mapeamento exato de slug (itens iniciais do catálogo)
  if (product.slug && productImages[product.slug]) {
    return productImages[product.slug];
  }

  // 4. Heurística inteligente baseada no slug ou nome para não deixar imagem quebrada
  const key = `${product.slug || ''} ${product.name || ''} ${trimmedUrl}`.toLowerCase();
  if (key.includes('empad')) return '/images/empadao-artesanal.jpeg';
  if (key.includes('coxinha')) return '/images/combo-de-coxinhas.jpeg';
  if (key.includes('pizza')) return '/images/mini-pizzas.jpeg';
  if (key.includes('milho')) return '/images/bolo-de-milho-cremoso.jpeg';
  if (key.includes('pudim')) return '/images/pudim-leite-condensado.jpeg';
  if (key.includes('salgad')) return '/images/salgadinhos-fritos.jpeg';
  if (key.includes('cenoura')) return '/images/bolo-de-cenoura-com-chocolate.jpeg';
  if (key.includes('chocolate')) return '/images/bolo-de-chocolate.jpeg';
  if (key.includes('laranja')) return '/images/bolo-de-laranja-caseiro.jpeg';
  if (key.includes('fuba') || key.includes('fubá')) return '/images/bolo-de-fuba-com-laranja.jpeg';

  // 5. Fallback padrão seguro existente
  return FALLBACK_PRODUCT_IMAGE;
}
