import { useRef } from 'react';
import { useNavigate } from 'react-router';
import { toast } from 'sonner';
import { downloadFile, readFileText } from '@/lib/importers';
import { persist } from '@/lib/store';
import { getAllPhotos, putAllPhotos } from '@/lib/photos';
import type { AppState } from '@/types/models';
import { ChevronRight, ExternalLink, Download, AlertCircle, RefreshCcw } from 'lucide-react';
import { Switch } from '@/components/ui/switch';
import { useAppState } from '@/hooks/useAppState';
import type { TabKey } from '@/App';

function Row({
  title,
  subtitle,
  onClick,
  right,
  danger,
}: {
  title: string;
  subtitle?: string;
  onClick?: () => void;
  right?: React.ReactNode;
  danger?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      className="w-full text-left bg-card px-4 py-3.5 flex items-center justify-between gap-3 active:bg-muted"
    >
      <div className="min-w-0 flex-1">
        <p className={`text-[17px] ${danger ? 'text-red-600' : ''}`}>{title}</p>
        {subtitle && <p className="text-muted-foreground text-[15px] mt-0.5">{subtitle}</p>}
      </div>
      {right ?? <ChevronRight className="h-5 w-5 text-muted-foreground shrink-0" />}
    </button>
  );
}

function SectionTitle({ children }: { children: React.ReactNode }) {
  return <h2 className="px-4 pt-4 pb-1 text-[15px] font-bold bg-card">{children}</h2>;
}

