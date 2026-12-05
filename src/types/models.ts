export type DocumentKind = 'invoice' | 'estimate';

export interface Client {
  id: string;
  name: string;
  email?: string;
  phone?: string;
  address?: string; // calle y número
  colonia?: string;
  zip?: string; // código postal
  city?: string; // ciudad o municipio
  state?: string; // estado
  rfc?: string;
  notes?: string;
  createdAt?: string;
}

export interface Article {
  id: string;
  name: string;
  description?: string;
  price: number;
  unit?: string;
  sku?: string;
  category?: string;
  presentation?: string;
  hasPhoto?: boolean; // la foto se guarda aparte (IndexedDB) con la clave = id
  ivaRate?: number; // 16 (por defecto) o 0 = tasa 0%
  timesUsed?: number;
  lastUsed?: string;
}

export interface LineItem {
  id: string;
  articleId?: string;
  name: string;
  rate: number;
  qty: number;
  presentation?: string; // ej. 500 ml, 1 L, frasco 100 ml
  // 'pct' = porcentaje, 'amount' = pesos a descontar, 'final' = precio final por unidad (discountValue = ese precio)
  discountType?: 'pct' | 'amount' | 'final';
  ivaRate?: number; // 16 (por defecto) o 0 (tasa 0%). Los precios ya incluyen IVA.
  discountValue?: number;
}

export interface TaxLine {
  id: string;
  name: string;
  rate: number; // percentage
}

export interface PaymentRecord {
  id: string;
  date: string; // ISO
  amount: number;
  method?: string;
  notes?: string;
}

export interface DocHistoryEntry {
  id: string;
  date: string;
  action: string;
}

export interface Document {
  id: string;
  kind: DocumentKind;
  number: string;
  clientId?: string;
  clientName: string;
  issueDate: string; // yyyy-mm-dd
  dueDate?: string;
  items: LineItem[];
  discountPct: number;
  taxes: TaxLine[];
  requestDeposit: boolean;
  depositPct: number;
  notes: string;
  requestSignature: boolean;
  payments: PaymentRecord[];
  status: 'open' | 'closed' | 'paid';
  paidDate?: string;
  invoiceId?: string; // presupuesto ya convertido en esta factura
  sourceEstimateId?: string; // factura generada desde este presupuesto
  createdAt: string;
  history: DocHistoryEntry[];
}

export interface Expense {
  id: string;
  vendor: string;
  amount: number;
  date: string;
  category?: string;
  photo?: string; // data URL
  notes?: string;
}

export interface Settings {
  businessName: string;
  businessAddress: string; // calle y número
  businessColonia?: string;
  businessZip?: string;
  businessCity?: string;
  businessState?: string;
  businessPhone: string;
  businessEmail: string;
  currency: string;
  locale: string;
  invoicePrefix: string;
  estimatePrefix: string;
  nextInvoiceNumber: number;
  nextEstimateNumber: number;
  defaultNotes: string;
  emailMessage: string;
  requestSignatureDefault: boolean;
  defaultTaxRate: number;
  logo?: string; // data URL
  logoSize?: 'sm' | 'md' | 'lg';
  brandColor?: string;
  businessRfc?: string;
  showPhotosInDocs?: boolean;
}

export interface AppState {
  clients: Client[];
  articles: Article[];
  documents: Document[];
  expenses: Expense[];
  settings: Settings;
  freeDocsUsed: number;
  freeDocsLimit: number;
}
