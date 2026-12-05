import { Switch } from '@/components/ui/switch';
import { useRef, useState } from 'react';
import { toast } from 'sonner';
import { ImagePlus } from 'lucide-react';
import { fileToResizedDataUrl } from '@/lib/image';
import { BRAND_COLORS } from '@/components/DocumentPreview';
import { useNavigate, useParams } from 'react-router';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useAppState } from '@/hooks/useAppState';
import { ESTADOS_MX } from '@/lib/address';

export default function SettingsSubPage({ header: Header }: any) {
  const { section } = useParams();
  const navigate = useNavigate();
  const [state, update] = useAppState();
  const s = state.settings;

  const set = (patch: Partial<typeof s>) =>
    update((st) => ({ ...st, settings: { ...st.settings, ...patch } }));

  const titles: Record<string, string> = {
    business: 'Datos de la empresa',
    template: 'Plantilla',
    payment: 'Métodos de pago manuales',
    tax: 'Impuesto',
    notes: 'Notas predeterminadas',
    numbering: 'Número de factura',
    email: 'Mensaje de correo',
    region: 'Región',
    premium: 'Mejorar',
    referral: 'Refiera y gane',
    contact: 'Contacto',
    recurring: 'Facturas recurrentes',
  };

  const logoRef = useRef<HTMLInputElement>(null);
  const onLogo = async (file?: File) => {
    if (!file) return;
    try {
      set({ logo: await fileToResizedDataUrl(file) });
      toast.success('Logo guardado: aparecerá en tus facturas y presupuestos');
    } catch {
      toast.error('No se pudo leer la imagen');
    } finally {
      if (logoRef.current) logoRef.current.value = '';
    }
  };

  const logoBlock = (
    <div className="bg-card rounded-xl p-4 space-y-3">
      <p className="text-muted-foreground text-sm">Logo (aparece en facturas y presupuestos)</p>
      <div className="flex items-center gap-4">
        <label
          htmlFor="logo-file"
          className="cursor-pointer h-24 w-24 shrink-0 rounded-xl border-2 border-dashed border-border flex items-center justify-center overflow-hidden bg-white active:opacity-70"
          aria-label="Elegir logo"
        >
          {s.logo ? <img src={s.logo} alt="Logo" className="h-full w-full object-contain p-1" /> : <ImagePlus className="h-8 w-8 text-muted-foreground" />}
        </label>
        <div className="space-y-2">
          <label htmlFor="logo-file" className="cursor-pointer block text-primary font-medium text-[16px]">
            {s.logo ? 'Cambiar logo' : 'Subir logo'}
          </label>
          {s.logo && (
            <button onClick={() => set({ logo: undefined })} className="block text-red-600 text-[15px]">
              Quitar logo
            </button>
          )}
          <p className="text-muted-foreground text-[13px]">Foto o imagen PNG/JPG. Se ajusta sola.</p>
        </div>
      </div>
      {s.logo && (
        <div>
          <p className="text-muted-foreground text-sm mb-1">Tamaño en el documento</p>
          <div className="grid grid-cols-3 gap-2">
            {([['sm', 'Chico'], ['md', 'Mediano'], ['lg', 'Grande']] as const).map(([k, l]) => (
              <button
                key={k}
                onClick={() => set({ logoSize: k })}
                className={`border-2 rounded-lg py-2 text-[15px] ${(s.logoSize ?? 'md') === k ? 'border-primary text-primary font-semibold' : 'border-border'}`}
              >
                {l}
              </button>
            ))}
          </div>
        </div>
      )}
      <input id="logo-file" ref={logoRef} type="file" accept="image/*" className="sr-only" onChange={(e) => onLogo(e.target.files?.[0])} />
    </div>
  );

  const colorBlock = (
    <div className="bg-card rounded-xl p-4 space-y-3">
      <p className="text-muted-foreground text-sm">Color de tus documentos</p>
      <div className="flex flex-wrap gap-3">
        {BRAND_COLORS.map((c) => (
          <button
            key={c}
            onClick={() => set({ brandColor: c })}
            aria-label={`Color ${c}`}
            className={`h-10 w-10 rounded-full ring-offset-2 ${(s.brandColor ?? BRAND_COLORS[0]) === c ? 'ring-2 ring-foreground' : ''}`}
            style={{ background: c }}
          />
        ))}
        <label className="h-10 w-10 rounded-full border-2 border-dashed border-border flex items-center justify-center text-[11px] text-muted-foreground cursor-pointer overflow-hidden relative">
          Otro
          <input type="color" value={s.brandColor ?? BRAND_COLORS[0]} onChange={(e) => set({ brandColor: e.target.value })} className="absolute inset-0 opacity-0" />
        </label>
      </div>
    </div>
  );

  const [taxRate, setTaxRate] = useState(String(s.defaultTaxRate || ''));

  return (
    <div className="pb-10">
      <Header title={titles[section ?? ''] ?? 'Ajustes'} onBack={() => navigate(-1)} />
      <main className="max-w-lg mx-auto px-3 mt-3 space-y-3">
        {section === 'business' && logoBlock}
        {section === 'business' && (
          <div className="bg-card rounded-xl divide-y divide-border">
            <div className="px-4 py-3">
              <p className="text-muted-foreground text-sm mb-1">RFC (opcional)</p>
              <Input value={s.businessRfc ?? ''} onChange={(e) => set({ businessRfc: e.target.value.toUpperCase() })} className="border-0 px-0 text-[17px] focus-visible:ring-0" />
            </div>
            <div className="px-4 py-3">
              <p className="text-muted-foreground text-sm mb-1">Nombre del negocio</p>
              <Input value={s.businessName} onChange={(e) => set({ businessName: e.target.value })} className="border-0 px-0 text-[17px] focus-visible:ring-0" />
            </div>
            <div className="px-4 py-3">
              <p className="text-muted-foreground text-sm mb-1">Calle y número</p>
              <Input value={s.businessAddress} onChange={(e) => set({ businessAddress: e.target.value })} className="border-0 px-0 text-[17px] focus-visible:ring-0" />
            </div>
            <div className="px-4 py-3 flex gap-3">
              <div className="flex-1">
                <p className="text-muted-foreground text-sm mb-1">Colonia</p>
                <Input value={s.businessColonia ?? ''} onChange={(e) => set({ businessColonia: e.target.value })} className="border-0 px-0 text-[17px] focus-visible:ring-0" />
              </div>
              <div className="w-24">
                <p className="text-muted-foreground text-sm mb-1">C.P.</p>
                <Input value={s.businessZip ?? ''} onChange={(e) => set({ businessZip: e.target.value })} inputMode="numeric" maxLength={5} className="border-0 px-0 text-[17px] focus-visible:ring-0" />
              </div>
            </div>
            <div className="px-4 py-3">
              <p className="text-muted-foreground text-sm mb-1">Ciudad / municipio</p>
              <Input value={s.businessCity ?? ''} onChange={(e) => set({ businessCity: e.target.value })} className="border-0 px-0 text-[17px] focus-visible:ring-0" />
            </div>
            <div className="px-4 py-3">
              <p className="text-muted-foreground text-sm mb-1">Estado</p>
              <Input value={s.businessState ?? ''} onChange={(e) => set({ businessState: e.target.value })} list="estados-mx-neg" className="border-0 px-0 text-[17px] focus-visible:ring-0" />
              <datalist id="estados-mx-neg">
                {ESTADOS_MX.map((e) => (
                  <option key={e} value={e} />
                ))}
              </datalist>
            </div>
            <div className="px-4 py-3">
              <p className="text-muted-foreground text-sm mb-1">Teléfono</p>
              <Input value={s.businessPhone} onChange={(e) => set({ businessPhone: e.target.value })} className="border-0 px-0 text-[17px] focus-visible:ring-0" />
            </div>
            <div className="px-4 py-3">
              <p className="text-muted-foreground text-sm mb-1">Correo electrónico</p>
              <Input value={s.businessEmail} onChange={(e) => set({ businessEmail: e.target.value })} className="border-0 px-0 text-[17px] focus-visible:ring-0" />
            </div>
          </div>
        )}

        {section === 'tax' && (
          <div className="bg-card rounded-xl px-4 py-3">
            <p className="text-muted-foreground text-sm mb-1">Tasa de impuesto predeterminada (%)</p>
            <Input
              type="number"
              value={taxRate}
              onChange={(e) => {
                setTaxRate(e.target.value);
                set({ defaultTaxRate: parseFloat(e.target.value) || 0 });
              }}
              className="border-0 px-0 text-[17px] focus-visible:ring-0"
            />
          </div>
        )}

        {section === 'numbering' && (
          <div className="bg-card rounded-xl divide-y divide-border">
            <div className="px-4 py-3">
              <p className="text-muted-foreground text-sm mb-1">Prefijo de factura</p>
              <Input value={s.invoicePrefix} onChange={(e) => set({ invoicePrefix: e.target.value })} className="border-0 px-0 text-[17px] focus-visible:ring-0" />
            </div>
            <div className="px-4 py-3">
              <p className="text-muted-foreground text-sm mb-1">Siguiente número de factura</p>
              <Input
                type="number"
                value={s.nextInvoiceNumber}
                onChange={(e) => set({ nextInvoiceNumber: parseInt(e.target.value) || 1 })}
                className="border-0 px-0 text-[17px] focus-visible:ring-0"
              />
            </div>
            <div className="px-4 py-3">
              <p className="text-muted-foreground text-sm mb-1">Siguiente número de presupuesto</p>
              <Input
                type="number"
                value={s.nextEstimateNumber}
                onChange={(e) => set({ nextEstimateNumber: parseInt(e.target.value) || 1 })}
                className="border-0 px-0 text-[17px] focus-visible:ring-0"
              />
            </div>
          </div>
        )}

        {section === 'notes' && (
          <div className="bg-card rounded-xl px-4 py-3">
            <p className="text-muted-foreground text-sm mb-1">Notas predeterminadas del documento</p>
            <Textarea value={s.defaultNotes} onChange={(e) => set({ defaultNotes: e.target.value })} rows={4} className="border-0 px-0 text-[17px] focus-visible:ring-0" placeholder="Gracias por su preferencia" />
          </div>
        )}

        {section === 'email' && (
          <div className="bg-card rounded-xl px-4 py-3">
            <p className="text-muted-foreground text-sm mb-1">Mensaje predeterminado de correo electrónico</p>
            <Textarea value={s.emailMessage} onChange={(e) => set({ emailMessage: e.target.value })} rows={5} className="border-0 px-0 text-[17px] focus-visible:ring-0" />
          </div>
        )}

        {section === 'region' && (
          <div className="bg-card rounded-xl divide-y divide-border">
            <div className="px-4 py-3 flex items-center justify-between">
              <div>
                <p className="text-[17px]">Idioma</p>
                <p className="text-muted-foreground text-sm">Español (México)</p>
              </div>
              <Select value="es-MX" onValueChange={() => {}}>
                <SelectTrigger className="w-32"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="es-MX">Español</SelectItem>
                  <SelectItem value="en-US">English</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="px-4 py-3 flex items-center justify-between">
              <div>
                <p className="text-[17px]">Moneda</p>
                <p className="text-muted-foreground text-sm">Peso mexicano</p>
              </div>
              <Select value={s.currency} onValueChange={(v) => set({ currency: v })}>
                <SelectTrigger className="w-32"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="MXN">MXN</SelectItem>
                  <SelectItem value="USD">USD</SelectItem>
                  <SelectItem value="EUR">EUR</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="px-4 py-3">
              <p className="text-[17px]">Año fiscal</p>
              <p className="text-muted-foreground text-sm">Enero – Diciembre</p>
            </div>
            <div className="px-4 py-3">
              <p className="text-[17px]">Formato de fecha</p>
              <p className="text-muted-foreground text-sm">dd/mm/aaaa</p>
            </div>
          </div>
        )}

        {section === 'premium' && (
          <div className="bg-card rounded-xl p-5 text-center space-y-3">
            <p className="text-lg font-bold">Documentos ilimitados</p>
            <p className="text-muted-foreground text-[15px]">
              Has usado {state.freeDocsUsed} de {state.freeDocsLimit} documentos gratis. Actualiza para crear y enviar facturas y presupuestos sin límites.
            </p>
            <div className="grid grid-cols-2 gap-3 pt-2">
              <div className="border rounded-xl p-4">
                <p className="font-bold">Mensual</p>
                <p className="text-2xl font-bold mt-1">$49</p>
                <p className="text-muted-foreground text-sm">MXN / mes</p>
              </div>
              <div className="border-2 border-primary rounded-xl p-4">
                <p className="font-bold text-primary">Anual</p>
                <p className="text-2xl font-bold mt-1 text-primary">$399</p>
                <p className="text-muted-foreground text-sm">MXN / año</p>
              </div>
            </div>
            <button className="w-full bg-primary text-primary-foreground rounded-xl py-3 text-[17px] font-medium">
              Suscribirse
            </button>
          </div>
        )}

        {section === 'template' && logoBlock}
        {section === 'template' && colorBlock}
        {section === 'template' && (
          <div className="bg-card rounded-xl px-4 py-3.5 flex items-center justify-between gap-3">
            <div>
              <p className="text-[16px]">Mostrar fotos de productos</p>
              <p className="text-muted-foreground text-[13px]">En las facturas y presupuestos que envías</p>
            </div>
            <Switch checked={s.showPhotosInDocs !== false} onCheckedChange={(v) => set({ showPhotosInDocs: v })} />
          </div>
        )}

        {section === 'payment' && (
          <div className="bg-card rounded-xl px-4 py-3">
            <p className="text-muted-foreground text-sm mb-1">Instrucciones de pago (mostradas en la factura)</p>
            <Textarea
              defaultValue={'Transferencia bancaria\nCLABE: 0000 0000 0000 0000 00\nBeneficiario: ' + s.businessName}
              rows={4}
              className="border-0 px-0 text-[15px] focus-visible:ring-0"
            />
          </div>
        )}

        {section === 'referral' && (
          <div className="bg-card rounded-xl p-5 text-center space-y-3">
            <p className="text-lg font-bold">Refiera y gane</p>
            <p className="text-muted-foreground text-[15px]">
              Gana recompensas por cada amigo que se registre en un plan de pago.
            </p>
            <button className="w-full bg-primary text-primary-foreground rounded-xl py-3 text-[17px] font-medium">
              Invitar amigos
            </button>
          </div>
        )}

        {section === 'contact' && (
          <div className="bg-card rounded-xl p-5 space-y-3">
            <p className="text-[15px] text-muted-foreground">
              Escríbenos a <span className="text-primary font-medium">{s.businessEmail}</span> con cualquier pregunta o problema.
            </p>
          </div>
        )}

        {section === 'recurring' && (
          <div className="bg-card rounded-xl p-5">
            <p className="text-center text-muted-foreground text-[15px]">
              Las facturas recurrentes aparecerán aquí. Crea una factura y configura su periodicidad para automatizarla.
            </p>
          </div>
        )}

        {!['business', 'tax', 'numbering', 'notes', 'email', 'region', 'premium', 'template', 'payment', 'referral', 'contact', 'recurring'].includes(section ?? '') && (
          <p className="text-center text-muted-foreground py-16">Sección no disponible en esta demo.</p>
        )}
      </main>
    </div>
  );
}
