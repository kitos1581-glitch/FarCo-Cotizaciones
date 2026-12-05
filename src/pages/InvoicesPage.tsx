import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import { AlertCircle, ChevronRight, Users, Package, RefreshCcw } from 'lucide-react';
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

export default function InvoicesPage({ header: Header, fab: Fab, nav: Nav }: any) {
  const navigate = useNavigate();
  const [tab, setTab] = useState(0);
  const [menuOpen, setMenuOpen] = useState(false);
  const [state] = useAppState();

  const invoices = useMemo(() => {
    let list = state.documents.filter((d) => d.kind === 'invoice');
    if (tab === 1) list = list.filter((d) => d.status !== 'paid');
    if (tab === 2) list = list.filter((d) => d.status === 'paid');
    return [...list].sort((a, b) => b.issueDate.localeCompare(a.issueDate));
  }, [state.documents, tab]);

  const remaining = Math.max(0, state.freeDocsLimit - state.freeDocsUsed);

  return (
    <div className="pb-24">
      <Header title="Facturas" showSettings showSearch tabs={['Todo', 'Pendiente', 'Pagado']} activeTab={tab} onTabChange={setTab} />
      <main className="max-w-lg mx-auto">
        {remaining <= 0 && tab === 0 && (
          <button
            onClick={() => navigate('/settings/premium')}
            className="w-full text-left bg-red-50 border-y border-red-200 px-4 py-3 flex items-center gap-3 active:bg-red-100"
          >
            <AlertCircle className="h-7 w-7 text-red-600 shrink-0" />
            <div className="flex-1 min-w-0">
              <p className="text-red-700 font-semibold">0 documentos gratis restantes</p>
              <p className="text-red-600/90 text-sm">Suscríbete para crear y enviar más documentos.</p>
            </div>
            <ChevronRight className="h-5 w-5 text-red-600" />
          </button>
        )}

        {invoices.length === 0 ? (
          <div className="py-20 text-center text-muted-foreground px-8">
            <p className="text-lg font-medium text-foreground">Nada que mostrar todavía.</p>
          </div>
        ) : (
          groupByYear(invoices).map(([year, docs]) => {
            const yearTotal = docs.reduce((s, d) => s + docTotals(d).total, 0);
            return (
              <div key={year}>
                <div className="flex justify-between items-center px-4 py-2 bg-background text-muted-foreground text-[15px]">
                  <span>{year}</span>
                  <span>{formatMoney(yearTotal, state.settings.currency)}</span>
                </div>
                {docs.map((d) => (
                  <button
                    key={d.id}
                    onClick={() => navigate(`/invoices/${d.id}`)}
                    className="w-full text-left bg-card px-4 py-3 flex items-center justify-between gap-3 border-b border-border active:bg-muted"
                  >
                    <div className="min-w-0">
                      <p className="text-[17px] font-medium truncate">{d.clientName}</p>
                      <p className="text-muted-foreground text-[15px]">{d.number}</p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-[17px]">{formatMoney(docTotals(d).total, state.settings.currency)}</p>
                      {d.status === 'paid' ? (
                        <p className="text-green-700 text-[15px] font-medium">
                          Pagado el {new Date(d.paidDate! + 'T12:00:00').toLocaleDateString('es-MX')}
                        </p>
                      ) : (
                        <p className="text-muted-foreground text-[15px]">Pendiente</p>
                      )}
                    </div>
                  </button>
                ))}
              </div>
            );
          })
        )}
      </main>

      <Fab label="Nueva factura" onClick={() => navigate('/doc/new', { state: { kind: 'invoice' } })} />
      <Nav active={'invoices' as TabKey} />

      {menuOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/40 flex items-end"
          onClick={() => setMenuOpen(false)}
        >
          <div
            className="w-full bg-card rounded-t-2xl p-4 pb-8 space-y-1"
            onClick={(e) => e.stopPropagation()}
          >
            {[
              { icon: Users, label: 'Clientes', to: '/clients' },
              { icon: Package, label: 'Productos', to: '/articles' },
              { icon: RefreshCcw, label: 'Facturas recurrentes', to: '/settings/recurring' },
            ].map((m) => (
              <button
                key={m.label}
                onClick={() => {
                  setMenuOpen(false);
                  navigate(m.to);
                }}
                className="w-full flex items-center gap-4 px-3 py-3.5 rounded-xl text-[17px] active:bg-muted"
              >
                <m.icon className="h-6 w-6 text-muted-foreground" />
                {m.label}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
