import { useNavigate } from 'react-router';
import { Camera } from 'lucide-react';
import { useAppState } from '@/hooks/useAppState';
import { formatMoney } from '@/lib/store';
import type { TabKey } from '@/App';

export default function ExpensesPage({ header: Header, fab: Fab, nav: Nav }: any) {
  const navigate = useNavigate();
  const [state] = useAppState();
  const expenses = [...state.expenses].sort((a, b) => b.date.localeCompare(a.date));

  return (
    <div className="pb-24">
      <Header title="Egresos" showSettings />
      <main className="max-w-lg mx-auto">
        {expenses.length === 0 ? (
          <div className="py-20 flex flex-col items-center text-center px-8">
            <svg viewBox="0 0 120 120" className="h-44 w-44 text-primary mb-4" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden>
              <rect x="14" y="24" width="52" height="84" rx="6" />
              <rect x="24" y="36" width="32" height="44" rx="2" />
              <rect x="36" y="88" width="10" height="4" rx="2" />
              <path d="M66 18 h40 v72" />
              <path d="M74 30 h24 M74 40 h24 M74 50 h24 M74 60 h24" strokeLinecap="round" />
              <path d="M66 96 l8 -8 6 6 8 -10 6 6" strokeLinejoin="round" />
            </svg>
            <h2 className="text-2xl font-bold mb-3">Rastreador de gastos fácil</h2>
            <p className="text-muted-foreground text-[17px] mb-8 max-w-xs">
              Escanea cualquier recibo y la app captura la información clave automáticamente
            </p>
            <button
              onClick={() => navigate('/expenses/new?scan=1')}
              className="bg-primary text-primary-foreground rounded-2xl px-8 py-4 flex items-center gap-3 text-lg font-medium active:scale-[0.98] transition-transform"
            >
              <Camera className="h-6 w-6" />
              Escanear recibo
            </button>
            <button
              onClick={() => navigate('/expenses/new')}
              className="mt-5 text-primary underline text-lg underline-offset-4"
            >
              Registrar un recibo manualmente
            </button>
          </div>
        ) : (
          <div>
            {expenses.map((e) => (
              <button
                key={e.id}
                onClick={() => navigate(`/expenses/${e.id}`)}
                className="w-full text-left bg-card px-4 py-3 flex items-center justify-between border-b border-border active:bg-muted"
              >
                <div className="min-w-0">
                  <p className="text-[17px] font-medium truncate">{e.vendor || 'Sin proveedor'}</p>
                  <p className="text-muted-foreground text-[15px]">{e.date}</p>
                </div>
                <p className="text-[17px] shrink-0">{formatMoney(e.amount, state.settings.currency)}</p>
              </button>
            ))}
          </div>
        )}
      </main>
      <Fab label="Nuevo egreso" onClick={() => navigate('/expenses/new')} />
      <Nav active={'expenses' as TabKey} />
    </div>
  );
}
