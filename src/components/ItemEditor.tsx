import { useEffect, useMemo, useState } from 'react';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { PhotoPicker } from '@/components/ProductPhoto';
import { getPhoto } from '@/lib/photos';
import { formatMoney, ivaOf, lineTotals, splitIva } from '@/lib/store';
import { normText, sameProduct } from '@/lib/importers';
import type { Article, LineItem } from '@/types/models';

export const COMMON_PRESENTATIONS = ['10 ml', '20 ml', '50 ml', '100 ml', '250 ml', '500 ml', '1 L', '5 L', '20 L', '1 kg', '25 kg', 'pieza', 'caja', 'dosis'];

export type ItemSaveOpts = { saveToCatalog: boolean; photo: string | null | undefined };

function num(s: string) {
  const v = parseFloat(s.replace(',', '.'));
  return isNaN(v) ? 0 : v;
}

export default function ItemEditor({
  item,
  articles,
  currency,
  onSave,
  onDelete,
}: {
  item: LineItem;
  articles: Article[];
  currency: string;
  onSave: (item: LineItem, opts: ItemSaveOpts) => void;
  onDelete?: () => void;
}) {
  const [name, setName] = useState(item.name);
  const [presentation, setPresentation] = useState(item.presentation ?? '');
  const [qty, setQty] = useState(String(item.qty || 1));
  const [price, setPrice] = useState(item.rate ? String(item.rate) : '');
  const [dType, setDType] = useState<'pct' | 'amount' | 'final'>(item.discountType ?? 'pct');
  const [dValue, setDValue] = useState(item.discountValue !== undefined ? String(item.discountValue) : '');
  const [ivaRate, setIvaRate] = useState<number>(ivaOf(item));
  const [articleId, setArticleId] = useState(item.articleId);
  const [photo, setPhoto] = useState<string | null>(null);
  const [photoTouched, setPhotoTouched] = useState(false);

  const linked = articles.find((a) => a.id === articleId);
  const [saveToCatalog, setSaveToCatalog] = useState(!item.articleId);

  // cargar la foto del producto del catálogo
  useEffect(() => {
    if (photoTouched) return;
    if (linked?.hasPhoto) getPhoto(linked.id).then((p) => setPhoto(p));
    else setPhoto(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [articleId]);

  // presentaciones que ya existen para este producto en el catálogo
  const sameName = useMemo(() => articles.filter((a) => normText(a.name) === normText(name) && name.trim()), [articles, name]);
  const suggestions = useMemo(() => {
    const own = sameName.map((a) => a.presentation).filter(Boolean) as string[];
    return [...new Set([...own, ...COMMON_PRESENTATIONS])];
  }, [sameName]);

  // al cambiar nombre o presentación: si coincide con un producto del catálogo, usar su precio
  const syncWithCatalog = (n: string, p: string) => {
    const match = articles.find((a) => sameProduct(a, { name: n, presentation: p }));
    if (match && match.id !== articleId) {
      setArticleId(match.id);
      setPrice(String(match.price));
      setIvaRate(ivaOf(match));
      setPhotoTouched(false);
      setSaveToCatalog(false);
    } else if (!match && articleId) {
      setArticleId(undefined);
      setSaveToCatalog(true);
    }
  };

  const draft: LineItem = {
    ...item,
    articleId,
    name: name.trim(),
    presentation: presentation.trim() || undefined,
    qty: num(qty),
    rate: num(price),
    discountType: dType,
    discountValue: dValue.trim() === '' ? undefined : dType === 'final' ? num(dValue) : num(dValue) || undefined,
    ivaRate,
  };
  const t = lineTotals(draft);
  const unitIva = splitIva(t.unitNet, ivaRate);
  const lineIva = splitIva(t.net, ivaRate);
  const changedVsCatalog =
    !!linked && (linked.price !== draft.rate || photoTouched || ivaOf(linked) !== ivaRate);
  const catalogLabel = !linked ? 'Guardar en mi catálogo' : 'Actualizar precio/foto en mi catálogo';
  const showCatalogToggle = !linked || changedVsCatalog;

  return (
    <div className="space-y-3">
      <PhotoPicker
        value={photo}
        onChange={(v) => {
          setPhoto(v);
          setPhotoTouched(true);
          if (linked) setSaveToCatalog(true);
        }}
      />

      <div>
        <label className="text-muted-foreground text-[13px]">Nombre del artículo *</label>
        <Input
          value={name}
          onChange={(e) => setName(e.target.value)}
          onBlur={() => syncWithCatalog(name, presentation)}
          placeholder="Ej. Ivermectina"
          autoFocus={!item.name}
        />
      </div>

      <div>
        <label className="text-muted-foreground text-[13px]">Presentación</label>
        <Input
          value={presentation}
          onChange={(e) => setPresentation(e.target.value)}
          onBlur={() => syncWithCatalog(name, presentation)}
          placeholder="Ej. 500 ml, 1 L, caja"
          list="presentations"
        />
        <datalist id="presentations">
          {suggestions.map((p) => (
            <option key={p} value={p} />
          ))}
        </datalist>
        {sameName.length > 1 && (
          <div className="flex flex-wrap gap-1.5 mt-2">
            {sameName.map((a) => (
              <button
                key={a.id}
                type="button"
                onClick={() => {
                  setPresentation(a.presentation ?? '');
                  syncWithCatalog(name, a.presentation ?? '');
                }}
                className={`text-[13px] rounded-full px-2.5 py-1 border ${a.id === articleId ? 'bg-primary text-primary-foreground border-primary' : 'border-border'}`}
              >
                {a.presentation || 'sin presentación'} · {formatMoney(a.price, currency)}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="flex gap-2">
        <div className="w-24">
          <label className="text-muted-foreground text-[13px]">Cantidad</label>
          <Input value={qty} onChange={(e) => setQty(e.target.value)} type="number" inputMode="decimal" className="text-right" />
        </div>
        <div className="flex-1">
          <label className="text-muted-foreground text-[13px]">Precio unitario *</label>
          <Input value={price} onChange={(e) => setPrice(e.target.value)} type="number" inputMode="decimal" placeholder="0.00" className="text-right" />
        </div>
      </div>

      <div>
        <label className="text-muted-foreground text-[13px]">Descuento</label>
        <div className="flex gap-2">
          <div className="flex rounded-lg border border-border overflow-hidden shrink-0">
            {(
              [
                ['pct', '%', 'Descuento en porcentaje'],
                ['amount', '$', 'Descuento en pesos (tarifa plana)'],
                ['final', 'Precio final', 'Fijar precio final por unidad'],
              ] as const
            ).map(([k, l, aria]) => (
              <button
                key={k}
                type="button"
                onClick={() => {
                  if (k === dType) return;
                  // al pasar a "precio final", proponer el precio actual con descuento aplicado
                  if (k === 'final') setDValue(t.discount > 0 ? String(+t.unitNet.toFixed(2)) : '');
                  else setDValue('');
                  setDType(k);
                }}
                className={`px-3 text-[15px] font-semibold whitespace-nowrap ${dType === k ? 'bg-primary text-primary-foreground' : 'bg-card'}`}
                aria-label={aria}
              >
                {l}
              </button>
            ))}
          </div>
          <Input
            value={dValue}
            onChange={(e) => setDValue(e.target.value)}
            type="number"
            inputMode="decimal"
            placeholder={dType === 'pct' ? 'Ej. 10 (%)' : dType === 'amount' ? 'Ej. 400 (pesos)' : 'Ej. 1600'}
            className="text-right"
          />
        </div>
        <p className="text-muted-foreground text-[12px] mt-1">
          {dType === 'pct'
            ? 'Porcentaje sobre el importe de esta línea'
            : dType === 'amount'
              ? 'Pesos a descontar de esta línea. Ej. $2,000 − $400 = $1,600'
              : 'Escribe el precio al que lo vendes (por unidad, con IVA). La app calcula el descuento.'}
        </p>
      </div>

      <div>
        <label className="text-muted-foreground text-[13px]">IVA del producto</label>
        <div className="flex rounded-lg border border-border overflow-hidden">
          {(
            [
              [16, 'IVA 16%'],
              [0, 'Tasa 0%'],
            ] as const
          ).map(([r, l]) => (
            <button
              key={r}
              type="button"
              onClick={() => setIvaRate(r)}
              className={`flex-1 py-2 text-[15px] font-semibold ${ivaRate === r ? (r === 0 ? 'bg-amber-500 text-white' : 'bg-primary text-primary-foreground') : 'bg-card'}`}
            >
              {l}
            </button>
          ))}
        </div>
        <p className="text-muted-foreground text-[12px] mt-1">
          {ivaRate === 0 ? 'Producto tasa 0% (ej. medicamentos veterinarios, alimento): no lleva IVA.' : 'El precio ya incluye IVA; se desglosa dividiendo entre 1.16.'}
        </p>
      </div>

      <div className="rounded-xl bg-muted/60 px-3 py-2 text-[15px] space-y-0.5">
        <div className="flex justify-between">
          <span className="text-muted-foreground">
            {draft.qty} × {formatMoney(draft.rate, currency)}
          </span>
          <span>{formatMoney(t.gross, currency)}</span>
        </div>
        {t.discount > 0 && (
          <div className="flex justify-between text-red-600">
            <span>
              Descuento{dType === 'pct' ? ` ${draft.discountValue}%` : ''}
              {dType === 'final' && draft.qty > 0 ? ` (${formatMoney(t.discount / draft.qty, currency)} c/u)` : ''}
            </span>
            <span>-{formatMoney(t.discount, currency)}</span>
          </div>
        )}
        <div className="flex justify-between font-bold">
          <span>Importe</span>
          <span>{formatMoney(t.net, currency)}</span>
        </div>
      </div>

      <div className={`rounded-xl border px-3 py-2 text-[14px] space-y-0.5 ${ivaRate === 0 ? 'border-amber-300 bg-amber-50' : 'border-border'}`}>
        <p className="font-semibold text-[13px] mb-1">🧮 Calculadora de IVA</p>
        {ivaRate === 0 ? (
          <>
            <div className="flex justify-between">
              <span>Precio por unidad</span>
              <span>{formatMoney(t.unitNet, currency)}</span>
            </div>
            <p className="text-amber-700 font-medium">Tasa 0% — este producto no lleva IVA</p>
          </>
        ) : (
          <>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Precio c/u con IVA</span>
              <span>{formatMoney(t.unitNet, currency)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Sin IVA (÷ 1.16)</span>
              <span>{formatMoney(unitIva.base, currency)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">IVA 16% c/u</span>
              <span>{formatMoney(unitIva.iva, currency)}</span>
            </div>
            {draft.qty !== 1 && (
              <div className="flex justify-between border-t border-border pt-1 mt-1">
                <span className="text-muted-foreground">Línea: base {formatMoney(lineIva.base, currency)}</span>
                <span>IVA {formatMoney(lineIva.iva, currency)}</span>
              </div>
            )}
          </>
        )}
      </div>

      {showCatalogToggle && (
        <label className="flex items-center justify-between gap-3 rounded-xl border border-border px-3 py-2.5">
          <span className="text-[15px]">
            {catalogLabel}
            <span className="block text-muted-foreground text-[12px]">
              {linked ? 'Se usará la próxima vez' : 'Para elegirlo rápido en tus siguientes facturas'}
            </span>
          </span>
          <Switch checked={saveToCatalog} onCheckedChange={setSaveToCatalog} />
        </label>
      )}

      <button
        disabled={!draft.name}
        onClick={() => onSave(draft, { saveToCatalog: showCatalogToggle && saveToCatalog, photo: photoTouched ? photo : undefined })}
        className="w-full bg-primary text-primary-foreground rounded-xl py-3 text-[17px] font-medium disabled:opacity-50"
      >
        Listo
      </button>
      {onDelete && (
        <button onClick={onDelete} className="w-full text-red-600 py-1.5 text-[15px]">
          Quitar artículo
        </button>
      )}
    </div>
  );
}
