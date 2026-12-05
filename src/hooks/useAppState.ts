import { useEffect, useState } from 'react';
import { loadState, persist } from '@/lib/store';
import type { AppState } from '@/types/models';

export function useAppState(): [AppState, (updater: (s: AppState) => AppState) => void] {
  const [state, setState] = useState<AppState>(() => loadState());

  useEffect(() => {
    const handler = () => setState(loadState());
    window.addEventListener('app-state-changed', handler);
    return () => window.removeEventListener('app-state-changed', handler);
  }, []);

  const update = (updater: (s: AppState) => AppState) => {
    const next = updater(loadState());
    persist(next);
    setState(next);
  };

  return [state, update];
}
