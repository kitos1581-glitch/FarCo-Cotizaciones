import { useEffect, useMemo, useRef, useState } from 'react';
import { PhotoPicker, ProductThumb } from '@/components/ProductPhoto';
import { COMMON_PRESENTATIONS } from '@/components/ItemEditor';
import { deletePhoto, getPhoto, savePhoto } from '@/lib/photos';
import { useNavigate } from 'react-router';
import { toast } from 'sonner';
import { Plus, Search, FileUp, Download, X } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useAppState } from '@/hooks/useAppState';
import { formatMoney, ivaOf, splitIva, uid } from '@/lib/store';
import { TasaCeroBadge } from '@/components/TasaCeroBadge';
import {
  articleLabel,
  articlesFromCSV,
  downloadFile,
  sameProduct,
  mergeArticles,
  normText,
  readFileText,
  toCSV,
  type ArticleDraft,
} from '@/lib/importers';
import type { Article } from '@/types/models';

const UNITS = ['pza', 'kg', 'lt', 'caja', 'bulto', 'frasco', 'dosis', 'servicio'];

export function ArticleForm({
  initial,
  categories,
  onSave,
  onDelete,
}: {
  initial: ArticleDraft & { id?: string };
  categories: string[];
  onSave: (a: ArticleDraft, photo: string | null | undefined) => void;
  onDelete?: () => void;
}) {
  const [a, setA] = useState({ ...initial, priceText: initial.price ? String(initial.price) : '' });
  const set = (k: string) => (e: { target: { value: string } }) => setA((x) => ({ ...x, [k]: e.target.value }));
  const price = parseFloat(a.priceText);
  const valid = a.name.trim() && !isNaN(price);
  const [photo, setPhoto] = useState<string | null>(null);
  const [photoTouched, setPhotoTouched] = useState(false);
  useEffect(() => {
    if (initial.id && initial.hasPhoto) getPhoto(initial.id).then(setPhoto);
  }, [initial.id, initial.hasPhoto]);
  return (
    <div className="space-y-3">
      <PhotoPicker
        value={photo}
        onChange={(v) => {
          setPhoto(v);
          setPhotoTouched(true);
        }}
      />
      <Input value={a.name} onChange={set('name')} placeholder="Nombre del producto *" autoFocus={!initial.id} />
      <Input value={a.presentation ?? ''} onChange={set('presentation')} placeholder="Presentación (ej. 500 ml, 1 L, caja)" list="presentations-cat" />
      <datalist id="presentations-cat">
        {COMMON_PRESENTATIONS.map((p) => (
          <option key={p} value={p} />
        ))}
      </datalist>
      <div className="flex gap-2">
        <Input
          value={a.priceText}
          onChange={set('priceText')}
          placeholder="Precio con IVA *"
          type="number"
          inputMode="decimal"
          className="flex-1"
        />
        <Input value={a.unit ?? ''} onChange={set('unit')} placeholder="Unidad" list="units" className="w-28" />
        <datalist id="units">
          {UNITS.map((u) => (
            <option key={u} value={u} />
          ))}
        </datalist>
      </div>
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
            onClick={() => setA((x) => ({ ...x, ivaRate: r }))}
            className={`flex-1 py-2 text-[15px] font-semibold ${ivaOf(a) === r ? (r === 0 ? 'bg-amber-500 text-white' : 'bg-primary text-primary-foreground') : 'bg-card'}`}
          >
            {l}
          </button>
        ))}
      </div>
      {!isNaN(price) && price > 0 && (
        <div className={`rounded-xl border px-3 py-2 text-[14px] ${ivaOf(a) === 0 ? 'border-amber-300 bg-amber-50' : 'border-border'}`}>
          {ivaOf(a) === 0 ? (
            <p className="text-amber-700 font-medium">Tasa 0% — {formatMoney(price)} sin IVA</p>
          ) : (
            <>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Sin IVA (÷ 1.16)</span>
                <span>{formatMoney(splitIva(price).base)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">IVA 16% incluido</span>
                <span>{formatMoney(splitIva(price).iva)}</span>
              </div>
            </>
          )}
        </div>
      )}
      <div className="flex gap-2">
        <Input value={a.sku ?? ''} onChange={set('sku')} placeholder="Código / clave" className="flex-1" />
        <Input value={a.category ?? ''} onChange={set('category')} placeholder="Categoría" list="cats" className="flex-1" />
        <datalist id="cats">
          {categories.map((c) => (
            <option key={c} value={c} />
          ))}
        </datalist>
      </div>
      <Textarea value={a.description ?? ''} onChange={set('description')} placeholder="Descripción (aparece en la factura)" rows={2} />
      <button
        disabled={!valid}
        onClick={() => {
          if (!valid) return;
          const { priceText: _p, id: _id, ...rest } = a as typeof a & { id?: string };
          void _p;
          void _id;
          onSave(
            { ...rest, name: a.name.trim(), presentation: a.presentation?.trim() || undefined, price, hasPhoto: photoTouched ? !!photo : a.hasPhoto },
            photoTouched ? photo : undefined
          );
        }}
        className="w-full bg-primary text-primary-foreground rounded-xl py-3 text-[17px] font-medium disabled:opacity-50"
      >
        Guardar
      </button>
      {onDelete && (
        <button onClick={onDelete} className="w-full text-red-600 rounded-xl py-2 text-[16px]">
          Eliminar producto
        </button>
      )}
    </div>
  );
}

