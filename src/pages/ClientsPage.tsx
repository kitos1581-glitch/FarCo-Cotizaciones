import { useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { toast } from 'sonner';
import { Plus, Search, Contact, FileUp, Download, Phone, MessageCircle, X } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useAppState } from '@/hooks/useAppState';
import { docTotals, formatMoney, uid } from '@/lib/store';
import {
  canPickContacts,
  clientsFromCSV,
  downloadFile,
  mergeClients,
  normPhone,
  normText,
  parseVCards,
  pickPhoneContacts,
  phoneKind,
  type PhoneKind,
  readFileText,
  toCSV,
  type ClientDraft,
} from '@/lib/importers';
import type { Client } from '@/types/models';
import { ESTADOS_MX } from '@/lib/address';

/** Pasos para exportar los contactos según el teléfono. */
function ContactsHelp({ kind }: { kind: PhoneKind }) {
  const Step = ({ n, children }: { n: number; children: React.ReactNode }) => (
    <li className="flex gap-2">
      <span className="h-6 w-6 shrink-0 rounded-full bg-primary text-primary-foreground text-[13px] font-bold flex items-center justify-center">{n}</span>
      <span>{children}</span>
    </li>
  );
  const iphone = (
    <ol className="space-y-2">
      <Step n={1}>Abre la app <b>Contactos</b> del iPhone y toca <b>Listas</b> (arriba a la izquierda).</Step>
      <Step n={2}>Mantén presionado <b>Todos los contactos</b> → <b>Exportar</b> → <b>Guardar en Archivos</b>.</Step>
      <Step n={3}>Regresa aquí, toca el botón azul de abajo y elige el archivo <b>.vcf</b> que guardaste.</Step>
    </ol>
  );
  const android = (
    <ol className="space-y-2">
      <Step n={1}>Abre la app <b>Contactos</b> → menú ⋮ o <b>Administrar contactos</b> → <b>Importar/Exportar</b> → <b>Exportar a archivo .vcf</b>.</Step>
      <Step n={2}>Guárdalo en <b>Descargas</b>.</Step>
      <Step n={3}>Regresa aquí, toca el botón azul de abajo y elige ese archivo <b>.vcf</b>.</Step>
    </ol>
  );
  return (
    <div className="space-y-3 text-[15px]">
      {kind === 'iphone' && (
        <>
          <p className="text-muted-foreground">El iPhone no deja que las páginas web abran tu agenda directo, pero puedes pasar todos tus contactos de una vez:</p>
          {iphone}
        </>
      )}
      {kind === 'android-other' && (
        <>
          <p className="rounded-lg bg-amber-50 border border-amber-200 px-3 py-2 text-amber-900">
            Para elegir contactos directo de tu agenda, abre esta app en <b>Google Chrome</b> (no desde WhatsApp ni Samsung Internet).
          </p>
          <p className="text-muted-foreground">O pásalos todos con un archivo:</p>
          {android}
        </>
      )}
      {(kind === 'android-chrome' || kind === 'desktop') && (
        <>
          <p className="text-muted-foreground">Pasa tus contactos con un archivo:</p>
          {android}
          <p className="text-muted-foreground text-[13px]">En iPhone: Contactos → Listas → mantén presionado “Todos los contactos” → Exportar.</p>
        </>
      )}
      <p className="text-muted-foreground text-[13px]">Los contactos que ya tengas no se duplican.</p>
    </div>
  );
}

const empty: ClientDraft = { name: '', phone: '', email: '', address: '', rfc: '', notes: '' };

export function ClientForm({
  initial,
  onSave,
  onDelete,
}: {
  initial: ClientDraft;
  onSave: (c: ClientDraft) => void;
  onDelete?: () => void;
}) {
  const [c, setC] = useState<ClientDraft>(initial);
  const set = (k: keyof ClientDraft) => (e: { target: { value: string } }) => setC((x) => ({ ...x, [k]: e.target.value }));
  return (
    <div className="space-y-3">
      <Input value={c.name} onChange={set('name')} placeholder="Nombre *" autoFocus />
      <Input value={c.phone ?? ''} onChange={set('phone')} placeholder="Teléfono" type="tel" inputMode="tel" />
      <Input value={c.email ?? ''} onChange={set('email')} placeholder="Correo electrónico" type="email" />
      <Input value={c.rfc ?? ''} onChange={set('rfc')} placeholder="RFC" className="uppercase" />
      <p className="text-muted-foreground text-[13px] pt-1">Dirección</p>
      <Input value={c.address ?? ''} onChange={set('address')} placeholder="Calle y número" />
      <div className="flex gap-2">
        <Input value={c.colonia ?? ''} onChange={set('colonia')} placeholder="Colonia" className="flex-1" />
        <Input value={c.zip ?? ''} onChange={set('zip')} placeholder="C.P." inputMode="numeric" maxLength={5} className="w-24" />
      </div>
      <div className="flex gap-2">
        <Input value={c.city ?? ''} onChange={set('city')} placeholder="Ciudad / municipio" className="flex-1" />
        <Input value={c.state ?? ''} onChange={set('state')} placeholder="Estado" list="estados-mx" className="flex-1" />
      </div>
      <datalist id="estados-mx">
        {ESTADOS_MX.map((e) => (
          <option key={e} value={e} />
        ))}
      </datalist>
      <Textarea value={c.notes ?? ''} onChange={set('notes')} placeholder="Notas (rancho, ubicación, preferencias…)" rows={2} />
      <button
        onClick={() => c.name.trim() && onSave({ ...c, name: c.name.trim(), rfc: c.rfc?.toUpperCase() })}
        disabled={!c.name.trim()}
        className="w-full bg-primary text-primary-foreground rounded-xl py-3 text-[17px] font-medium disabled:opacity-50"
      >
        Guardar
      </button>
      {onDelete && (
        <button onClick={onDelete} className="w-full text-red-600 rounded-xl py-2 text-[16px]">
          Eliminar cliente
        </button>
      )}
    </div>
  );
}

