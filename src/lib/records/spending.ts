import type { BillingFrequency } from './schemas';

export type Money = { currency: string; amount: number } | { currency: null; amount: null };
type Charge = { currency: string; amount: number; payments?: number };
type Plan = {
  currency: string;
  price: number;
  billingFrequency: BillingFrequency;
  status: string;
  startDate?: Date | string | null;
};

const annualPayments: Record<BillingFrequency, number> = {
  WEEKLY: 52, BIWEEKLY: 26, MONTHLY: 12, QUARTERLY: 4, SEMI_ANNUAL: 2, ANNUAL: 1, ONE_TIME: 0,
};

type CurrencyFormat = { display: Intl.NumberFormat; decimal: Intl.NumberFormat; scale: number };
// Cache only locale metadata. Never retain record values or workspace identifiers.
const formats = new Map<string, CurrencyFormat>();
function formatter(currency: string) {
  const cached = formats.get(currency);
  if (cached) return cached;
  const display = new Intl.NumberFormat('en-US', { style: 'currency', currency, currencyDisplay: 'code' });
  const digits = display.resolvedOptions().maximumFractionDigits;
  const decimal = new Intl.NumberFormat('en-US', {
    useGrouping: false, minimumFractionDigits: digits, maximumFractionDigits: digits,
  });
  const entry = { display, decimal, scale: 10 ** digits };
  if (formats.size >= 128) formats.delete(formats.keys().next().value);
  formats.set(currency, entry);
  return entry;
}

export function formatRecordCurrency(amount: number | null | undefined, currency = 'USD'): string {
  if (amount == null || !Number.isFinite(amount)) return '—';
  const code = currency.trim().toUpperCase();
  try {
    return formatter(code).display.format(amount);
  } catch {
    return `${code || 'Unknown currency'} ${amount}`;
  }
}

export function formatTotals(totals: Money[]) {
  return totals.map(({ amount, currency }) => amount == null
    ? 'Total unavailable for unrecognized currency'
    : formatRecordCurrency(amount, currency)).join(' · ') || 'None';
}

// Round each contractual payment to minor units before annualizing. Divide only
// after grouping so twelve small annual fees don't lose twelve rounding errors.
function aggregate(items: Charge[], divisor: number): Money[] {
  let unknownCurrency = false;
  const groups = new Map<string, { units: number; scale: number; decimal: Intl.NumberFormat }>();
  for (const { amount, currency, payments = 1 } of items) {
    const code = currency.trim().toUpperCase();
    if (!Number.isFinite(amount) || amount < 0) throw new RangeError('Invalid record amount');
    // A legacy symbol like "$" could represent multiple currencies.
    if (!/^[A-Z]{3}$/.test(code)) {
      unknownCurrency = true;
      continue;
    }
    let group = groups.get(code);
    if (!group) {
      const { scale, decimal } = formatter(code);
      group = { units: 0, scale, decimal };
      groups.set(code, group);
    }
    group.units += Number(group.decimal.format(amount).replace('.', '')) * payments;
    if (!Number.isSafeInteger(group.units)) throw new RangeError('Record amount out of range');
  }
  const totals: Money[] = [...groups.keys()].sort().map(currency => {
    const group = groups.get(currency)!;
    return { currency, amount: Math.round(group.units / divisor) / group.scale };
  });
  if (unknownCurrency) totals.push({ currency: null, amount: null });
  return totals;
}

export function currencyTotals(items: Charge[]) {
  return aggregate(items, 1);
}

export function normalizeMonthlyCost(price: number, frequency: BillingFrequency, currency = 'USD') {
  // Legacy records allowed currency symbols. Preserve the listed price, but
  // don't render an estimate without a usable denomination.
  if (!/^[a-z]{3}$/i.test(currency.trim())) return null;
  return aggregate([{ amount: price, currency, payments: annualPayments[frequency] }], 12)[0].amount;
}

export function recurringWhere(now: Date) {
  return {
    status: 'ACTIVE' as const,
    billingFrequency: { not: 'ONE_TIME' as const },
    OR: [{ startDate: null }, { startDate: { lte: now } }],
  };
}

export function recurringSpend<T extends Plan>(plans: T[], now = new Date()) {
  // A next payment date is a schedule hint, not evidence of cancellation or payment.
  const active = plans.filter(plan => plan.status === 'ACTIVE' && plan.billingFrequency !== 'ONE_TIME'
    && (plan.startDate == null || new Date(plan.startDate) <= now));
  const charges = active.map(plan => ({
    currency: plan.currency, amount: plan.price, payments: annualPayments[plan.billingFrequency],
  }));
  return { active, monthly: aggregate(charges, 12), annual: aggregate(charges, 1) };
}
