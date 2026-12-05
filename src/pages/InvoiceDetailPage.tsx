import { useRef } from 'react';
import { useNavigate } from 'react-router';
import DocumentPreview from '@/components/DocumentPreview';
import ShareButtons from '@/components/ShareButtons';
import { docTotals, formatMoney } from '@/lib/store';
import { useAppState } from '@/hooks/useAppState';
import { ChevronLeft } from 'lucide-react';

export default function InvoiceDetailPage({ id }: { id: string }) {
  const navigate = useNavigate();
  const [state] = useAppState();
  const doc = state.documents.find((d) => d.id === id);
  const previewRef = useRef<HTMLDivElement>(null);
  const client = state.clients.find((c) => c.id === doc?.clientId);

  if (!doc) {
    return (
      <div className="min-h-100dvh flex items-center justify-center p-6 text-center">
        <div>
          <p className="text-lg mb-4">Documento no encontrado</p>
          <button onClick={() => navigate('/')} className="text-primary underline">
            Volver a Facturas
          </button>
        </div>
      </div>
    );
  }

  const t = docTotals(doc);

  return (
    <div className="pb-10">
      <header className="sticky top-0 z-30 bg-primary text-primary-foreground">
        <div className="max-w-lg mx-auto flex items-center justify-between h-14 px-2">
          <button onClick={() => navigate(-1)} className="h-11 w-11 flex items-center justify-center rounded-full active:bg-white/10" aria-label="Atrás">
            <ChevronLeft className="h-7 w-7" />
          </button>
          <h1 className="text-lg font-semibold">{doc.kind === 'invoice' ? 'Factura' : 'Presupuesto'} {doc.number}</h1>
          <div className="w-11" />
        </div>
      </header>

      <main className="max-w-lg mx-auto px-3 mt-3 space-y-3">
        <div className="bg-card rounded-xl p-4 space-y-2">
          <div className="flex justify-between"><span className="text-muted-foreground">Cliente</span><span className="font-medium">{doc.clientName}</span></div>
          <div className="flex justify-between"><span className="text-muted-foreground">Fecha</span><span>{doc.issueDate}</span></div>
          <div className="flex justify-between"><span className="text-muted-foreground">Estado</span>
            <span className={doc.status === 'paid' ? 'text-green-700 font-semibold' : 'text-amber-600 font-semibold'}>
              {doc.status === 'paid' ? `Pagado el ${doc.paidDate}` : doc.status === 'closed' ? 'Cerrado' : 'Pendiente'}
            </span>
          </div>
          <div className="flex justify-between pt-2 border-t border-border"><span className="font-bold">Total</span><span className="font-bold">{formatMoney(t.total, state.settings.currency)}</span></div>
          <div className="flex justify-between"><span className="font-bold">Saldo pendiente</span><span className="font-bold">{formatMoney(t.balance, state.settings.currency)}</span></div>
        </div>

        <ShareButtons doc={doc} settings={state.settings} client={client} targetRef={previewRef} />
        <DocumentPreview ref={previewRef} doc={doc} settings={state.settings} client={client} />

        <button
          onClick={() => navigate(`/doc/${doc.id}`)}
          className="w-full bg-primary text-primary-foreground rounded-xl py-3 text-[17px] font-medium active:opacity-90"
        >
          Editar
        </button>
      </main>
    </div>
  );
}
