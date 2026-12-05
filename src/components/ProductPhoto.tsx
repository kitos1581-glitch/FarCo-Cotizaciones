import { useId } from 'react';
import { Camera, Image as ImageIcon, Package } from 'lucide-react';
import { toast } from 'sonner';
import { usePhoto } from '@/lib/photos';
import { fileToResizedDataUrl } from '@/lib/image';

/** Miniatura de la foto guardada de un producto. */
export function ProductThumb({ articleId, size = 44, className = '' }: { articleId?: string; size?: number; className?: string }) {
  const url = usePhoto(articleId);
  return (
    <div
      className={`shrink-0 rounded-lg bg-muted overflow-hidden flex items-center justify-center ${className}`}
      style={{ width: size, height: size }}
    >
      {url ? <img src={url} alt="" className="h-full w-full object-cover" /> : <Package className="h-1/2 w-1/2 text-muted-foreground/60" />}
    </div>
  );
}

/**
 * Selector de foto: toma foto con la cámara o elige de la galería.
 * `value`: data URL actual (o null). `onChange(null)` = quitar foto.
 */
export function PhotoPicker({ value, onChange }: { value: string | null; onChange: (v: string | null) => void }) {
  // Se usan <label> nativos ligados a <input type="file"> (sin .click() por código):
  // es lo que funciona de forma confiable en iPhone y Android, también dentro de ventanas emergentes.
  const id = useId();
  const pick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const input = e.target;
    const f = input.files?.[0];
    if (!f) return;
    const t = toast.loading('Cargando foto…');
    try {
      onChange(await fileToResizedDataUrl(f, 640));
      toast.success('Foto lista', { id: t });
    } catch {
      toast.error('No se pudo leer la foto. Prueba con otra o toma una nueva.', { id: t });
    } finally {
      input.value = '';
    }
  };
  const btn = 'inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-2 text-[14px] font-medium cursor-pointer active:bg-muted';
  return (
    <div className="flex items-center gap-3">
      <label
        htmlFor={`${id}-gal`}
        className="h-20 w-20 shrink-0 rounded-xl border-2 border-dashed border-border bg-muted/40 overflow-hidden flex items-center justify-center cursor-pointer active:opacity-70"
        aria-label="Foto del producto"
      >
        {value ? <img src={value} alt="" className="h-full w-full object-cover" /> : <Camera className="h-7 w-7 text-muted-foreground" />}
      </label>
      <div className="space-y-1.5">
        <div className="flex flex-wrap gap-2">
          <label htmlFor={`${id}-cam`} className={btn}>
            <Camera className="h-4 w-4" /> Tomar foto
          </label>
          <label htmlFor={`${id}-gal`} className={btn}>
            <ImageIcon className="h-4 w-4" /> Galería
          </label>
        </div>
        {value && (
          <button type="button" onClick={() => onChange(null)} className="block text-red-600 text-[14px]">
            Quitar foto
          </button>
        )}
      </div>
      <input id={`${id}-cam`} type="file" accept="image/*" capture="environment" className="sr-only" onChange={pick} />
      <input id={`${id}-gal`} type="file" accept="image/*" className="sr-only" onChange={pick} />
    </div>
  );
}
