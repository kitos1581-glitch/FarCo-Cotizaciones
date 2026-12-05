import type { Ref } from 'react';
import { discountLabel, docTotals, formatMoney, ivaBreakdown, ivaOf, lineTotals } from '@/lib/store';
import { TasaCeroBadge } from '@/components/TasaCeroBadge';
import { addressLines } from '@/lib/address';
import { usePhoto } from '@/lib/photos';
import type { Client, Document, LineItem, Settings } from '@/types/models';

function PreviewLine({ it, cur, showPhoto }: { it: LineItem; cur: string; showPhoto: boolean }) {
  const photo = usePhoto(it.articleId, showPhoto);
  const lt = lineTotals(it);
  return (
    <div className="grid grid-cols-[1fr_auto_auto_auto] gap-x-3 px-2 py-2 items-start">
      <span className="min-w-0 flex gap-2">
        {photo && <img src={photo} alt="" className="h-10 w-10 rounded object-cover shrink-0" />}
        <span className="min-w-0 break-words">
          {it.name}
          {ivaOf(it) === 0 && <TasaCeroBadge />}
          {it.presentation && <span className="block text-neutral-500 text-[12px]">{it.presentation}</span>}
          {lt.discount > 0 && <span className="block text-red-600 text-[12px]">Descuento {discountLabel(it, cur)}</span>}
        </span>
      </span>
      <span className="text-right">{formatMoney(it.rate, cur)}</span>
      <span className="text-right">{it.qty}</span>
      <span className="text-right">
        {lt.discount > 0 && <span className="block text-neutral-400 line-through text-[12px]">{formatMoney(lt.gross, cur)}</span>}
        {formatMoney(lt.net, cur)}
      </span>
    </div>
  );
}

export const BRAND_COLORS = ['#1d4ed8', '#0f766e', '#15803d', '#b91c1c', '#c2410c', '#7c3aed', '#be185d', '#111827'];

const LOGO_H = { sm: 48, md: 72, lg: 104 } as const;

