import type { Article, Client } from '@/types/models';
import { uid } from '@/lib/store';

export type ClientDraft = Omit<Client, 'id'>;
export type ArticleDraft = Omit<Article, 'id'>;

/* ---------- Normalización / duplicados ---------- */

export function normPhone(p?: string): string {
  const d = (p ?? '').replace(/\D/g, '');
  return d.length > 10 ? d.slice(-10) : d; // ignora lada internacional (+52, 1, etc.)
}

export function normText(s?: string): string {
  return (s ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

export function sameClient(a: ClientDraft, b: ClientDraft): boolean {
  const pa = normPhone(a.phone);
  const pb = normPhone(b.phone);
  if (pa && pb) return pa === pb;
  return normText(a.name) === normText(b.name);
}

/** Une los nuevos con los existentes sin duplicar. Devuelve la lista final y cuántos se agregaron. */
export function mergeClients(existing: Client[], incoming: ClientDraft[]) {
  const result = [...existing];
  let added = 0;
  let skipped = 0;
  for (const c of incoming) {
    if (!c.name?.trim()) continue;
    if (result.some((e) => sameClient(e, c))) {
      skipped++;
      continue;
    }
    result.push({ ...c, name: c.name.trim(), id: uid(), createdAt: new Date().toISOString() });
    added++;
  }
  return { list: result, added, skipped };
}

export function mergeArticles(existing: Article[], incoming: ArticleDraft[]) {
  const result = [...existing];
  let added = 0;
  let updated = 0;
  for (const a of incoming) {
    if (!a.name?.trim()) continue;
    const idx = result.findIndex(
      (e) => (a.sku && e.sku && normText(a.sku) === normText(e.sku)) || sameProduct(e, a)
    );
    if (idx >= 0) {
      result[idx] = { ...result[idx], ...stripEmpty(a), id: result[idx].id };
      updated++;
    } else {
      result.push({ ...a, name: a.name.trim(), id: uid() });
      added++;
    }
  }
  return { list: result, added, updated };
}

/** Mismo producto = mismo nombre Y misma presentación (500 ml y 1 L son productos distintos). */
export function sameProduct(a: { name: string; presentation?: string }, b: { name: string; presentation?: string }) {
  return normText(a.name) === normText(b.name) && normText(a.presentation) === normText(b.presentation);
}

export function articleLabel(a: { name: string; presentation?: string }) {
  return a.presentation ? `${a.name} · ${a.presentation}` : a.name;
}

/** Agrega o actualiza un producto en el catálogo. Devuelve la lista nueva y el id usado. */
export function upsertArticle(articles: Article[], data: ArticleDraft, preferId?: string) {
  const list = [...articles];
  let idx = preferId ? list.findIndex((a) => a.id === preferId && sameProduct(a, data)) : -1;
  if (idx < 0) idx = list.findIndex((a) => sameProduct(a, data));
  if (idx >= 0) {
    list[idx] = { ...list[idx], ...stripEmpty(data), price: data.price };
    return { list, id: list[idx].id, created: false };
  }
  const id = uid();
  list.push({ ...data, name: data.name.trim(), id });
  return { list, id, created: true };
}

function stripEmpty<T extends object>(o: T): Partial<T> {
  return Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== '')) as Partial<T>;
}

/* ---------- Contactos del teléfono (Contact Picker API: Chrome en Android) ---------- */

type ContactsManager = {
  select: (
    props: string[],
    opts?: { multiple?: boolean }
  ) => Promise<{ name?: string[]; tel?: string[]; email?: string[]; address?: unknown[] }[]>;
  getProperties?: () => Promise<string[]>;
};

export type PhoneKind = 'iphone' | 'android-chrome' | 'android-other' | 'desktop';

