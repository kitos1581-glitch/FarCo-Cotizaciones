import { useMemo, useState } from 'react';
import { RefreshCcw } from 'lucide-react';
import { useAppState } from '@/hooks/useAppState';
import { docTotals, formatMoney, lineTotals } from '@/lib/store';
import type { TabKey } from '@/App';

export default function ReportsPage({ header: Header, nav: Nav }: any) {
  const [tab, setTab] = useState(0);
  const [year, setYear] = useState('2026');
  const [state] = useAppState();

  const years = ['2027', '2026', '2025', '2024', '2023'];

  const invoices = useMemo(
    () => state.documents.filter((d) => d.kind === 'invoice' && d.issueDate.startsWith(year)),
    [state.documents, year]
  );

  const paidRows = useMemo(() => {
    const paid = invoices.filter((d) => d.status === 'paid');
    const byClient = new Map<string, number>();
    for (const d of paid) byClient.set(d.clientName, (byClient.get(d.clientName) ?? 0) + docTotals(d).total);
    return [...byClient.entries()].sort((a, b) => b[1] - a[1]);
  }, [invoices]);

  const totalPaid = paidRows.reduce((s, r) => s + r[1], 0);

  const itemRows = useMemo(() => {
    const byItem = new Map<string, { qty: number; total: number }>();
    for (const d of invoices) {
      for (const it of d.items) {
        const cur = byItem.get(it.presentation ? it.name + ' · ' + it.presentation : it.name) ?? { qty: 0, total: 0 };
        cur.qty += it.qty;
        cur.total += lineTotals(it).net;
        byItem.set(it.presentation ? it.name + ' · ' + it.presentation : it.name, cur);
      }
    }
    return [...byItem.entries()].sort((a, b) => b[1].total - a[1].total);
  }, [invoices]);

  return (
    <div className="pb-24">
      <Header title="Reportes" showSettings />
      <main className="max-w-lg mx-auto">
        <div className="flex border-b border-border bg-card">
          {['Pagado', 'Clientela', 'Elementos'].map((t, i) => (
            <button
              key={t}
              onClick={() => setTab(i)}
              className={`flex-1 py-3 text-[17px] relative ${tab === i ? 'font-semibold text-primary' : 'text-primary/70'}`}
            >
              {t}
              {tab === i && <span className="absolute bottom-0 left-4 right-4 h-0.5 bg-primary" />}
            </button>
          ))}
        </div>

        <div className="flex justify-end mt-3">
          <button
            onClick={() => {}}
            className="h-10 w-10 flex items-center justify-center text-muted-foreground active:opacity-60"
            aria-label="Actualizar"
          >
            <RefreshCcw className="h-5 w-5" />
          </button>
        </div>

        <div className="flex gap-2 px-4 mt-2 overflow-x-auto no-scrollbar">
          {years.map((y) => (
            <button
              key={y}
              onClick={() => setYear(y)}
              className={`px-4 py-1.5 border rounded-md text-[15px] whitespace-nowrap ${
                year === y
                  ? 'bg-primary text-primary-foreground border-primary font-semibold'
                  : 'border-primary text-primary bg-card'
              }`}
            >
              {y}
            </button>
          ))}
        </div>

        <div className="mt-4">
          {tab === 0 && (
            paidRows.length === 0 ? (
              <p className="text-center text-muted-foreground text-lg mt-16">Nada que mostrar todavía.</p>
            ) : (
              <div className="bg-card">
                <div className="grid grid-cols-3 px-4 py-2 text-muted-foreground text-[15px] border-b border-border">
                  <span>Clientela</span>
                  <span className="text-center">Facturas</span>
                  <span className="text-right">Pagado</span>
                </div>
                {paidRows.map(([name, total]) => {
                  const count = invoices.filter((d) => d.clientName === name && d.status === 'paid').length;
                  return (
                    <div key={name} className="grid grid-cols-3 px-4 py-3 border-b border-border text-[15px]">
                      <span className="truncate">{name}</span>
                      <span className="text-center">{count}</span>
                      <span className="text-right">{formatMoney(total, state.settings.currency)}</span>
                    </div>
                  );
                })}
                <div className="px-4 py-3 text-right font-semibold text-[15px]">
                  Total: {formatMoney(totalPaid, state.settings.currency)}
                </div>
              </div>
            )
          )}
          {tab === 1 && (
            paidRows.length === 0 ? (
              <p className="text-center text-muted-foreground text-lg mt-16">Nada que mostrar todavía.</p>
            ) : (
              <div className="bg-card">
                {paidRows.map(([name, total]) => (
                  <div key={name} className="flex justify-between px-4 py-3 border-b border-border text-[15px]">
                    <span className="truncate">{name}</span>
                    <span>{formatMoney(total, state.settings.currency)}</span>
                  </div>
                ))}
              </div>
            )
          )}
          {tab === 2 && (
            itemRows.length === 0 ? (
              <p className="text-center text-muted-foreground text-lg mt-16">Nada que mostrar todavía.</p>
            ) : (
              <div className="bg-card">
                <div className="grid grid-cols-3 px-4 py-2 text-muted-foreground text-[15px] border-b border-border">
                  <span>Elemento</span>
                  <span className="text-center">Cant.</span>
                  <span className="text-right">Total</span>
                </div>
                {itemRows.map(([name, v]) => (
                  <div key={name} className="grid grid-cols-3 px-4 py-3 border-b border-border text-[15px]">
                    <span className="truncate">{name}</span>
                    <span className="text-center">{v.qty}</span>
                    <span className="text-right">{formatMoney(v.total, state.settings.currency)}</span>
                  </div>
                ))}
              </div>
            )
          )}
        </div>
      </main>
      <Nav active={'reports' as TabKey} />
    </div>
  );
}