export default function ArticlesPage({ header: Header }: any) {
  const navigate = useNavigate();
  const [state, update] = useAppState();
  const [query, setQuery] = useState('');
  const [cat, setCat] = useState<string | null>(null);
  const [editing, setEditing] = useState<Article | 'new' | null>(null);
  const [newInitial, setNewInitial] = useState<ArticleDraft | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const cur = state.settings.currency;

  const categories = useMemo(
    () => [...new Set(state.articles.map((a) => a.category?.trim()).filter(Boolean) as string[])].sort((a, b) => a.localeCompare(b, 'es')),
    [state.articles]
  );

  const list = useMemo(() => {
    const q = normText(query);
    return state.articles
      .filter((a) => (!cat || a.category === cat) && (!q || normText(`${a.name} ${a.presentation ?? ''} ${a.sku ?? ''} ${a.description ?? ''}`).includes(q)))
      .sort((a, b) => a.name.localeCompare(b.name, 'es') || (a.presentation ?? '').localeCompare(b.presentation ?? '', 'es', { numeric: true }));
  }, [state.articles, query, cat]);

  const onFile = async (file?: File) => {
    if (!file) return;
    const drafts = articlesFromCSV(await readFileText(file));
    if (fileRef.current) fileRef.current.value = '';
    if (!drafts.length) {
      toast.error('No se encontraron productos. El archivo necesita columnas "Nombre" y "Precio".');
      return;
    }
    let res = { added: 0, updated: 0 };
    update((s) => {
      const r = mergeArticles(s.articles, drafts);
      res = r;
      return { ...s, articles: r.list };
    });
    toast.success(`${res.added} productos nuevos${res.updated ? ` · ${res.updated} actualizados` : ''}`);
  };

  const exportCsv = () =>
    downloadFile(
      `productos-${new Date().toISOString().slice(0, 10)}.csv`,
      toCSV(
        ['Nombre', 'Presentacion', 'Precio', 'Unidad', 'Codigo', 'Categoria', 'Descripcion'],
        state.articles.map((a) => [a.name, a.presentation, a.price, a.unit, a.sku, a.category, a.description])
      ),
      'text/csv'
    );

  const save = async (draft: ArticleDraft, photo: string | null | undefined) => {
    const others = state.articles.filter((x) => editing === 'new' || x.id !== editing?.id);
    if (others.some((x) => sameProduct(x, draft))) {
      toast.error(`Ya existe “${articleLabel(draft)}” en tu catálogo`);
      return;
    }
    let id = '';
    if (editing === 'new') {
      id = uid();
      update((s) => ({ ...s, articles: [...s.articles, { ...draft, id }] }));
      toast.success('Producto guardado');
    } else if (editing) {
      id = editing.id;
      update((s) => ({ ...s, articles: s.articles.map((a) => (a.id === id ? { ...a, ...draft } : a)) }));
      toast.success('Producto actualizado');
    }
    if (photo) await savePhoto(id, photo);
    else if (photo === null) await deletePhoto(id);
    setEditing(null);
  };

  const remove = (a: Article) => {
    if (!confirm(`¿Eliminar "${articleLabel(a)}" del catálogo?`)) return;
    update((s) => ({ ...s, articles: s.articles.filter((x) => x.id !== a.id) }));
    deletePhoto(a.id);
    setEditing(null);
  };

  /** Otra presentación del mismo producto (ej. tienes 500 ml y quieres agregar 1 L). */
  const addPresentation = (a: Article) => {
    setNewInitial({ name: a.name, price: 0, category: a.category, unit: a.unit, description: a.description });
    setEditing('new');
  };

  return (
    <div className="pb-28">
      <Header title={`Productos (${state.articles.length})`} onBack={() => navigate(-1)} />
      <main className="max-w-lg mx-auto">
        <div className="px-3 pt-3 space-y-2 sticky top-14 z-20 bg-background pb-2">
          <div className="relative">
            <Search className="h-5 w-5 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar producto o código"
              className="pl-10 pr-9 h-11 bg-card text-[16px]"
            />
            {query && (
              <button onClick={() => setQuery('')} className="absolute right-2 top-1/2 -translate-y-1/2 p-1" aria-label="Limpiar">
                <X className="h-4 w-4 text-muted-foreground" />
              </button>
            )}
          </div>
          <div className="flex gap-2 overflow-x-auto">
            <button onClick={() => fileRef.current?.click()} className="chip">
              <FileUp className="h-4 w-4" /> Importar lista (.csv)
            </button>
            {state.articles.length > 0 && (
              <button onClick={exportCsv} className="chip">
                <Download className="h-4 w-4" /> Exportar
              </button>
            )}
            {categories.map((c) => (
              <button
                key={c}
                onClick={() => setCat(cat === c ? null : c)}
                className={`chip ${cat === c ? '!bg-primary !text-primary-foreground' : ''}`}
              >
                {c}
              </button>
            ))}
          </div>
          <input ref={fileRef} type="file" className="sr-only" onChange={(e) => onFile(e.target.files?.[0])} />
        </div>

        {state.articles.length === 0 && (
          <div className="text-center text-muted-foreground py-12 px-6 space-y-3">
            <p className="text-[17px] text-foreground font-medium">Tu catálogo está vacío</p>
            <p className="text-[15px]">
              Agrega productos con el botón +, importa tu lista de precios desde Excel (guardada como .csv), o simplemente escribe
              artículos nuevos en una factura: se guardan aquí solos.
            </p>
          </div>
        )}
        {state.articles.length > 0 && list.length === 0 && <p className="text-center text-muted-foreground py-12">Sin resultados</p>}

        <div className="divide-y divide-border">
          {list.map((a) => (
            <button key={a.id} onClick={() => setEditing(a)} className="w-full px-4 py-2.5 bg-card flex items-center gap-3 text-left active:bg-muted">
              <ProductThumb articleId={a.hasPhoto ? a.id : undefined} />
              <div className="flex-1 min-w-0">
                <p className="text-[17px] truncate">
                  {a.name}
                  {ivaOf(a) === 0 && <TasaCeroBadge />}
                </p>
                <p className="text-muted-foreground text-sm truncate">
                  {[a.presentation, a.sku, a.category, a.timesUsed ? `vendido ${a.timesUsed}×` : null].filter(Boolean).join(' · ')}
                </p>
              </div>
              <p className="text-[16px] shrink-0">
                {formatMoney(a.price, cur)}
                {a.unit && <span className="text-muted-foreground text-sm"> /{a.unit}</span>}
              </p>
            </button>
          ))}
        </div>
      </main>

      <button
        onClick={() => setEditing('new')}
        className="fixed bottom-6 right-4 h-14 w-14 rounded-full bg-primary text-primary-foreground shadow-lg shadow-primary/40 flex items-center justify-center active:scale-95"
        aria-label="Nuevo producto"
      >
        <Plus className="h-7 w-7" strokeWidth={2.5} />
      </button>

      <Dialog
        open={editing !== null}
        onOpenChange={(o) => {
          if (!o) {
            setEditing(null);
            setNewInitial(null);
          }
        }}
      >
        <DialogContent className="max-w-md max-h-[92dvh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editing === 'new' ? (newInitial ? `Nueva presentación de ${newInitial.name}` : 'Nuevo producto') : 'Editar producto'}</DialogTitle>
          </DialogHeader>
          {editing !== null && (
            <ArticleForm
              key={editing === 'new' ? 'new' + (newInitial?.name ?? '') : editing.id}
              initial={editing === 'new' ? (newInitial ?? { name: query, price: 0, category: cat ?? undefined }) : editing}
              categories={categories}
              onSave={async (d, p) => {
                await save(d, p);
                setNewInitial(null);
              }}
              onDelete={editing !== 'new' ? () => remove(editing) : undefined}
            />
          )}
          {editing !== null && editing !== 'new' && (
            <button onClick={() => addPresentation(editing)} className="w-full text-primary text-[15px] py-1">
              + Agregar otra presentación de este producto
            </button>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
