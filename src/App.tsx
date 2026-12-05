import { useEffect } from 'react';
import { HashRouter, Route, Routes, useNavigate, useParams, useLocation } from 'react-router';
import {
  FileText,
  FileSignature,
  Receipt,
  BarChart3,
  MoreHorizontal,
  Plus,
  Settings,
  Search,
  ChevronLeft,
} from 'lucide-react';
import InvoicesPage from '@/pages/InvoicesPage';
import EstimatesPage from '@/pages/EstimatesPage';
import ExpensesPage from '@/pages/ExpensesPage';
import ReportsPage from '@/pages/ReportsPage';
import MorePage from '@/pages/MorePage';
import DocumentEditorPage from '@/pages/DocumentEditorPage';
import ClientsPage from '@/pages/ClientsPage';
import ArticlesPage from '@/pages/ArticlesPage';
import NewExpensePage from '@/pages/NewExpensePage';
import InvoiceDetailPage from '@/pages/InvoiceDetailPage';
import SettingsSubPage from '@/pages/SettingsSubPage';

export type TabKey = 'invoices' | 'estimates' | 'expenses' | 'reports' | 'more';

const tabs: { key: TabKey; label: string; icon: typeof FileText; path: string }[] = [
  { key: 'invoices', label: 'Facturas', icon: FileText, path: '/' },
  { key: 'estimates', label: 'Presupuestos', icon: FileSignature, path: '/estimates' },
  { key: 'expenses', label: 'Egresos', icon: Receipt, path: '/expenses' },
  { key: 'reports', label: 'Reportes', icon: BarChart3, path: '/reports' },
  { key: 'more', label: 'Más', icon: MoreHorizontal, path: '/more' },
];

function BottomNav({ active }: { active: TabKey }) {
  const navigate = useNavigate();
  return (
    <nav className="fixed bottom-0 left-0 right-0 z-40 bg-card border-t border-border pb-safe">
      <div className="max-w-lg mx-auto flex items-stretch justify-between px-1">
        {tabs.map((t) => {
          const Icon = t.icon;
          const isActive = active === t.key;
          return (
            <button
              key={t.key}
              onClick={() => navigate(t.path)}
              className="flex flex-col items-center justify-center gap-0.5 flex-1 py-2 min-h-[56px] text-muted-foreground active:opacity-70"
              aria-current={isActive ? 'page' : undefined}
            >
              <Icon
                className={`h-6 w-6 ${isActive ? 'text-primary fill-primary/15' : ''}`}
                strokeWidth={isActive ? 2.2 : 1.8}
              />
              <span className={`text-[11px] leading-none ${isActive ? 'text-primary font-semibold' : ''}`}>
                {t.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}

function Fab({ onClick, label }: { onClick: () => void; label?: string }) {
  return (
    <button
      onClick={onClick}
      aria-label={label ?? 'Nuevo'}
      className="fixed z-40 bottom-20 right-4 md:right-[max(1rem,calc(50%-20rem))] h-14 w-14 rounded-full bg-primary text-primary-foreground shadow-lg shadow-primary/40 flex items-center justify-center active:scale-95 transition-transform"
    >
      <Plus className="h-7 w-7" strokeWidth={2.5} />
    </button>
  );
}

function Header({
  title,
  showSettings,
  showSearch,
  tabs: headerTabs,
  activeTab,
  onTabChange,
  onBack,
}: {
  title: string;
  showSettings?: boolean;
  showSearch?: boolean;
  tabs?: string[];
  activeTab?: number;
  onTabChange?: (i: number) => void;
  onBack?: () => void;
}) {
  const navigate = useNavigate();
  return (
    <header className="sticky top-0 z-30 bg-primary text-primary-foreground">
      <div className="max-w-lg mx-auto">
        <div className="flex items-center justify-between h-14 px-2">
          <div className="flex items-center">
            {onBack ? (
              <button
                onClick={onBack}
                className="h-11 w-11 flex items-center justify-center rounded-full active:bg-white/10"
                aria-label="Atrás"
              >
                <ChevronLeft className="h-7 w-7" />
              </button>
            ) : showSettings ? (
              <button
                onClick={() => navigate('/more')}
                className="h-11 w-11 flex items-center justify-center rounded-full active:bg-white/10"
                aria-label="Ajustes"
              >
                <Settings className="h-6 w-6" />
              </button>
            ) : (
              <div className="w-11" />
            )}
          </div>
          <h1 className="text-lg font-semibold truncate px-1">{title}</h1>
          <div className="flex items-center">
            {showSearch ? (
              <button
                className="h-11 w-11 flex items-center justify-center rounded-full active:bg-white/10"
                aria-label="Buscar"
              >
                <Search className="h-6 w-6" />
              </button>
            ) : (
              <div className="w-11" />
            )}
          </div>
        </div>
        {headerTabs && (
          <div className="flex">
            {headerTabs.map((t, i) => (
              <button
                key={t}
                onClick={() => onTabChange?.(i)}
                className={`flex-1 pb-2 pt-1 text-[17px] relative ${
                  activeTab === i ? 'font-semibold' : 'opacity-70'
                }`}
              >
                {t}
                {activeTab === i && (
                  <span className="absolute bottom-0 left-4 right-4 h-1 rounded-t-full bg-white" />
                )}
              </button>
            ))}
          </div>
        )}
      </div>
    </header>
  );
}

function InvoiceDetailRoute() {
  const { id } = useParams();
  return <InvoiceDetailPage id={id!} />;
}

function EditorRoute() {
  const { id } = useParams();
  const location = useLocation();
  const kind = (location.state as { kind?: string } | null)?.kind === 'estimate' ? 'estimate' : 'invoice';
  return <DocumentEditorPage docId={id} kind={kind} />;
}

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

export default function App() {
  return (
    <HashRouter>
      <ScrollToTop />
      <div className="min-h-100dvh bg-background">
        <Routes>
          <Route path="/" element={<InvoicesPage header={Header} fab={Fab} nav={BottomNav} />} />
          <Route path="/invoices/:id" element={<InvoiceDetailRoute />} />
          <Route path="/estimates" element={<EstimatesPage header={Header} fab={Fab} nav={BottomNav} />} />
          <Route path="/expenses" element={<ExpensesPage header={Header} fab={Fab} nav={BottomNav} />} />
          <Route path="/reports" element={<ReportsPage header={Header} nav={BottomNav} />} />
          <Route path="/more" element={<MorePage header={Header} nav={BottomNav} />} />
          <Route path="/doc/new" element={<EditorRoute />} />
          <Route path="/doc/:id" element={<EditorRoute />} />
          <Route path="/clients" element={<ClientsPage header={Header} />} />
          <Route path="/articles" element={<ArticlesPage header={Header} />} />
          <Route path="/expenses/new" element={<NewExpensePage header={Header} />} />
          <Route path="/settings/:section" element={<SettingsSubPage header={Header} />} />
          <Route path="*" element={<InvoicesPage header={Header} fab={Fab} nav={BottomNav} />} />
        </Routes>
      </div>
    </HashRouter>
  );
}
