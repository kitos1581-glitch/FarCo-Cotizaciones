import { toast } from 'sonner';
import { estimateToInvoice } from '@/lib/convert';
import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import { Inbox } from 'lucide-react';
import { useAppState } from '@/hooks/useAppState';
import { docTotals, formatMoney } from '@/lib/store';
import type { Document } from '@/types/models';
import type { TabKey } from '@/App';

function groupByYear(docs: Document[]) {
  const map = new Map<string, Document[]>();
  for (const d of docs) {
    const y = d.issueDate.slice(0, 4);
    if (!map.has(y)) map.set(y, []);
    map.get(y)!.push(d);
  }
  return [...map.entries()].sort((a, b) => b[0].localeCompare(a[0]));
}

export default function EstimatesPage({ header: Header, fab: Fab, nav: Nav }: any) {
  const navigate = useNavigate();
  const [tab, setTab] = useState(0);
  const [state, update] = useAppState();

  const estimates = useMemo(() => {
    let list = state.documents.filter((d) => d.kind === 'estimate');
    if (tab === 1) list = list.filter((d) => d.status === 'open');
    if (tab === 2) list = list.filter((d) => d.status === 'closed');
    return [...list].sort((a, b) => b.number.localeCompare(a.number, undefined, { numeric: true }));
  }, [state.documents, tab]);

  return (
    <div className="pb-24">
      <Header title="Presupuestos" showSettings showSearch tabs={['Todo', 'Pendientes', 'Aceptados']} activeTab={tab} onTabChange={setTab} />
      <main className="max-w-lg mx-auto">
        {estimates.length === 0 ? (
          tab === 2 ? (
            <div className="py-24 flex flex-col items-center text-center px-10">
              <Inbox className="h-20 w-20 text-muted-foreground/60 mb-6" strokeWidth={1.2} />
              <p className="text-[17px] text-foreground/80">
                Aquí se mostrarán los presupuestos que han sido convertidos en una factura.
              </p>
            </div>
          ) : (
            <div className="py-24 text-center text-muted-foreground px-8">
              <p className="text-lg font-medium text-foreground">Nada que mostrar todavía.</p>
            </div>
          )
        ) : (
          groupByYear(estimates).map(([year, docs]) => {
            const yearTotal = docs.reduce((s, d) => s + docTotals(d).total, 0);
            return (
              <div key={year}>
                <div className="flex justify-between items-center px-4 py-2 bg-background text-muted-foreground text-[15px]">
                  <span>{year}</span>
                  <span>{formatMoney(yearTotal, state.settings.currency)}</span>
                </div>
                {docs.map((d) => {
                  const inv = d.invoiceId ? state.documents.find((x) => x.id === d.invoiceId) : undefined;
                  return (
                    <div key={d.id} className="bg-card border-b border-border">
                      <button
                        onClick={() => navigate(`/doc/${d.id}`)}
                        className="w-full text-left px-4 pt-3 pb-2 flex items-center justify-between gap-3 active:bg-muted"
                      >
                        <div className="min-w-0">
                          <p className="text-[17px] font-medium truncate">{d.clientName}</p>
                          <p className="text-muted-foreground text-[15px]">{d.number}</p>
                        </div>
                        <p className="text-[17px] shrink-0">{formatMoney(docTotals(d).total, state.settings.currency)}</p>
                      </button>
                      <div className="px-4 pb-3">
                        {inv ? (
                          <button onClick={() => navigate(`/doc/${inv.id}`)} className="text-[13px] font-medium rounded-full px-3 py-1 bg-green-100 text-green-800">
                            ✓ Aceptado · Factura {inv.number}
                          </button>
                        ) : (
                          <button
                            onClick={() => {
                              if (!confirm(`¿${d.clientName} aceptó el presupuesto ${d.number}? Se generará la factura con lo ya capturado.`)) return;
                              let id = '';
                              update((st) => {
                                const r = estimateToInvoice(st, d);
                                id = r.invoiceId;
                                return r.state;
                              });
                              toast.success('Factura generada');
                              navigate(`/doc/${id}`);
                            }}
                            className="text-[13px] font-medium rounded-full px-3 py-1 border border-green-600 text-green-700 active:bg-green-50"
                          >
                            Cliente aceptó → Generar factura
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            );
          })
        )}
      </main>
      <Fab label="Nuevo presupuesto" onClick={() => navigate('/doc/new', { state: { kind: 'estimate' } })} />
      <Nav active={'estimates' as TabKey} />
    </div>
  );
}
