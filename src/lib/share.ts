import { discountLabel, docTotals, formatMoney, lineTotals } from '@/lib/store';
import { normPhone } from '@/lib/importers';
import type { Document, Settings } from '@/types/models';

/** Número para wa.me: 10 dígitos mexicanos -> 52XXXXXXXXXX; si ya trae lada, se respeta. */
export function waNumber(phone?: string): string {
  const raw = (phone ?? '').replace(/\D/g, '');
  if (!raw) return '';
  if (raw.length === 10) return '52' + raw;
  if (raw.length === 13 && raw.startsWith('521')) return '52' + raw.slice(3); // formato viejo +52 1
  return raw.length > 10 ? raw : '52' + normPhone(raw);
}

export function docMessage(doc: Document, settings: Settings): string {
  const t = docTotals(doc);
  const cur = settings.currency;
  const tipo = doc.kind === 'estimate' ? 'el presupuesto' : 'la factura';
  const first = doc.clientName.split(' ')[0] || '';
  const lines = [
    `Hola ${first}, te comparto ${tipo} ${doc.number} de ${settings.businessName}.`,
    '',
    ...doc.items.map((it) => {
      const lt = lineTotals(it);
      const pres = it.presentation ? ` (${it.presentation})` : '';
      const desc = lt.discount > 0 ? ` (desc. ${discountLabel(it, cur)})` : '';
      return `• ${it.qty} × ${it.name}${pres} — ${formatMoney(lt.net, cur)}${desc}`;
    }),
    '',
    `*Total: ${formatMoney(t.total, cur)}*`,
  ];
  if (doc.kind === 'invoice' && t.paid > 0) lines.push(`Pagado: ${formatMoney(t.paid, cur)} · Saldo: ${formatMoney(t.balance, cur)}`);
  lines.push('', '¡Gracias por tu preferencia!');
  return lines.join('\n');
}

export function docFileName(doc: Document): string {
  const tipo = doc.kind === 'estimate' ? 'Presupuesto' : 'Factura';
  const who = doc.clientName.replace(/[^\p{L}\p{N} ]/gu, '').trim().replace(/\s+/g, '_');
  return `${tipo}_${doc.number}${who ? '_' + who : ''}.pdf`;
}

/** Convierte la vista previa (elemento HTML) en un PDF tamaño carta. */
export async function elementToPdf(el: HTMLElement, filename: string): Promise<File> {
  const [{ default: html2canvas }, { jsPDF }] = await Promise.all([import('html2canvas'), import('jspdf')]);
  // el iPhone tiene un límite de tamaño de imagen (~16 millones de pixeles): bajar la escala si el documento es largo
  const area = Math.max(1, el.scrollWidth * el.scrollHeight);
  const scale = Math.max(1, Math.min(2, Math.sqrt(14_000_000 / area)));
  const canvas = await html2canvas(el, { scale, backgroundColor: '#ffffff', useCORS: true, windowWidth: 720 });
  const pdf = new jsPDF({ unit: 'pt', format: 'letter' });
  const pageW = pdf.internal.pageSize.getWidth();
  const pageH = pdf.internal.pageSize.getHeight();
  const margin = 24;
  const w = pageW - margin * 2;
  const h = (canvas.height * w) / canvas.width;
  const img = canvas.toDataURL('image/jpeg', 0.92);
  let y = 0;
  pdf.addImage(img, 'JPEG', margin, margin, w, h);
  // páginas extra si la factura es larga
  while (h - y > pageH - margin * 2) {
    y += pageH - margin * 2;
    pdf.addPage();
    pdf.addImage(img, 'JPEG', margin, margin - y, w, h);
  }
  const blob = pdf.output('blob');
  return new File([blob], filename, { type: 'application/pdf' });
}

export function downloadPdf(file: File) {
  const url = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = url;
  a.download = file.name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export function openWhatsAppChat(phone: string | undefined, text: string) {
  const n = waNumber(phone);
  const url = n ? `https://wa.me/${n}?text=${encodeURIComponent(text)}` : `https://wa.me/?text=${encodeURIComponent(text)}`;
  window.open(url, '_blank');
}

export function canShareFile(file: File): boolean {
  const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
  return !!nav.share && !!nav.canShare?.({ files: [file] });
}

/**
 * Abre el menú "Compartir" con el PDF (el usuario elige WhatsApp y al cliente).
 * IMPORTANTE: llamar directo desde el toque del usuario, sin esperas antes; el iPhone bloquea
 * el menú si pasó tiempo desde el toque (por eso el PDF se prepara antes).
 * En iPhone se comparte solo el archivo (con texto + archivo WhatsApp a veces descarta el PDF)
 * y el mensaje se copia para pegarlo.
 */
export async function shareFileNow(file: File, text: string, iphone: boolean): Promise<'shared' | 'cancelled' | 'blocked' | 'error'> {
  if (iphone) navigator.clipboard?.writeText(text).catch(() => {});
  try {
    await navigator.share(iphone ? { files: [file] } : { files: [file], text, title: file.name });
    return 'shared';
  } catch (e) {
    const name = (e as Error)?.name;
    if (name === 'AbortError') return 'cancelled';
    if (name === 'NotAllowedError') return 'blocked';
    return 'error';
  }
}