export default function ClientsPage({ header: Header }: any) {
  const navigate = useNavigate();
  const [state, update] = useAppState();
  const [query, setQuery] = useState('');
  const [editing, setEditing] = useState<Client | 'new' | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [helpOpen, setHelpOpen] = useState(false);

  const stats = useMemo(() => {
    const m = new Map<string, { count: number; owed: number }>();
    for (const d of state.documents) {
      if (d.kind !== 'invoice' || !d.clientId) continue;
      const cur = m.get(d.clientId) ?? { count: 0, owed: 0 };
      cur.count++;
      cur.owed += docTotals(d).balance;
      m.set(d.clientId, cur);
    }
    return m;
  }, [state.documents]);

  const list = useMemo(() => {
    const q = normText(query);
    const qp = normPhone(query);
    return [...state.clients]
      .filter((c) => !q || normText(c.name).includes(q) || (qp.length >= 3 && !/[a-z]/i.test(query) && normPhone(c.phone).includes(qp)) || normText(c.email).includes(q))
      .sort((a, b) => a.name.localeCompare(b.name, 'es'));
  }, [state.clients, query]);

  const importDrafts = (drafts: ClientDraft[], source: string) => {
    if (drafts.length === 0) {
      toast.error(`No se encontraron contactos en ${source}`);
      return;
    }
    let res = { added: 0, skipped: 0 };
    update((s) => {
      const r = mergeClients(s.clients, drafts);
      res = r;
      return { ...s, clients: r.list };
    });
    toast.success(`${res.added} clientes agregados${res.skipped ? ` · ${res.skipped} ya existían` : ''}`);
  };

  const fromPhone = async () => {
    try {
      importDrafts(await pickPhoneContacts(), 'la selección');
    } catch (e) {
      if ((e as Error)?.name !== 'AbortError') {
        toast.error('Tu teléfono no dejó abrir la agenda. Usa el archivo de contactos.');
        setHelpOpen(true);
      }
    }
  };

  const onFile = async (file?: File) => {
    if (!file) return;
    try {
      const text = await readFileText(file);
      const isVcf = /\.(vcf|vcard)$/i.test(file.name) || /BEGIN:VCARD/i.test(text);
      const isCsv = /\.csv$/i.test(file.name) || /[,;\t]/.test(text.split('\n')[0] ?? '');
      if (!isVcf && !isCsv) {
        toast.error('Ese archivo no es de contactos. Elige el archivo .vcf que exportaste.');
        return;
      }
      importDrafts(isVcf ? parseVCards(text) : clientsFromCSV(text), file.name);
    } catch {
      toast.error('No se pudo leer el archivo');
    } finally {
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const exportCsv = () => {
    downloadFile(
      `clientes-${new Date().toISOString().slice(0, 10)}.csv`,
      toCSV(
        ['Nombre', 'Teléfono', 'Correo', 'RFC', 'Dirección', 'Colonia', 'CP', 'Ciudad', 'Estado', 'Notas'],
        state.clients.map((c) => [c.name, c.phone, c.email, c.rfc, c.address, c.colonia, c.zip, c.city, c.state, c.notes])
      ),
      'text/csv'
    );
  };

  const save = (draft: ClientDraft) => {
    if (editing === 'new') {
      update((s) => ({ ...s, clients: [...s.clients, { ...draft, id: uid(), createdAt: new Date().toISOString() }] }));
      toast.success('Cliente guardado');
    } else if (editing) {
      const id = editing.id;
      update((s) => ({
        ...s,
        clients: s.clients.map((c) => (c.id === id ? { ...c, ...draft } : c)),
        // mantener el nombre al día en documentos abiertos de ese cliente
        documents: s.documents.map((d) => (d.clientId === id ? { ...d, clientName: draft.name } : d)),
      }));
      toast.success('Cliente actualizado');
    }
    setEditing(null);
  };

  const remove = (c: Client) => {
    if (!confirm(`¿Eliminar a ${c.name}? Sus facturas se conservan.`)) return;
    update((s) => ({ ...s, clients: s.clients.filter((x) => x.id !== c.id) }));
    setEditing(null);
  };

  const wa = (phone?: string) => {
    const p = normPhone(phone);
    return p.length === 10 ? `https://wa.me/52${p}` : `https://wa.me/${p}`;
  };

  return (
    <div className="pb-28">
      <Header title={`Clientes (${state.clients.length})`} onBack={() => navigate(-1)} />
      <main className="max-w-lg mx-auto">
        <div className="px-3 pt-3 space-y-2 sticky top-14 z-20 bg-background pb-2">
          <div className="relative">
            <Search className="h-5 w-5 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar por nombre o teléfono"
              className="pl-10 pr-9 h-11 bg-card text-[16px]"
            />
            {query && (
              <button onClick={() => setQuery('')} className="absolute right-2 top-1/2 -translate-y-1/2 p-1" aria-label="Limpiar">
                <X className="h-4 w-4 text-muted-foreground" />
              </button>
            )}
          </div>
          <div className="flex gap-2 overflow-x-auto">
            <button onClick={() => (canPickContacts() ? fromPhone() : setHelpOpen(true))} className="chip">
              <Contact className="h-4 w-4" /> Desde mis contactos
            </button>
            <label htmlFor="import-contacts-file" className="chip cursor-pointer">
              <FileUp className="h-4 w-4" /> Importar archivo
            </label>
            {state.clients.length > 0 && (
              <button onClick={exportCsv} className="chip">
                <Download className="h-4 w-4" /> Exportar
              </button>
            )}
          </div>
          {/* sin "accept": en algunos teléfonos los .vcf salen en gris si se filtra por tipo */}
          <input id="import-contacts-file" ref={fileRef} type="file" className="sr-only" onChange={(e) => onFile(e.target.files?.[0])} />
        </div>

        {state.clients.length === 0 && (
          <div className="text-center text-muted-foreground py-12 px-6 space-y-3">
            <p className="text-[17px] text-foreground font-medium">Aún no tienes clientes</p>
            <p className="text-[15px]">Toca “Desde mis contactos” para traerlos de tu celular.</p>
          </div>
        )}

        <Dialog open={helpOpen} onOpenChange={setHelpOpen}>
          <DialogContent className="max-w-[calc(100%-1.5rem)] sm:max-w-md max-h-[90vh] overflow-y-auto p-5">
            <DialogHeader>
              <DialogTitle>Traer contactos del celular</DialogTitle>
            </DialogHeader>
            <ContactsHelp kind={phoneKind()} />
            <label
              htmlFor="import-contacts-file"
              onClick={() => setHelpOpen(false)}
              className="w-full flex items-center justify-center gap-2 bg-primary text-primary-foreground rounded-xl py-3 text-[17px] font-medium cursor-pointer"
            >
              <FileUp className="h-5 w-5" /> Elegir archivo de contactos
            </label>
          </DialogContent>
        </Dialog>
        {state.clients.length > 0 && list.length === 0 && (
          <p className="text-center text-muted-foreground py-12">Sin resultados para “{query}”</p>
        )}

        <div className="divide-y divide-border">
          {list.map((c) => {
            const st = stats.get(c.id);
            return (
              <div key={c.id} className="px-4 py-3 bg-card flex items-center gap-2">
                <button onClick={() => setEditing(c)} className="flex-1 min-w-0 text-left active:opacity-60">
                  <p className="text-[17px] truncate">{c.name}</p>
                  <p className="text-muted-foreground text-sm truncate">
                    {[c.phone, st ? `${st.count} factura${st.count === 1 ? '' : 's'}` : null].filter(Boolean).join(' · ')}
                    {st && st.owed > 0 && <span className="text-red-600"> · debe {formatMoney(st.owed, state.settings.currency)}</span>}
                  </p>
                </button>
                {c.phone && (
                  <>
                    <a href={`tel:${c.phone}`} className="h-10 w-10 flex items-center justify-center text-primary" aria-label={`Llamar a ${c.name}`}>
                      <Phone className="h-5 w-5" />
                    </a>
                    <a
                      href={wa(c.phone)}
                      target="_blank"
                      rel="noreferrer"
                      className="h-10 w-10 flex items-center justify-center text-green-600"
                      aria-label={`WhatsApp a ${c.name}`}
                    >
                      <MessageCircle className="h-5 w-5" />
                    </a>
                  </>
                )}
              </div>
            );
          })}
        </div>
      </main>

      <button
        onClick={() => setEditing('new')}
        className="fixed bottom-6 right-4 h-14 w-14 rounded-full bg-primary text-primary-foreground shadow-lg shadow-primary/40 flex items-center justify-center active:scale-95"
        aria-label="Nuevo cliente"
      >
        <Plus className="h-7 w-7" strokeWidth={2.5} />
      </button>

      <Dialog open={editing !== null} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent className="max-w-md max-h-[90dvh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editing === 'new' ? 'Nuevo cliente' : 'Editar cliente'}</DialogTitle>
          </DialogHeader>
          {editing !== null && (
            <ClientForm
              key={editing === 'new' ? 'new' : editing.id}
              initial={editing === 'new' ? { ...empty, name: query } : editing}
              onSave={save}
              onDelete={editing !== 'new' ? () => remove(editing) : undefined}
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
