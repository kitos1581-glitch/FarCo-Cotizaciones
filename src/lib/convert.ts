import { uid } from '@/lib/store';
import type { AppState, Document } from '@/types/models';

/**
 * Presupuesto aceptado -> factura nueva con todo lo capturado (cliente, artículos,
 * presentaciones, descuentos, impuestos y notas). El presupuesto queda "cerrado" y ligado a la factura.
 * Si ese presupuesto ya se había facturado, no crea otra: devuelve la existente.
 */
export function estimateToInvoice(st: AppState, estimate: Document): { state: AppState; invoiceId: string; created: boolean } {
  const existing = estimate.invoiceId && st.documents.find((d) => d.id === estimate.invoiceId);
  if (existing) return { state: st, invoiceId: existing.id, created: false };

  const s = st.settings;
  const today = new Date().toISOString().slice(0, 10);
  const number = `${s.invoicePrefix}${String(s.nextInvoiceNumber).padStart(4, '0')}`;
  const inv: Document = {
    ...estimate,
    id: uid(),
    kind: 'invoice',
    number,
    issueDate: today,
    status: 'open',
    payments: [],
    paidDate: undefined,
    invoiceId: undefined,
    sourceEstimateId: estimate.id,
    items: estimate.items.map((it) => ({ ...it, id: uid() })),
    taxes: estimate.taxes.map((t) => ({ ...t })),
    createdAt: new Date().toISOString(),
    history: [{ id: uid(), date: today, action: `Generada desde el presupuesto ${estimate.number}` }],
  };

  const closedEstimate: Document = {
    ...estimate,
    status: 'closed',
    invoiceId: inv.id,
    history: [...estimate.history, { id: uid(), date: today, action: `Aceptado por el cliente · factura ${number}` }],
  };

  const exists = st.documents.some((d) => d.id === estimate.id);
  const documents = exists ? st.documents.map((d) => (d.id === estimate.id ? closedEstimate : d)) : [...st.documents, closedEstimate];

  return {
    state: {
      ...st,
      documents: [...documents, inv],
      settings: {
        ...s,
        nextInvoiceNumber: s.nextInvoiceNumber + 1,
        nextEstimateNumber: exists ? s.nextEstimateNumber : s.nextEstimateNumber + 1,
      },
    },
    invoiceId: inv.id,
    created: true,
  };
}
