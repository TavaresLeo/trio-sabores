import { z } from 'zod';

const SAFE_IMAGE_PATH = /^\/(?:images|uploads|products|api\/uploads)\/[\w./-]+$/;

/**
 * Só aceita caminhos internos conhecidos, URLs https e data URLs de imagem.
 * Bloqueia `javascript:`, `data:text/html` e outros esquemas executáveis.
 */
export function isSafeImageUrl(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return false;
  if (/^data:image\/(jpeg|jpg|png|webp|avif);base64,/i.test(trimmed)) return true;
  if (trimmed.startsWith('/')) {
    if (trimmed.split('/').includes('..')) return false;
    return SAFE_IMAGE_PATH.test(trimmed);
  }
  try {
    const url = new URL(trimmed);
    // Apenas https: imagens em http puro são recusadas (B3 — não misturar
    // conteúdo inseguro em página https).
    return url.protocol === 'https:';
  } catch {
    return false;
  }
}

const brazilianStateCodes: Record<string, string> = {
  acre: 'AC',
  alagoas: 'AL',
  amapá: 'AP',
  amazonas: 'AM',
  bahia: 'BA',
  ceará: 'CE',
  'distrito federal': 'DF',
  'espírito santo': 'ES',
  goiás: 'GO',
  maranhão: 'MA',
  'mato grosso': 'MT',
  'mato grosso do sul': 'MS',
  'minas gerais': 'MG',
  pará: 'PA',
  paraíba: 'PB',
  paraná: 'PR',
  pernambuco: 'PE',
  piauí: 'PI',
  'rio de janeiro': 'RJ',
  'rio grande do norte': 'RN',
  'rio grande do sul': 'RS',
  rondônia: 'RO',
  roraima: 'RR',
  'santa catarina': 'SC',
  'são paulo': 'SP',
  sergipe: 'SE',
  tocantins: 'TO',
};

const addressSchema = z.object({
  cep: z.string().trim().max(20).transform((value) => value.replace(/\D/g, '')).refine((value) => value.length === 8, 'Informe um CEP válido.'),
  street: z.string().trim().min(2).max(120),
  number: z.string().trim().min(1).max(20),
  complement: z.string().trim().max(120).optional(),
  neighborhood: z.string().trim().min(2).max(100),
  city: z.string().trim().min(2).max(100),
  state: z.string().trim()
    .transform((value) => {
      const normalized = value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
      const stateName = Object.keys(brazilianStateCodes).find(
        (name) => name.normalize('NFD').replace(/[\u0300-\u036f]/g, '') === normalized,
      );
      return stateName ? brazilianStateCodes[stateName] : value.toUpperCase();
    })
    .refine((value) => /^[A-Z]{2}$/.test(value), 'Informe a sigla de dois caracteres ou o nome de um estado brasileiro.'),
});

export const orderSchema = z.object({
  customerName: z.string().trim().min(5).max(100),
  customerEmail: z.string().trim().email().max(150),
  customerPhone: z.string().trim().min(10).max(20)
    .refine((value) => value.replace(/\D/g, '').length >= 10 && value.replace(/\D/g, '').length <= 15),
  fulfillmentType: z.enum(['DELIVERY', 'PICKUP']),
  address: addressSchema.optional(),
  distanceKm: z.number().min(0).max(100).optional(),
  paymentMethod: z.enum(['CARD', 'PIX', 'CASH_ON_DELIVERY']),
  cashChangeForCents: z.number().int().nonnegative().optional(),
  notes: z.string().max(500).optional(),
  couponCode: z.string().max(40).optional(),
  items: z.array(z.object({ productId: z.string(), quantity: z.number().int().min(1).max(99) })).min(1).max(50),
  // Regra 1 — parcelamento (1 a 12). Só é aceito > 1 para pagamento no cartão
  // (ver superRefine abaixo).
  installments_count: z.number().int().min(1).max(12).default(1),
  // Fallback do dia de fechamento para visitantes; logados vale o `closing_day`
  // do cadastro (prioridade do servidor).
  closing_day: z.number().int().min(1).max(31).optional(),
}).superRefine((payload, context) => {
  if (payload.fulfillmentType === 'DELIVERY' && !payload.address) {
    context.addIssue({ code: 'custom', path: ['address'], message: 'Informe o endereço de entrega.' });
  }
  if (payload.fulfillmentType === 'DELIVERY' && payload.distanceKm === undefined) {
    context.addIssue({ code: 'custom', path: ['distanceKm'], message: 'Informe a distância para calcular a entrega.' });
  }
  // Parcelamento só existe no cartão: PIX/dinheiro são à vista.
  if (payload.installments_count > 1 && payload.paymentMethod !== 'CARD') {
    context.addIssue({
      code: 'custom',
      path: ['installments_count'],
      message: 'Parcelamento só é permitido para pagamento no cartão.',
    });
  }
  const seenProducts = new Set<string>();
  for (const item of payload.items) {
    if (seenProducts.has(item.productId)) {
      context.addIssue({
        code: 'custom',
        path: ['items'],
        message: 'Itens duplicados no carrinho devem ser consolidados.',
      });
      break;
    }
    seenProducts.add(item.productId);
  }
});
