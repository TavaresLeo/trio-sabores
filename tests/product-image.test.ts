import test from 'node:test';
import assert from 'node:assert/strict';
import {
  FALLBACK_PRODUCT_IMAGE,
  isOptimizableImageSrc,
  isValidImageUrl,
  productImageFor,
} from '../lib/product-image';

test('productImageFor prioriza URL externa https mesmo quando o slug está no mapa inicial', () => {
  const url = 'https://images.unsplash.com/photo-1578985545062-69928b1d9587?auto=format&fit=crop&w=800';
  assert.equal(
    productImageFor({ slug: 'bolo-de-chocolate', imageUrl: url, name: 'Bolo de Chocolate' }),
    url,
  );
});

test('productImageFor prioriza upload no Vercel Blob em produto existente', () => {
  const blobUrl = 'https://abc123.public.blob.vercel-storage.com/products/novo-bolo.webp';
  assert.equal(
    productImageFor({ slug: 'bolo-de-laranja', imageUrl: blobUrl, name: 'Bolo de Laranja' }),
    blobUrl,
  );
});

test('productImageFor converte caminhos legados /products/*.svg para fotos reais', () => {
  assert.equal(
    productImageFor({ slug: 'empadao', imageUrl: '/products/empadao.svg', name: 'Empadão' }),
    '/images/empadao-artesanal.jpeg',
  );
});

test('productImageFor usa fallback por slug ou padrão quando imageUrl está vazia ou inválida', () => {
  assert.equal(
    productImageFor({ slug: 'pudim-de-leite', imageUrl: '', name: 'Pudim' }),
    '/images/pudim-leite-condensado.jpeg',
  );
  assert.equal(
    productImageFor({ slug: 'item-novo', imageUrl: 'http://inseguro.com/foto.jpg', name: 'Item Novo' }),
    FALLBACK_PRODUCT_IMAGE,
  );
});

test('isValidImageUrl aceita caminhos locais com query string e rejeita URLs quebradas ou http', () => {
  assert.equal(isValidImageUrl('/images/bolo.jpeg?v=2'), true);
  assert.equal(isValidImageUrl('https://cdn.exemplo.com/foto.png'), true);
  assert.equal(isValidImageUrl('https://'), false);
  assert.equal(isValidImageUrl('http://cdn.exemplo.com/foto.png'), false);
  assert.equal(isValidImageUrl('/images/../secret.png'), false);
});

test('isOptimizableImageSrc otimiza locais e Vercel Blob e deixa URLs externas como unoptimized', () => {
  assert.equal(isOptimizableImageSrc('/images/bolo-de-chocolate.jpeg'), true);
  assert.equal(isOptimizableImageSrc('https://xyz.public.blob.vercel-storage.com/products/1.jpg'), true);
  assert.equal(isOptimizableImageSrc('https://images.unsplash.com/photo-123'), false);
});