export default function DocumentPreview({
  doc,
  settings,
  client,
  ref,
}: {
  doc: Document;
  settings: Settings;
  client?: Client;
  ref?: Ref<HTMLDivElement>;
}) {
  const t = docTotals(doc);
  const cur = settings.currency;
  const color = settings.brandColor || '#1d4ed8';
  const isEstimate = doc.kind === 'estimate';
  const fmtDate = (d: string) => new Date(d + 'T12:00:00').toLocaleDateString('es-MX', { day: 'numeric', month: 'short', year: 'numeric' });

  return (
    <div ref={ref} className="print-area bg-white text-neutral-900 rounded-xl p-5 min-h-[60vh] text-[14px] shadow-sm">
      <div className="h-1.5 -mx-5 -mt-5 mb-5 rounded-t-xl" style={{ background: color }} />
      <div className="flex justify-between gap-4">
        <div className="min-w-0">
          {settings.logo && (
            <img
              src={settings.logo}
              alt="Logo"
              style={{ height: LOGO_H[settings.logoSize ?? 'md'], maxWidth: 220 }}
              className="object-contain object-left mb-3"
            />
          )}
          <p className="font-bold text-[17px]">{settings.businessName}</p>
          {settings.businessRfc && <p className="text-neutral-500">RFC {settings.businessRfc}</p>}
          {addressLines({
            street: settings.businessAddress,
            colonia: settings.businessColonia,
            zip: settings.businessZip,
            city: settings.businessCity,
            state: settings.businessState,
          }).map((l, i) => (
            <p key={i} className="text-neutral-500 whitespace-pre-line">{l}</p>
          ))}
          <p className="text-neutral-500">{settings.businessPhone}</p>
          <p className="text-neutral-500 break-all">{settings.businessEmail}</p>
        </div>
        <div className="text-right shrink-0">
          <p className="font-extrabold uppercase text-[18px] tracking-wide" style={{ color }}>
            {isEstimate ? 'Presupuesto' : 'Factura'}
          </p>
          <p className="mt-0.5 font-medium">{doc.number}</p>
          <p className="font-semibold uppercase text-[11px] text-neutral-500 mt-3">Fecha</p>
          <p>{fmtDate(doc.issueDate)}</p>
          {doc.dueDate && (
            <>
              <p className="font-semibold uppercase text-[11px] text-neutral-500 mt-2">Vence</p>
              <p>{fmtDate(doc.dueDate)}</p>
            </>
          )}
        </div>
      </div>

      <div className="mt-5">
        <p className="font-semibold uppercase text-[11px] text-neutral-500">{isEstimate ? 'Preparado para' : 'Facturar a'}</p>
        <p className="font-semibold text-[15px]">{doc.clientName || '—'}</p>
        {client?.rfc && <p className="text-neutral-500">RFC {client.rfc}</p>}
        {client &&
          addressLines({ street: client.address, colonia: client.colonia, zip: client.zip, city: client.city, state: client.state }).map((l, i) => (
            <p key={i} className="text-neutral-500">{l}</p>
          ))}
        {client?.phone && <p className="text-neutral-500">{client.phone}</p>}
        {client?.email && <p className="text-neutral-500">{client.email}</p>}
      </div>

      <div className="mt-5 grid grid-cols-[1fr_auto_auto_auto] gap-x-3 text-[11px] font-semibold uppercase text-white px-2 py-1.5 rounded" style={{ background: color }}>
        <span>Descripción</span>
        <span className="text-right">Precio</span>
        <span className="text-right">Cant.</span>
        <span className="text-right">Importe</span>
      </div>
      <div className="divide-y divide-neutral-200">
        {doc.items.map((it) => (
          <PreviewLine key={it.id} it={it} cur={cur} showPhoto={settings.showPhotosInDocs !== false} />
        ))}
      </div>

      <div className="mt-4 ml-auto w-56 space-y-1">
        <div className="flex justify-between"><span className="text-neutral-500">Subtotal</span><span>{formatMoney(t.subtotal, cur)}</span></div>
        {doc.discountPct > 0 && (
          <div className="flex justify-between"><span className="text-neutral-500">Descuento ({doc.discountPct}%)</span><span>-{formatMoney(t.discount, cur)}</span></div>
        )}
        {doc.taxes.length === 0 &&
          doc.items.length > 0 &&
          ivaBreakdown(doc).map((r) =>
            r.rate === 0 ? (
              <div key={r.rate} className="flex justify-between text-[12px]">
                <span className="text-neutral-500">Tasa 0%</span>
                <span>{formatMoney(r.total, cur)}</span>
              </div>
            ) : (
              <div key={r.rate} className="text-[12px]">
                <div className="flex justify-between"><span className="text-neutral-500">Base {r.rate}%</span><span>{formatMoney(r.base, cur)}</span></div>
                <div className="flex justify-between"><span className="text-neutral-500">IVA {r.rate}% incluido</span><span>{formatMoney(r.iva, cur)}</span></div>
              </div>
            )
          )}
        {doc.taxes.map((x) => (
          <div key={x.id} className="flex justify-between">
            <span className="text-neutral-500">{x.name} ({x.rate}%)</span>
            <span>{formatMoney((t.taxable * x.rate) / 100, cur)}</span>
          </div>
        ))}
        <div className="flex justify-between font-bold text-white px-2 py-1.5 rounded mt-1" style={{ background: color }}>
          <span>TOTAL</span>
          <span>{formatMoney(t.total, cur)}</span>
        </div>
        {!isEstimate && t.paid > 0 && (
          <>
            <div className="flex justify-between"><span className="text-neutral-500">Pagado</span><span>-{formatMoney(t.paid, cur)}</span></div>
            <div className="flex justify-between font-bold"><span>Saldo pendiente</span><span>{formatMoney(t.balance, cur)}</span></div>
          </>
        )}
      </div>

      {doc.notes && (
        <div className="mt-8">
          <p className="font-semibold uppercase text-[11px] text-neutral-500">Notas</p>
          <p className="mt-1 whitespace-pre-line">{doc.notes}</p>
        </div>
      )}
    </div>
  );
}