export default function MorePage({ header: Header, nav: Nav }: any) {
  const navigate = useNavigate();
  const [state, update] = useAppState();
  const remaining = Math.max(0, state.freeDocsLimit - state.freeDocsUsed);
  const restoreRef = useRef<HTMLInputElement>(null);

  const backup = async () => {
    const photos = await getAllPhotos().catch(() => ({}));
    downloadFile(`respaldo-facturas-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify({ ...state, photos }), 'application/json');
    toast.success('Respaldo descargado. Guárdalo en Drive o mándatelo por WhatsApp.');
  };

  const restore = async (file?: File) => {
    if (!file) return;
    try {
      const { photos, ...data } = JSON.parse(await readFileText(file)) as AppState & { photos?: Record<string, string> };
      if (!Array.isArray(data.clients) || !Array.isArray(data.documents) || !data.settings) throw new Error('formato');
      const msg = `Este respaldo tiene ${data.clients.length} clientes, ${data.articles?.length ?? 0} productos y ${data.documents.length} documentos. Reemplazará los datos actuales. ¿Continuar?`;
      if (!confirm(msg)) return;
      if (photos) await putAllPhotos(photos);
      persist({ ...state, ...data, articles: data.articles ?? [], expenses: data.expenses ?? [] });
      toast.success('Respaldo restaurado');
    } catch {
      toast.error('El archivo no es un respaldo válido');
    } finally {
      if (restoreRef.current) restoreRef.current.value = '';
    }
  };

  return (
    <div className="pb-24">
      <Header title="Ajustes" onBack={() => navigate(-1)} />
      <main className="max-w-lg mx-auto space-y-3 mt-3 px-3">
        {remaining <= 0 && (
          <button
            onClick={() => navigate('/settings/premium')}
            className="w-full text-left bg-red-50 border border-red-200 rounded-xl px-4 py-3 flex items-center gap-3 active:bg-red-100"
          >
            <AlertCircle className="h-7 w-7 text-red-600 shrink-0" />
            <div className="flex-1 min-w-0">
              <p className="text-red-700 font-semibold">0 documentos gratis restantes</p>
              <p className="text-red-600/90 text-sm">Suscríbete para crear y enviar más documentos.</p>
            </div>
            <ChevronRight className="h-5 w-5 text-red-600" />
          </button>
        )}

        <div className="bg-card rounded-xl overflow-hidden divide-y divide-border">
          <SectionTitle>Mis datos</SectionTitle>
          <Row title="Clientes" subtitle={`${state.clients.length} guardados · importar desde contactos`} onClick={() => navigate('/clients')} />
          <Row title="Productos" subtitle={`${state.articles.length} en catálogo · importar lista de precios`} onClick={() => navigate('/articles')} />
          <Row title="Descargar respaldo" subtitle="Todos tus clientes, productos, facturas y gastos" right={<Download className="h-5 w-5 text-muted-foreground" />} onClick={backup} />
          <Row title="Restaurar respaldo" subtitle="Cargar un archivo .json de respaldo" onClick={() => restoreRef.current?.click()} />
          <input ref={restoreRef} type="file" className="sr-only" onChange={(e) => restore(e.target.files?.[0])} />
        </div>

        <div className="bg-card rounded-xl overflow-hidden divide-y divide-border">
          <SectionTitle>Asistencia</SectionTitle>
          <Row title="Contacto" right={<ExternalLink className="h-5 w-5 text-muted-foreground" />} onClick={() => navigate('/settings/contact')} />
        </div>

        <div className="bg-card rounded-xl overflow-hidden divide-y divide-border">
          <SectionTitle>Factura</SectionTitle>
          <Row
            title="Datos de la empresa"
            subtitle="Logo, nombre e información de contacto"
            onClick={() => navigate('/settings/business')}
          />
          <Row title="Plantilla" subtitle="Selecciona el diseño y color de tu factura" onClick={() => navigate('/settings/template')} />
          <Row
            title="Métodos de pago manuales"
            subtitle="Hacer cheques pagaderos a, instrucciones y opciones de pago"
            onClick={() => navigate('/settings/payment')}
          />
          <Row title="Impuesto" onClick={() => navigate('/settings/tax')} />
          <div className="px-4 py-3.5 flex items-center justify-between gap-3">
            <p className="text-[17px] flex-1">Solicitar a los clientes que firmen presupuestos</p>
            <Switch
              checked={state.settings.requestSignatureDefault}
              onCheckedChange={(v) =>
                update((s) => ({ ...s, settings: { ...s.settings, requestSignatureDefault: v } }))
              }
            />
          </div>
          <Row title="Notas predeterminadas" onClick={() => navigate('/settings/notes')} />
          <Row title="Número de factura" onClick={() => navigate('/settings/numbering')} />
          <Row title="Resumen de gastos de exportación" right={<Download className="h-5 w-5 text-muted-foreground" />} onClick={() => {}} />
          <Row title="Resumen de factura de exportación" right={<Download className="h-5 w-5 text-muted-foreground" />} onClick={() => {}} />
        </div>

        <div className="bg-card rounded-xl overflow-hidden divide-y divide-border">
          <div className="px-4 py-3.5">
            <p className="text-[17px]">Personalizar</p>
          </div>
          <Row title="Mensaje predeterminado de correo electrónico" onClick={() => navigate('/settings/email')} />
          <div className="px-4 py-3.5 flex items-center justify-between gap-3">
            <p className="text-[17px] flex-1">Enviarme una copia de mis correos</p>
            <Switch />
          </div>
        </div>

        <div className="bg-card rounded-xl overflow-hidden divide-y divide-border">
          <SectionTitle>Cuenta</SectionTitle>
          <div className="px-4 py-3.5">
            <p className="text-muted-foreground text-[15px]">{state.settings.businessEmail}</p>
          </div>
          <Row title="Refiera y gane" subtitle="Gana recompensas por cada amigo que se registre en un plan de pago." onClick={() => navigate('/settings/referral')} />
          <Row
            title="Sincronizar"
            subtitle="Última sincronización hace 6 minutos hace 28 segundos"
            right={<RefreshCcw className="h-5 w-5 text-muted-foreground" />}
            onClick={() => {}}
          />
          <Row title="Región" subtitle="Idioma, moneda, año fiscal y formato de fecha" onClick={() => navigate('/settings/region')} />
          <Row title="Mejorar" right={<ExternalLink className="h-5 w-5 text-muted-foreground" />} onClick={() => {}} />
          <Row title="Copia de respaldo" right={<Download className="h-5 w-5 text-muted-foreground" />} onClick={backup} />
          <Row title="Restablecer compras" right={<Download className="h-5 w-5 text-muted-foreground" />} onClick={() => {}} />
          <Row title="Revisar suscripciones" onClick={() => navigate('/settings/premium')} />
          <Row title="Borrar cuenta" danger onClick={() => {}} />
        </div>

        <div className="bg-card rounded-xl overflow-hidden divide-y divide-border">
          <SectionTitle>Información</SectionTitle>
          <Row title="Acerca de" subtitle="v7.2.0" onClick={() => {}} />
          <Row title="Condiciones de uso" right={<ExternalLink className="h-5 w-5 text-muted-foreground" />} onClick={() => {}} />
          <Row title="Política de privacidad" right={<ExternalLink className="h-5 w-5 text-muted-foreground" />} onClick={() => {}} />
        </div>

        <button
          onClick={() => {}}
          className="w-full border-2 border-red-500 text-red-600 rounded-xl py-3 text-[17px] font-medium active:bg-red-50"
        >
          Finalizar la sesión
        </button>
      </main>
      <Nav active={'more' as TabKey} />
    </div>
  );
}
