import { useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { toast } from 'sonner';
import { MessageCircle, Printer, Loader2, Send } from 'lucide-react';
import { canShareFile, docFileName, docMessage, downloadPdf, elementToPdf, openWhatsAppChat, shareFileNow } from '@/lib/share';
import { phoneKind } from '@/lib/importers';
import type { Client, Document, Settings } from '@/types/models';

export default function ShareButtons({
  doc,
  settings,
  client,
  targetRef,
  beforeSend,
}: {
  doc: Document;
  settings: Settings;
  client?: Client;
  targetRef: RefObject<HTMLDivElement | null>;
  beforeSend?: () => boolean; // devuelve false para cancelar (p. ej. falta cliente)
}) {
  const iphone = useMemo(() => phoneKind() === 'iphone', []);
  // El PDF se prepara solo en cuanto se ve la vista previa, para que al tocar "Enviar"
  // el menú de compartir abra al instante (el iPhone lo bloquea si hay que esperar).
  const key = useMemo(() => JSON.stringify([doc, settings, client?.id]), [doc, settings, client?.id]);
  const [pdf, setPdf] = useState<{ key: string; file: File } | null>(null);
  const [preparing, setPreparing] = useState(false);
  const [needTap, setNeedTap] = useState(false); // PDF listo pero el teléfono pidió otro toque
  const jobRef = useRef(0);

  const build = async (k: string) => {
    if (!targetRef.current) return null;
    const job = ++jobRef.current;
    setPreparing(true);
    try {
      const file = await elementToPdf(targetRef.current, docFileName(doc));
      if (job === jobRef.current) setPdf({ key: k, file });
      return file;
    } finally {
      if (job === jobRef.current) setPreparing(false);
    }
  };

  useEffect(() => {
    setNeedTap(false);
    const t = setTimeout(() => {
      build(key).catch(() => {});
    }, 700);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const text = docMessage(doc, settings);

  const afterShare = (r: Awaited<ReturnType<typeof shareFileNow>>) => {
    if (r === 'shared') {
      setNeedTap(false);
      if (iphone) toast.success('Listo. El mensaje quedó copiado por si quieres pegarlo en el chat.');
    } else if (r === 'blocked') {
      setNeedTap(true);
    } else if (r === 'error') {
      toast.error('No se pudo compartir. Usa "Abrir chat del cliente" y adjunta el PDF.');
    }
  };

  const fallback = (file: File) => {
    downloadPdf(file);
    openWhatsAppChat(client?.phone, text);
    toast.success('PDF descargado. Adjúntalo en el chat de WhatsApp que se abrió.');
  };

  const sendPdf = async () => {
    if (beforeSend && !beforeSend()) return;
    // PDF ya preparado: compartir en el mismo toque (sin esperas)
    if (pdf && pdf.key === key) {
      if (canShareFile(pdf.file)) afterShare(await shareFileNow(pdf.file, text, iphone));
      else fallback(pdf.file);
      return;
    }
    // Aún no estaba listo: prepararlo y luego intentar compartir
    try {
      const file = await build(key);
      if (!file) return;
      if (!canShareFile(file)) return fallback(file);
      afterShare(await shareFileNow(file, text, iphone));
    } catch {
      toast.error('No se pudo generar el PDF');
    }
  };

  const sendText = () => {
    if (beforeSend && !beforeSend()) return;
    openWhatsAppChat(client?.phone, text);
  };

  const ready = !!pdf && pdf.key === key;
  const busy = preparing && !ready;

  return (
    <div className="space-y-2 no-print">
      {needTap && ready ? (
        <button
          onClick={sendPdf}
          className="w-full rounded-xl py-3.5 text-[17px] font-semibold text-white flex items-center justify-center gap-2 animate-pulse"
          style={{ background: '#25D366' }}
        >
          <Send className="h-5 w-5" /> PDF listo · Toca para enviar
        </button>
      ) : (
        <button
          onClick={sendPdf}
          disabled={busy}
          className="w-full rounded-xl py-3.5 text-[17px] font-semibold text-white flex items-center justify-center gap-2 active:opacity-90 disabled:opacity-60"
          style={{ background: '#25D366' }}
        >
          {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : <MessageCircle className="h-5 w-5" />}
          {busy ? 'Preparando PDF…' : 'Enviar PDF por WhatsApp'}
        </button>
      )}
      {iphone && (
        <p className="text-muted-foreground text-[12px] text-center">
          Se abre el menú Compartir: elige WhatsApp y luego al cliente.
        </p>
      )}
      <div className="flex gap-2">
        <button
          onClick={sendText}
          className="flex-1 bg-card border border-border rounded-xl py-3 text-[15px] font-medium text-primary active:bg-muted"
        >
          {client?.phone ? 'Abrir chat del cliente' : 'Enviar solo mensaje'}
        </button>
        <button
          onClick={() => window.print()}
          className="flex-1 bg-card border border-border rounded-xl py-3 text-[15px] font-medium text-primary active:bg-muted flex items-center justify-center gap-1.5"
        >
          <Printer className="h-4 w-4" /> Imprimir / PDF
        </button>
      </div>
      {!client?.phone && (
        <p className="text-muted-foreground text-[13px] text-center">Tip: guarda el teléfono del cliente para abrir su chat directo.</p>
      )}
    </div>
  );
}
