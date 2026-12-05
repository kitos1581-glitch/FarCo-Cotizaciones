import { useEffect, useMemo, useRef, useState } from 'react';
import ShareButtons from '@/components/ShareButtons';
import { useNavigate, useLocation } from 'react-router';
import { ChevronRight, Plus, Send, History as HistoryIcon } from 'lucide-react';
import { Switch } from '@/components/ui/switch';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { useAppState } from '@/hooks/useAppState';
import { discountLabel, docTotals, formatMoney, ivaBreakdown, ivaOf, lineTotals, uid } from '@/lib/store';
import { TasaCeroBadge } from '@/components/TasaCeroBadge';
import { articleLabel, normPhone, normText, sameProduct, upsertArticle } from '@/lib/importers';
import { estimateToInvoice } from '@/lib/convert';
import { deletePhoto, savePhoto } from '@/lib/photos';
import ItemEditor, { type ItemSaveOpts } from '@/components/ItemEditor';
import { ProductThumb } from '@/components/ProductPhoto';
import { ClientForm } from '@/pages/ClientsPage';
import { toast } from 'sonner';
import { Search } from 'lucide-react';
import DocumentPreview from '@/components/DocumentPreview';
import type { Document, LineItem, PaymentRecord } from '@/types/models';

export default function DocumentEditorPage({ docId, kind }: { docId?: string; kind: 'invoice' | 'estimate' }) {
  const navigate = useNavigate();
  const location = useLocation();
  const [state, update] = useAppState();
  const [tab, setTab] = useState(0);
  const [doc, setDoc] = useState<Document | null>(null);
  const [pickerOpen, setPickerOpen] = useState<'client' | 'article' | 'newClient' | null>(null);
  const [pickerQuery, setPickerQuery] = useState('');
  const [editingItem, setEditingItem] = useState<LineItem | null>(null);
  const previewRef = useRef<HTMLDivElement>(null);
  const [discountOpen, setDiscountOpen] = useState(false);
  const [taxOpen, setTaxOpen] = useState(false);
  const [paymentOpen, setPaymentOpen] = useState(false);
  const [newTaxName, setNewTaxName] = useState('IVA');
  const [newTaxRate, setNewTaxRate] = useState('16');
  const [payAmount, setPayAmount] = useState('');

  useEffect(() => {
    if (docId) {
      const found = state.documents.find((d) => d.id === docId);
      if (found) {
        setDoc(JSON.parse(JSON.stringify(found)));
        return;
      }
    }
    const k = (location.state as { kind?: string } | null)?.kind === 'estimate' ? 'estimate' : kind;
    const s = state.settings;
    const number =
      k === 'estimate'
        ? String(s.nextEstimateNumber)
        : `${s.invoicePrefix}${String(s.nextInvoiceNumber).padStart(4, '0')}`;
    const today = new Date().toISOString().slice(0, 10);
    setDoc({
      id: 'new-' + uid(),
      kind: k,
      number,
      clientName: '',
      issueDate: today,
      items: [],
      discountPct: 0,
      taxes: [],
      requestDeposit: false,
      depositPct: 0,
      notes: s.defaultNotes,
      requestSignature: s.requestSignatureDefault,
      payments: [],
      status: k === 'estimate' ? 'open' : 'open',
      createdAt: new Date().toISOString(),
      history: [],
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [docId]);

  const totals = useMemo(() => (doc ? docTotals(doc) : null), [doc]);

  if (!doc) return null;

  const isEstimate = doc.kind === 'estimate';
  const title = isEstimate ? 'Presupuesto' : 'Factura';

  const mutate = (fn: (d: Document) => Document) => setDoc((d) => (d ? fn(d) : d));

  const save = (input: Document) => {
    update((s) => {
      // 1) Productos del catálogo usados en este documento suman uso (para mostrarlos primero).
      //    Los artículos nuevos solo se guardan en el catálogo si se eligió "Guardar en mi catálogo".
      const isNew = !s.documents.some((d) => d.id === input.id);
      const articles = [...s.articles];
      const today = new Date().toISOString().slice(0, 10);
      const items = input.items.map((it) => {
        if (!it.name.trim()) return it;
        let idx = it.articleId ? articles.findIndex((a) => a.id === it.articleId && sameProduct(a, it)) : -1;
        if (idx < 0) idx = articles.findIndex((a) => sameProduct(a, it));
        if (idx < 0) return { ...it, articleId: undefined };
        if (isNew) articles[idx] = { ...articles[idx], timesUsed: (articles[idx].timesUsed ?? 0) + 1, lastUsed: today };
        return { ...it, articleId: articles[idx].id };
      });
      const next = { ...input, items };

      // 2) Cliente: si se escribió un nombre sin elegirlo de la lista, se da de alta.
      const clients = [...s.clients];
      if (!next.clientId && next.clientName.trim()) {
        const found = clients.find((c) => normText(c.name) === normText(next.clientName));
        if (found) next.clientId = found.id;
        else {
          const c = { id: uid(), name: next.clientName.trim(), createdAt: new Date().toISOString() };
          clients.push(c);
          next.clientId = c.id;
        }
      }

      const idx = s.documents.findIndex((d) => d.id === next.id);
      const exists = idx >= 0;
      const docs = exists ? s.documents.map((d) => (d.id === next.id ? next : d)) : [...s.documents, next];
      const settings = { ...s.settings };
      if (!exists && next.kind === 'invoice') settings.nextInvoiceNumber += 1;
      if (!exists && next.kind === 'estimate') settings.nextEstimateNumber += 1;
      return { ...s, documents: docs, settings, articles, clients };
    });
  };

  const handleSend = () => {
    if (!doc.clientName || doc.items.length === 0) {
      alert('Agrega un cliente y al menos un artículo antes de enviar.');
      return;
    }
    save(doc);
    setTab(1); // ir a la vista previa con los botones de WhatsApp
    window.scrollTo(0, 0);
    toast.success(isEstimate ? 'Presupuesto guardado' : 'Factura guardada');
  };

  const recordPayment = () => {
    const amt = parseFloat(payAmount);
    if (!amt || amt <= 0) return;
    const rec: PaymentRecord = { id: uid(), date: new Date().toISOString().slice(0, 10), amount: amt };
    const paid = totals!.paid + amt;
    const fullyPaid = paid >= totals!.total - 0.005;
    mutate((d) => ({
      ...d,
      payments: [...d.payments, rec],
      status: fullyPaid ? 'paid' : d.status,
      paidDate: fullyPaid ? rec.date : d.paidDate,
      history: [
        ...d.history,
        { id: uid(), date: rec.date, action: fullyPaid ? 'Factura pagada' : `Pago parcial de ${formatMoney(amt, state.settings.currency)}` },
      ],
    }));
    setPayAmount('');
    setPaymentOpen(false);
  };

  const convertToInvoice = () => {
    if (!doc.clientName || doc.items.length === 0) {
      alert('El presupuesto necesita cliente y al menos un artículo.');
      return;
    }
    if (!doc.invoiceId && !confirm(`¿El cliente aceptó el presupuesto ${doc.number}? Se generará la factura con los mismos artículos, precios y descuentos.`)) return;
    save(doc); // guardar cambios recientes del presupuesto antes de convertir
    let result = { invoiceId: '', created: false };
    update((st) => {
      const est = st.documents.find((d) => d.id === doc.id) ?? doc;
      const r = estimateToInvoice(st, est);
      result = r;
      return r.state;
    });
    if (result.created) toast.success('Factura generada desde el presupuesto');
    navigate(`/doc/${result.invoiceId}`);
  };

  /** Abre el editor de artículo: desde el catálogo (articleId) o uno nuevo con nombre. */
  const addItem = (articleId?: string, customName = '') => {
    const art = state.articles.find((a) => a.id === articleId);
    setEditingItem({
      id: uid(),
      articleId: art?.id,
      name: art?.name ?? customName,
      presentation: art?.presentation,
      rate: art?.price ?? 0,
      ivaRate: art?.ivaRate,
      qty: 1,
    });
    setPickerOpen(null);
    setPickerQuery('');
  };

  const saveItem = async (item: LineItem, opts: ItemSaveOpts) => {
    let finalItem = item;
    if (opts.saveToCatalog) {
      let res = { id: '', created: false };
      update((s) => {
        const prev = s.articles.find((a) => a.id === item.articleId);
        const r = upsertArticle(
          s.articles,
          {
            ...(prev ?? {}),
            name: item.name,
            presentation: item.presentation,
            price: item.rate,
            ivaRate: ivaOf(item),
            hasPhoto: opts.photo === undefined ? prev?.hasPhoto : !!opts.photo,
          },
          item.articleId
        );
        res = r;
        return { ...s, articles: r.list };
      });
      finalItem = { ...item, articleId: res.id };
      if (opts.photo) await savePhoto(res.id, opts.photo);
      else if (opts.photo === null) await deletePhoto(res.id);
      toast.success(res.created ? `“${articleLabel(item)}” guardado en tu catálogo` : 'Catálogo actualizado');
    }
    mutate((d) => {
      const exists = d.items.some((x) => x.id === finalItem.id);
      return { ...d, items: exists ? d.items.map((x) => (x.id === finalItem.id ? finalItem : x)) : [...d.items, finalItem] };
    });
    setEditingItem(null);
  };

  const pq = normText(pickerQuery);
  const pickerClients = state.clients
    .filter((c) => !pq || normText(c.name).includes(pq) || (normPhone(pickerQuery).length >= 3 && !/[a-z]/i.test(pickerQuery) && normPhone(c.phone).includes(normPhone(pickerQuery))))
    .sort((a, b) => a.name.localeCompare(b.name, 'es'))
    .slice(0, 100);
  const pickerArticles = state.articles
    .filter((a) => !pq || normText(`${a.name} ${a.presentation ?? ''} ${a.sku ?? ''}`).includes(pq))
    .sort((a, b) => (b.timesUsed ?? 0) - (a.timesUsed ?? 0) || a.name.localeCompare(b.name, 'es') || (a.presentation ?? '').localeCompare(b.presentation ?? '', 'es', { numeric: true }))
    .slice(0, 100);
  const selectedClient = state.clients.find((c) => c.id === doc.clientId);

  return (
    <div className="pb-40">
      {/* Header */}
      <header className="sticky top-0 z-30 bg-primary text-primary-foreground">
        <div className="max-w-lg mx-auto">
          <div className="flex items-center justify-between h-14 px-2">
            <button onClick={() => navigate(-1)} className="h-11 w-11 flex items-center justify-center rounded-full active:bg-white/10" aria-label="Atrás">
              <ChevronRight className="h-7 w-7 rotate-180" />
            </button>
            <h1 className="text-lg font-semibold">{title}</h1>
            <button className="h-11 w-11 flex items-center justify-center rounded-full active:bg-white/10" aria-label="Más opciones">
              <span className="flex flex-col gap-1">
                <span className="h-1 w-1 rounded-full bg-white" />
                <span className="h-1 w-1 rounded-full bg-white" />
                <span className="h-1 w-1 rounded-full bg-white" />
              </span>
            </button>
          </div>
          <div className="flex relative">
            {['Editar', 'Vista previa', 'Historial'].map((t, i) => (
              <button
                key={t}
                onClick={() => setTab(i)}
                className={`flex-1 pb-3 pt-1 text-[17px] relative ${tab === i ? 'font-semibold' : 'opacity-80'}`}
              >
                {t}
                {tab === i && <span className="absolute bottom-0 left-6 right-6 h-1 rounded-t-full bg-white" />}
              </button>
            ))}
          </div>
        </div>
      </header>

      <main className="max-w-lg mx-auto px-3 mt-3 space-y-3">
        {tab === 0 && (
          <>
            {/* Number + date */}
            <div className="bg-card rounded-xl divide-y divide-border">
              <button
                onClick={() => setDiscountOpen(true)}
                className="w-full px-4 py-3.5 flex items-center justify-between text-left active:bg-muted"
              >
                <div>
                  <p className="text-[17px]">{doc.number || 'Sin número'}</p>
                  <p className="text-muted-foreground text-[15px]">{doc.issueDate.split('-').reverse().join('/')}</p>
                </div>
                <ChevronRight className="h-5 w-5 text-muted-foreground" />
              </button>
            </div>

            {/* Business */}
            <button
              onClick={() => navigate('/settings/business')}
              className="w-full bg-card rounded-xl px-4 py-3.5 text-left flex items-center justify-between active:bg-muted"
            >
              {state.settings.logo && <img src={state.settings.logo} alt="" className="h-12 w-12 object-contain rounded mr-3 shrink-0" />}
              <div className="flex-1 min-w-0">
                <p className="text-[17px]">Mi negocio</p>
                <p className="text-muted-foreground text-[15px]">{state.settings.businessName}</p>
                <p className="text-muted-foreground text-[15px]">{state.settings.businessPhone}</p>
              </div>
              <ChevronRight className="h-5 w-5 text-muted-foreground" />
            </button>

            {/* Client */}
            <button
              onClick={() => setPickerOpen('client')}
              className="w-full bg-card rounded-xl px-4 py-3.5 text-left flex items-center justify-between active:bg-muted"
            >
              {doc.clientName ? (
                <div>
                  <p className="text-primary text-[17px]">{doc.clientName}</p>
                  {selectedClient?.phone && <p className="text-muted-foreground text-[15px]">{selectedClient.phone}</p>}
                  {selectedClient?.rfc && <p className="text-muted-foreground text-[15px]">RFC {selectedClient.rfc}</p>}
                </div>
              ) : (
                <p className="text-primary text-[17px] font-medium">Agregar cliente</p>
              )}
              <ChevronRight className="h-5 w-5 text-muted-foreground" />
            </button>

            {/* Items */}
            <div className="bg-card rounded-xl divide-y divide-border overflow-hidden">
              <button
                onClick={() => setPickerOpen('article')}
                className="w-full px-4 py-3.5 text-left text-primary text-[17px] font-medium flex items-center justify-between active:bg-muted"
              >
                Añadir artículo
                <Plus className="h-6 w-6 text-primary" />
              </button>
              {doc.items.map((it) => {
                const lt = lineTotals(it);
                const cur = state.settings.currency;
                return (
                  <button
                    key={it.id}
                    onClick={() => setEditingItem(it)}
                    className="w-full px-4 py-3 flex items-center gap-3 text-left active:bg-muted"
                  >
                    <ProductThumb articleId={state.articles.find((a) => a.id === it.articleId)?.hasPhoto ? it.articleId : undefined} />
                    <div className="flex-1 min-w-0">
                      <p className="text-[17px] truncate">
                        {it.name || 'Sin nombre'}
                        {ivaOf(it) === 0 && <TasaCeroBadge />}
                      </p>
                      {it.presentation && <p className="text-muted-foreground text-[14px] truncate">{it.presentation}</p>}
                      <p className="text-muted-foreground text-[14px]">
                        {it.qty} × {formatMoney(it.rate, cur)}
                        {lt.discount > 0 && <span className="text-red-600"> · desc. {discountLabel(it, cur)}</span>}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-[17px]">{formatMoney(lt.net, cur)}</p>
                      {lt.discount > 0 && <p className="text-muted-foreground text-[13px] line-through">{formatMoney(lt.gross, cur)}</p>}
                    </div>
                  </button>
                );
              })}
              <div className="px-4 py-3.5 flex items-center justify-between">
                <p className="text-[17px] font-bold">Subtotal</p>
                <p className="text-[17px]">{formatMoney(totals!.subtotal, state.settings.currency)}</p>
              </div>
            </div>

            {/* Discount / taxes / total */}
            <div className="bg-card rounded-xl divide-y divide-border overflow-hidden">
              <button
                onClick={() => setDiscountOpen(true)}
                className="w-full px-4 py-3.5 flex items-center justify-between text-left active:bg-muted"
              >
                <p className="text-muted-foreground text-[17px]">Agregar descuento{doc.discountPct > 0 ? ` (${doc.discountPct}%)` : ''}</p>
                <Plus className="h-6 w-6 text-muted-foreground" />
              </button>
              <button
                onClick={() => setTaxOpen(true)}
                className="w-full px-4 py-3.5 flex items-center justify-between text-left active:bg-muted"
              >
                <p className="text-muted-foreground text-[17px]">
                  Agregar impuestos{doc.taxes.length > 0 ? ` (${doc.taxes.map((t) => t.name).join(', ')})` : ''}
                </p>
                <Plus className="h-6 w-6 text-muted-foreground" />
              </button>
              {doc.taxes.length === 0 && doc.items.length > 0 &&
                ivaBreakdown(doc).map((r) => (
                  <div key={r.rate} className="px-4 py-2 text-[15px] text-muted-foreground">
                    {r.rate === 0 ? (
                      <div className="flex justify-between">
                        <span>Productos tasa 0% (sin IVA)</span>
                        <span>{formatMoney(r.total, state.settings.currency)}</span>
                      </div>
                    ) : (
                      <>
                        <div className="flex justify-between">
                          <span>Base {r.rate}% (÷ {1 + r.rate / 100})</span>
                          <span>{formatMoney(r.base, state.settings.currency)}</span>
                        </div>
                        <div className="flex justify-between">
                          <span>IVA {r.rate}% incluido</span>
                          <span>{formatMoney(r.iva, state.settings.currency)}</span>
                        </div>
                      </>
                    )}
                  </div>
                ))}
              <div className="px-4 py-3.5 flex items-center justify-between">
                <p className="text-[17px]">Total</p>
                <p className="text-[17px]">{formatMoney(totals!.total, state.settings.currency)}</p>
              </div>
              <div className="px-4 py-3.5 flex items-center justify-between bg-muted/40">
                <p className="text-[17px] font-bold">Saldo pendiente</p>
                <p className="text-[17px] font-bold">{formatMoney(totals!.balance, state.settings.currency)}</p>
              </div>
            </div>

            {/* Deposit */}
            <div className="bg-card rounded-xl px-4 py-3.5 flex items-center justify-between">
              <p className="text-[17px] font-semibold">Solicitar depósito</p>
              <Switch checked={doc.requestDeposit} onCheckedChange={(v) => mutate((d) => ({ ...d, requestDeposit: v }))} />
            </div>

            {/* Photo / notes */}
            <div className="bg-card rounded-xl divide-y divide-border">
              <div className="px-4 py-3.5 flex items-center justify-between">
                <p className="text-muted-foreground text-[17px]">Añadir foto</p>
                <Plus className="h-6 w-6 text-muted-foreground" />
              </div>
              <div className="px-4 py-3.5">
                <p className="text-[17px] font-semibold mb-1">Notas</p>
                <Textarea
                  value={doc.notes}
                  onChange={(e) => mutate((d) => ({ ...d, notes: e.target.value }))}
                  placeholder="Notas para el cliente"
                  className="border-0 px-0 focus-visible:ring-0 text-[15px]"
                  rows={2}
                />
              </div>
            </div>

            {/* Signature */}
            <div className="bg-card rounded-xl px-4 py-3.5 flex items-center justify-between">
              <p className="text-muted-foreground text-[17px]">Firma</p>
              <Plus className="h-6 w-6 text-muted-foreground" />
            </div>
            <div className="bg-card rounded-xl px-4 py-3.5 flex items-center justify-between">
              <p className="text-[17px]">Solicitar firma del cliente</p>
              <Switch checked={doc.requestSignature} onCheckedChange={(v) => mutate((d) => ({ ...d, requestSignature: v }))} />
            </div>

            {!isEstimate && doc.status !== 'paid' && (
              <button
                onClick={() => setPaymentOpen(true)}
                className="w-full bg-card rounded-xl px-4 py-3.5 text-left text-primary text-[17px] font-medium active:bg-muted"
              >
                Registrar pago
              </button>
            )}

            {isEstimate && <EstimateAcceptBox doc={doc} onConvert={convertToInvoice} />}
            {!isEstimate && doc.sourceEstimateId && (
              <button
                onClick={() => navigate(`/doc/${doc.sourceEstimateId}`)}
                className="w-full text-muted-foreground text-[15px] py-2"
              >
                Generada desde un presupuesto · ver presupuesto →
              </button>
            )}
          </>
        )}

        {tab === 1 && (
          <div className="space-y-3">
            <DocumentPreview ref={previewRef} doc={doc} settings={state.settings} client={selectedClient} />
            <ShareButtons
              doc={doc}
              settings={state.settings}
              client={selectedClient}
              targetRef={previewRef}
              beforeSend={() => {
                if (!doc.clientName || doc.items.length === 0) {
                  alert('Agrega un cliente y al menos un artículo antes de enviar.');
                  return false;
                }
                save(doc);
                return true;
              }}
            />
            {isEstimate && <EstimateAcceptBox doc={doc} onConvert={convertToInvoice} />}
            {!state.settings.logo && (
              <button onClick={() => navigate('/settings/business')} className="w-full text-primary text-[15px] py-2 no-print">
                + Agregar el logo de tu negocio
              </button>
            )}
          </div>
        )}

        {tab === 2 && (
          <div className="py-16 flex flex-col items-center text-center px-8">
            <div className="h-20 w-20 rounded-full bg-primary flex items-center justify-center mb-6">
              <HistoryIcon className="h-10 w-10 text-primary-foreground" />
            </div>
            <h2 className="text-xl font-bold mb-2">Su historial de estimaciones aparecerá aquí</h2>
            <p className="text-muted-foreground text-[16px]">
              Guardar manualmente o enviar un presupuesto para guardar una versión
            </p>
          </div>
        )}
      </main>

      {/* Send FAB */}
      {tab !== 1 && <button
        onClick={handleSend}
        className="fixed z-40 bottom-6 right-4 md:right-[max(1rem,calc(50%-20rem))] h-14 px-6 rounded-full bg-primary text-primary-foreground shadow-lg shadow-primary/40 flex items-center gap-2 active:scale-95 transition-transform"
      >
        <Send className="h-5 w-5" />
        <span className="text-[17px] font-medium">Guardar y enviar</span>
      </button>}

      {/* Client picker */}
      <Dialog
        open={pickerOpen === 'client'}
        onOpenChange={() => {
          setPickerOpen(null);
          setPickerQuery('');
        }}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Seleccionar cliente</DialogTitle>
          </DialogHeader>
          <div className="relative">
            <Search className="h-5 w-5 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <Input value={pickerQuery} onChange={(e) => setPickerQuery(e.target.value)} placeholder="Buscar nombre o teléfono" className="pl-10" />
          </div>
          <div className="max-h-80 overflow-y-auto divide-y divide-border">
            <button
              onClick={() => setPickerOpen('newClient')}
              className="w-full text-left px-2 py-3 text-primary font-medium"
            >
              + Nuevo cliente{pickerQuery.trim() ? ` “${pickerQuery.trim()}”` : ''}
            </button>
            {pickerClients.map((c) => (
              <button
                key={c.id}
                onClick={() => {
                  mutate((d) => ({ ...d, clientId: c.id, clientName: c.name }));
                  setPickerOpen(null);
                  setPickerQuery('');
                }}
                className="w-full text-left px-2 py-3 active:bg-muted"
              >
                <p className="text-[17px]">{c.name}</p>
                {c.phone && <p className="text-muted-foreground text-sm">{c.phone}</p>}
              </button>
            ))}
            {state.clients.length === 0 && (
              <button onClick={() => navigate('/clients')} className="w-full text-left px-2 py-3 text-muted-foreground text-[15px]">
                Importar clientes desde tus contactos →
              </button>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Nuevo cliente sin salir de la factura */}
      <Dialog
        open={pickerOpen === 'newClient'}
        onOpenChange={() => {
          setPickerOpen(null);
          setPickerQuery('');
        }}
      >
        <DialogContent className="max-w-md max-h-[90dvh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Nuevo cliente</DialogTitle>
          </DialogHeader>
          {pickerOpen === 'newClient' && (
            <ClientForm
              initial={{ name: pickerQuery.trim() }}
              onSave={(draft) => {
                const c = { ...draft, id: uid(), createdAt: new Date().toISOString() };
                update((s) => ({ ...s, clients: [...s.clients, c] }));
                mutate((d) => ({ ...d, clientId: c.id, clientName: c.name }));
                setPickerOpen(null);
                setPickerQuery('');
                toast.success('Cliente guardado');
              }}
            />
          )}
        </DialogContent>
      </Dialog>

      {/* Editor de artículo: nombre, presentación, cantidad, precio, descuento, foto, guardar en catálogo */}
      <Dialog open={editingItem !== null} onOpenChange={(o) => !o && setEditingItem(null)}>
        <DialogContent className="max-w-md max-h-[92dvh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editingItem && doc.items.some((x) => x.id === editingItem.id) ? 'Editar artículo' : 'Agregar artículo'}</DialogTitle>
          </DialogHeader>
          {editingItem && (
            <ItemEditor
              key={editingItem.id}
              item={editingItem}
              articles={state.articles}
              currency={state.settings.currency}
              onSave={saveItem}
              onDelete={
                doc.items.some((x) => x.id === editingItem.id)
                  ? () => {
                      mutate((d) => ({ ...d, items: d.items.filter((x) => x.id !== editingItem.id) }));
                      setEditingItem(null);
                    }
                  : undefined
              }
            />
          )}
        </DialogContent>
      </Dialog>

      {/* Article picker */}
      <Dialog
        open={pickerOpen === 'article'}
        onOpenChange={() => {
          setPickerOpen(null);
          setPickerQuery('');
        }}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Añadir producto</DialogTitle>
          </DialogHeader>
          <div className="relative">
            <Search className="h-5 w-5 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <Input value={pickerQuery} onChange={(e) => setPickerQuery(e.target.value)} placeholder="Buscar producto o código" className="pl-10" />
          </div>
          <div className="max-h-80 overflow-y-auto divide-y divide-border">
            <button onClick={() => addItem(undefined, pickerQuery.trim())} className="w-full text-left px-2 py-3 text-primary font-medium">
              + {pickerQuery.trim() ? `Nuevo: “${pickerQuery.trim()}”` : 'Producto nuevo'}
              <span className="block text-muted-foreground text-[13px] font-normal">Podrás guardarlo en tu catálogo</span>
            </button>
            {pickerArticles.map((a) => (
              <button
                key={a.id}
                onClick={() => addItem(a.id)}
                className="w-full text-left px-2 py-2.5 flex justify-between items-center gap-3 active:bg-muted"
              >
                <ProductThumb articleId={a.hasPhoto ? a.id : undefined} size={40} />
                <span className="min-w-0 flex-1">
                  <span className="block text-[17px] truncate">
                    {a.name}
                    {ivaOf(a) === 0 && <TasaCeroBadge />}
                  </span>
                  {(a.presentation || a.sku || a.timesUsed) && (
                    <span className="block text-muted-foreground text-[13px]">
                      {[a.presentation, a.sku, a.timesUsed ? `vendido ${a.timesUsed}×` : null].filter(Boolean).join(' · ')}
                    </span>
                  )}
                </span>
                <span className="text-muted-foreground text-[15px] shrink-0">
                  {formatMoney(a.price, state.settings.currency)}
                  {a.unit ? `/${a.unit}` : ''}
                </span>
              </button>
            ))}
          </div>
        </DialogContent>
      </Dialog>

      {/* Discount dialog */}
      <Dialog open={discountOpen} onOpenChange={setDiscountOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Descuento (%)</DialogTitle>
          </DialogHeader>
          <Input
            type="number"
            value={doc.discountPct || ''}
            onChange={(e) => mutate((d) => ({ ...d, discountPct: parseFloat(e.target.value) || 0 }))}
            placeholder="0"
          />
          <button
            onClick={() => setDiscountOpen(false)}
            className="w-full bg-primary text-primary-foreground rounded-xl py-3 text-[17px] font-medium mt-2"
          >
            Aceptar
          </button>
        </DialogContent>
      </Dialog>

      {/* Tax dialog */}
      <Dialog open={taxOpen} onOpenChange={setTaxOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Agregar impuesto</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <Input value={newTaxName} onChange={(e) => setNewTaxName(e.target.value)} placeholder="Nombre (ej. IVA)" />
            <Input type="number" value={newTaxRate} onChange={(e) => setNewTaxRate(e.target.value)} placeholder="Tasa %" />
            <div className="space-y-1">
              {doc.taxes.map((t) => (
                <div key={t.id} className="flex justify-between items-center bg-muted rounded-lg px-3 py-2">
                  <span className="text-[15px]">{t.name} ({t.rate}%)</span>
                  <button
                    onClick={() => mutate((d) => ({ ...d, taxes: d.taxes.filter((x) => x.id !== t.id) }))}
                    className="text-red-500 text-sm"
                  >
                    Quitar
                  </button>
                </div>
              ))}
            </div>
            <button
              onClick={() => {
                const rate = parseFloat(newTaxRate);
                if (newTaxName && rate >= 0) {
                  mutate((d) => ({ ...d, taxes: [...d.taxes, { id: uid(), name: newTaxName, rate }] }));
                }
              }}
              className="w-full border-2 border-primary text-primary rounded-xl py-3 text-[17px] font-medium"
            >
              Añadir impuesto
            </button>
            <button
              onClick={() => setTaxOpen(false)}
              className="w-full bg-primary text-primary-foreground rounded-xl py-3 text-[17px] font-medium"
            >
              Listo
            </button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Payment dialog */}
      <Dialog open={paymentOpen} onOpenChange={setPaymentOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Registrar pago</DialogTitle>
          </DialogHeader>
          <p className="text-muted-foreground text-[15px]">
            Saldo pendiente: {formatMoney(totals!.balance, state.settings.currency)}
          </p>
          <Input
            type="number"
            value={payAmount}
            onChange={(e) => setPayAmount(e.target.value)}
            placeholder="Monto"
          />
          <button
            onClick={recordPayment}
            className="w-full bg-primary text-primary-foreground rounded-xl py-3 text-[17px] font-medium mt-2"
          >
            Guardar pago
          </button>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function EstimateAcceptBox({ doc, onConvert }: { doc: Document; onConvert: () => void }) {
  const [state] = useAppState();
  const inv = doc.invoiceId ? state.documents.find((d) => d.id === doc.invoiceId) : undefined;
  if (inv) {
    return (
      <button
        onClick={onConvert}
        className="w-full rounded-xl px-4 py-3.5 text-left bg-green-50 border border-green-200 active:bg-green-100 no-print"
      >
        <p className="text-green-800 font-semibold text-[16px]">✓ Aceptado · Factura {inv.number}</p>
        <p className="text-green-700 text-[14px]">Toca para abrir la factura</p>
      </button>
    );
  }
  return (
    <button
      onClick={onConvert}
      className="w-full rounded-xl py-3.5 text-[17px] font-semibold bg-green-600 text-white active:opacity-90 no-print"
    >
      ✓ El cliente aceptó · Generar factura
    </button>
  );
}