export function phoneKind(): PhoneKind {
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
  if (/iPhone|iPad|iPod/i.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return 'iphone';
  if (/Android/i.test(ua)) return /Chrome\//.test(ua) && !/SamsungBrowser|EdgA|OPR|Firefox|FB_IAB|Instagram|wv\)/.test(ua) ? 'android-chrome' : 'android-other';
  return 'desktop';
}

export function canPickContacts(): boolean {
  return typeof navigator !== 'undefined' && 'contacts' in navigator && 'ContactsManager' in window;
}

export async function pickPhoneContacts(): Promise<ClientDraft[]> {
  const mgr = (navigator as unknown as { contacts: ContactsManager }).contacts;
  // select() se llama de inmediato: el navegador exige que venga directo del toque del usuario
  const picked = await mgr.select(['name', 'tel', 'email'], { multiple: true });
  return picked
    .map((c) => ({
      name: c.name?.[0]?.trim() || c.tel?.[0] || '',
      phone: c.tel?.[0]?.trim(),
      email: c.email?.[0]?.trim(),
    }))
    .filter((c) => c.name);
}

/* ---------- vCard (.vcf) — lo que exportan Android y iPhone ---------- */

function unfold(text: string): string[] {
  // líneas que empiezan con espacio/tab son continuación de la anterior
  return text.replace(/\r\n/g, '\n').replace(/\n[ \t]/g, '').split('\n');
}

function decodeQP(value: string, charset = 'utf-8'): string {
  const v = value.replace(/=\n/g, '');
  const bytes: number[] = [];
  for (let i = 0; i < v.length; i++) {
    if (v[i] === '=' && /^[0-9A-F]{2}$/i.test(v.slice(i + 1, i + 3))) {
      bytes.push(parseInt(v.slice(i + 1, i + 3), 16));
      i += 2;
    } else {
      bytes.push(v.charCodeAt(i));
    }
  }
  try {
    return new TextDecoder(charset).decode(new Uint8Array(bytes));
  } catch {
    return String.fromCharCode(...bytes);
  }
}

function unescapeV(s: string) {
  return s.replace(/\\n/gi, ' ').replace(/\\([,;\\])/g, '$1').trim();
}

export function parseVCards(text: string): ClientDraft[] {
  // Algunas exportaciones (Android viejo) usan quoted-printable con "=" al final de línea
  const lines = unfold(text.replace(/=\r?\n/g, ''));
  const out: ClientDraft[] = [];
  let cur: ClientDraft & { _n?: string } = { name: '' };
  for (const raw of lines) {
    const line = raw.trim();
    if (!line) continue;
    const up = line.toUpperCase();
    if (up === 'BEGIN:VCARD') {
      cur = { name: '' };
      continue;
    }
    if (up === 'END:VCARD') {
      const name = cur.name || cur._n || cur.phone || '';
      if (name)
        out.push({ name, phone: cur.phone, email: cur.email, address: cur.address, city: cur.city, state: cur.state, zip: cur.zip, notes: cur.notes });
      continue;
    }
    const colon = line.indexOf(':');
    if (colon < 0) continue;
    const head = line.slice(0, colon);
    let value = line.slice(colon + 1);
    const [keyRaw, ...params] = head.split(';');
    const key = keyRaw.replace(/^item\d+\./i, '').toUpperCase();
    const paramStr = params.join(';').toUpperCase();
    if (paramStr.includes('QUOTED-PRINTABLE')) {
      const cs = /CHARSET=([^;]+)/.exec(paramStr)?.[1]?.toLowerCase() ?? 'utf-8';
      value = decodeQP(value, cs);
    }
    value = unescapeV(value);
    switch (key) {
      case 'FN':
        cur.name = value;
        break;
      case 'N': {
        const [last, first, middle] = value.split(';');
        cur._n = [first, middle, last].filter(Boolean).join(' ').trim();
        break;
      }
      case 'TEL':
        if (!cur.phone) cur.phone = value;
        break;
      case 'EMAIL':
        if (!cur.email) cur.email = value;
        break;
      case 'ADR': {
        // apartado;extendida;calle;ciudad;estado;CP;país
        if (cur.address || cur.city) break;
        const [, ext, street, city, region, zip] = value.split(';').map((s) => s?.trim());
        cur.address = [street, ext].filter(Boolean).join(' ') || undefined;
        cur.city = city || undefined;
        cur.state = region || undefined;
        cur.zip = zip || undefined;
        break;
      }
      case 'ORG':
        if (!cur.notes) cur.notes = value.replace(/;/g, ' ').trim();
        break;
    }
  }
  return out;
}

/* ---------- CSV (Google Contactos, Excel) ---------- */

export function parseCSV(text: string): string[][] {
  const t = text.replace(/^﻿/, '');
  const first = t.split('\n')[0] ?? '';
  const delim = (first.match(/;/g)?.length ?? 0) > (first.match(/,/g)?.length ?? 0) ? ';' : ',';
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let q = false;
  for (let i = 0; i < t.length; i++) {
    const ch = t[i];
    if (q) {
      if (ch === '"') {
        if (t[i + 1] === '"') {
          field += '"';
          i++;
        } else q = false;
      } else field += ch;
    } else if (ch === '"') q = true;
    else if (ch === delim) {
      row.push(field);
      field = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && t[i + 1] === '\n') i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else field += ch;
  }
  if (field || row.length) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((r) => r.some((c) => c.trim()));
}

function findCol(headers: string[], ...candidates: string[]): number {
  const h = headers.map(normText);
  for (const c of candidates) {
    const i = h.findIndex((x) => x === c || x.startsWith(c));
    if (i >= 0) return i;
  }
  return -1;
}

export function clientsFromCSV(text: string): ClientDraft[] {
  const [headers, ...rows] = parseCSV(text);
  if (!headers) return [];
  const iName = findCol(headers, 'nombre', 'name', 'cliente', 'razon social');
  const iFirst = findCol(headers, 'first name', 'given name', 'nombre de pila');
  const iLast = findCol(headers, 'last name', 'family name', 'apellido');
  const iPhone = findCol(headers, 'telefono', 'phone 1 - value', 'phone', 'celular', 'tel', 'movil');
  const iEmail = findCol(headers, 'correo', 'e-mail 1 - value', 'email', 'e-mail');
  const iAddr = findCol(headers, 'direccion', 'address 1 - formatted', 'address', 'domicilio');
  const iCol = findCol(headers, 'colonia');
  const iZip = findCol(headers, 'cp', 'c.p.', 'codigo postal', 'address 1 - postal code', 'zip');
  const iCity = findCol(headers, 'ciudad', 'municipio', 'address 1 - city', 'city');
  const iState = findCol(headers, 'estado', 'address 1 - region', 'state');
  const iRfc = findCol(headers, 'rfc');
  const iNotes = findCol(headers, 'notas', 'notes', 'organization 1 - name', 'empresa');
  const get = (r: string[], i: number) => (i >= 0 ? r[i]?.trim() || undefined : undefined);
  return rows
    .map((r) => {
      const composed = [get(r, iFirst), get(r, iLast)].filter(Boolean).join(' ');
      const phone = get(r, iPhone)?.split(':::')[0].trim();
      return {
        name: get(r, iName) || composed || phone || '',
        phone,
        email: get(r, iEmail)?.split(':::')[0].trim(),
        address: get(r, iAddr),
        colonia: get(r, iCol),
        zip: get(r, iZip),
        city: get(r, iCity),
        state: get(r, iState),
        rfc: get(r, iRfc),
        notes: get(r, iNotes),
      };
    })
    .filter((c) => c.name);
}

function parseNumber(s?: string): number {
  if (!s) return NaN;
  let v = s.replace(/[^\d.,-]/g, '');
  // "1.234,50" -> 1234.50 ; "1,234.50" -> 1234.50
  if (v.includes(',') && v.includes('.')) {
    v = v.lastIndexOf(',') > v.lastIndexOf('.') ? v.replace(/\./g, '').replace(',', '.') : v.replace(/,/g, '');
  } else if (v.includes(',')) {
    v = /,\d{1,2}$/.test(v) ? v.replace(',', '.') : v.replace(/,/g, '');
  }
  return parseFloat(v);
}

export function articlesFromCSV(text: string): ArticleDraft[] {
  const [headers, ...rows] = parseCSV(text);
  if (!headers) return [];
  const iName = findCol(headers, 'nombre', 'producto', 'articulo', 'name', 'descripcion corta');
  const iPrice = findCol(headers, 'precio', 'price', 'costo', 'tarifa');
  const iUnit = findCol(headers, 'unidad', 'unit');
  const iSku = findCol(headers, 'codigo', 'clave', 'sku');
  const iCat = findCol(headers, 'categoria', 'category', 'linea');
  const iPres = findCol(headers, 'presentacion', 'presentation', 'contenido', 'tamano');
  const iDesc = findCol(headers, 'descripcion', 'description', 'detalle');
  const get = (r: string[], i: number) => (i >= 0 ? r[i]?.trim() || undefined : undefined);
  return rows
    .map((r) => {
      const price = parseNumber(get(r, iPrice));
      return {
        name: get(r, iName) || '',
        price: isNaN(price) ? 0 : price,
        unit: get(r, iUnit),
        sku: get(r, iSku),
        category: get(r, iCat),
        presentation: get(r, iPres),
        description: iDesc !== iName ? get(r, iDesc) : undefined,
      };
    })
    .filter((a) => a.name);
}

/* ---------- Exportar ---------- */

function csvCell(v: unknown): string {
  const s = v === undefined || v === null ? '' : String(v);
  return /[",\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function toCSV(headers: string[], rows: unknown[][]): string {
  return '﻿' + [headers, ...rows].map((r) => r.map(csvCell).join(',')).join('\r\n');
}

export function downloadFile(filename: string, content: string, type = 'text/plain') {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function readFileText(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result ?? ''));
    r.onerror = () => reject(r.error);
    r.readAsText(file);
  });
}
