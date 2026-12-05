import type { AppState, Document, LineItem, Settings } from '@/types/models';

const KEY = 'facturas-app-state-v2';

export const defaultSettings: Settings = {
  businessName: '',
  businessAddress: '',
  businessPhone: '',
  businessEmail: '',
  currency: 'MXN',
  locale: 'es-MX',
  invoicePrefix: 'INV',
  estimatePrefix: '',
  nextInvoiceNumber: 3422,
  nextEstimateNumber: 2077,
  defaultNotes: '',
  emailMessage: '',
  requestSignatureDefault: false,
  defaultTaxRate: 0,
};

function seedState(): AppState {
  return {
    clients: [],
    articles: [],
    documents: [],
    expenses: [],
    settings: defaultSettings,
    freeDocsUsed: 0,
    freeDocsLimit: 2,
  };
}

let cached: AppState | null = null;

export function loadState(): AppState {
  if (cached) return cached;
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      cached = JSON.parse(raw) as AppState;
      return cached!;
    }
  } catch {
    // fall through to seed
  }
  cached = seedState();
  persist(cached);
  return cached!;
}

export function persist(state: AppState) {
  cached = state;
  localStorage.setItem(KEY, JSON.stringify(state));
  window.dispatchEvent(new CustomEvent('app-state-changed'));
}

export function uid(): string {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
}

export function formatMoney(amount: number, currency = 'MXN'): string {
  return new Intl.NumberFormat('es-MX', { style: 'currency', currency, minimumFractionDigits: 2 }).format(amount);
}

/** Importe de una línea: precio × cantidad menos su descuento (% o cantidad fija). */
export const DEFAULT_IVA = 16;
export const ivaOf = (it: { ivaRate?: number }) => it.ivaRate ?? DEFAULT_IVA;

/** Separa un precio que YA incluye IVA: base = precio ÷ 1.16, IVA = precio − base. */
export function splitIva(amountWithIva: number, rate = DEFAULT_IVA) {
  const base = amountWithIva / (1 + rate / 100);
  return { base, iva: amountWithIva - base };
}

export function lineTotals(it: LineItem) {
  const gross = it.rate * it.qty;
  const v = it.discountValue;
  let raw = 0;
  if (v !== undefined && v !== null) {
    if (it.discountType === 'final') raw = gross - v * it.qty; // precio final por unidad fijado a mano
    else if (it.discountType === 'amount') raw = v;
    else raw = (gross * v) / 100;
  }
  const discount = Math.min(Math.max(0, raw), gross);
  return { gross, discount, net: gross - discount, unitNet: it.qty ? (gross - discount) / it.qty : 0 };
}

export function discountLabel(it: LineItem, currency = 'MXN'): string {
  if (it.discountValue === undefined || it.discountValue === null) return '';
  if (it.discountType === 'final') {
    const d = lineTotals(it).discount;
    return d > 0 ? `-${formatMoney(d, currency)}` : '';
  }
  if (!it.discountValue) return '';
  return it.discountType === 'amount' ? `-${formatMoney(it.discountValue, currency)}` : `-${it.discountValue}%`;
}

/**
 * Desglose de IVA del documento (precios con IVA incluido). Aplica también el descuento general.
 * Devuelve una fila por tasa: { rate, base, iva, total }.
 */
export function ivaBreakdown(doc: Document) {
  const factor = 1 - (doc.discountPct || 0) / 100;
  const byRate = new Map<number, number>();
  for (const it of doc.items) {
    const r = ivaOf(it);
    byRate.set(r, (byRate.get(r) ?? 0) + lineTotals(it).net * factor);
  }
  return [...byRate.entries()]
    .sort((a, b) => b[0] - a[0])
    .map(([rate, total]) => ({ rate, total, ...splitIva(total, rate) }));
}

export function docTotals(doc: Document) {
  const subtotal = doc.items.reduce((s, it) => s + lineTotals(it).net, 0);
  const discount = (subtotal * doc.discountPct) / 100;
  const taxable = subtotal - discount;
  const tax = doc.taxes.reduce((s, t) => s + (taxable * t.rate) / 100, 0);
  const total = taxable + tax;
  const paid = doc.payments.reduce((s, p) => s + p.amount, 0);
  const balance = Math.max(0, total - paid);
  return { subtotal, discount, taxable, tax, total, paid, balance };
}
