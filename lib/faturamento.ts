/**
 * Regra 2 — Mês da primeira cobrança (virada do dia de fechamento do cartão).
 *
 * Regra de negócio:
 *   - existe override manual? ele vence;
 *   - sem `closing_day`, a 1ª parcela cobra no mês da compra;
 *   - com `closing_day`, se o dia da compra for >= que o fechamento, a 1ª
 *     parcela cobra no mês seguinte; caso contrário, no mês da compra.
 *
 * Todas as datas são tratadas como calendário (UTC) para não sofrer variação de
 * fuso horário entre o cliente e o servidor.
 */

export const CALENDAR_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
export const MONTH_RE = /^\d{4}-(0[1-9]|1[0-2])$/;

/** Aceita apenas datas reais de calendário (rejeita 2026-02-31, 2026-13-01...). */
export function isCalendarDate(value: string): boolean {
  if (!CALENDAR_DATE_RE.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

export function parseCalendarDate(value: string): Date | null {
  if (!isCalendarDate(value)) return null;
  const [year, month, day] = value.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day));
}

export function isMonth(value: string): boolean {
  return MONTH_RE.test(value);
}

/** `2026-12` -> `2027-01` (inverte o ano corretamente). */
export function nextMonth(month: string): string {
  if (!isMonth(month)) throw new RangeError("Mês inválido (use AAAA-MM).");
  const [year, monthNumber] = month.split("-").map(Number);
  const date = new Date(Date.UTC(year, monthNumber, 1));
  return `${String(date.getUTCFullYear()).padStart(4, "0")}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
}

/** Primeiro dia do mês, normalizado para UTC. Aceita estouro de mês (12 -> janeiro). */
export function firstDayOfMonth(year: number, monthIndex: number): Date {
  return new Date(Date.UTC(year, monthIndex, 1));
}

export function monthKey(date: Date): string {
  return `${String(date.getUTCFullYear()).padStart(4, "0")}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
}

export type FirstBillingInput = {
  /** Data da compra (calendário). `null`/`undefined` significa "hoje". */
  purchasedOn?: Date | null;
  /** Dia de fechamento do cartão (1-31). */
  closingDay?: number | null;
  /** Override manual no formato AAAA-MM-DD. */
  override?: string | null;
};

/**
 * Devolve o primeiro dia do mês da 1ª cobrança, ou `null` quando não há
 * parcelamento (fora do cartão).
 */
export function calculateFirstBillingMonth({
  purchasedOn,
  closingDay,
  override,
}: FirstBillingInput): Date | null {
  if (override) {
    const date = parseCalendarDate(override);
    if (!date) throw new RangeError("first_billing_month inválido (use AAAA-MM-DD).");
    return firstDayOfMonth(date.getUTCFullYear(), date.getUTCMonth());
  }

  const purchaseDate = purchasedOn && !Number.isNaN(purchasedOn.getTime()) ? purchasedOn : new Date();
  const year = purchaseDate.getUTCFullYear();
  const month = purchaseDate.getUTCMonth();
  const day = purchaseDate.getUTCDate();

  if (closingDay === null || closingDay === undefined) {
    return firstDayOfMonth(year, month);
  }

  const normalizedClosingDay = Math.max(1, Math.min(31, Math.trunc(closingDay)));
  const crossesClosingDate = day >= normalizedClosingDay;
  return firstDayOfMonth(year, month + (crossesClosingDate ? 1 : 0));
}
