const DEFAULT_WHATSAPP_NUMBER = '5521994403746';
const PLACEHOLDER_NUMBERS = new Set(['5521999999999', '5500000000000', '']);

const rawNumber = (process.env.NEXT_PUBLIC_WHATSAPP_NUMBER ?? '').replace(/\D/g, '');
export const whatsappNumber = PLACEHOLDER_NUMBERS.has(rawNumber) ? DEFAULT_WHATSAPP_NUMBER : rawNumber;

export const whatsappDisplayNumber = '(21) 99440-3746';
export const whatsappPixKey = '21994403746';

export function whatsappLink(message: string) {
  return `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(message)}`;
}
