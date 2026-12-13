'use client';

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
} from 'react';

import type { Entitlements } from '@/lib/saas/entitlements';

interface EntitlementsContextValue {
  entitlements: Entitlements;
  refreshing: boolean;
  refresh: () => Promise<void>;
}

const EntitlementsContext = createContext<EntitlementsContextValue | null>(null);

export function EntitlementsProvider({
  initial,
  children,
}: {
  initial: Entitlements;
  children: React.ReactNode;
}) {
  const [entitlements, setEntitlements] = useState(initial);
  const [refreshing, setRefreshing] = useState(false);

  const refresh = useCallback(async () => {
    setRefreshing(true);

    try {
      const response = await fetch('/api/entitlements', {
        cache: 'no-store',
        headers: { accept: 'application/json' },
      });

      if (!response.ok) return;

      const payload = (await response.json()) as {
        entitlements?: Entitlements;
      };

      if (payload.entitlements) {
        setEntitlements(payload.entitlements);
      }
    } catch {
      // Silencioso: a próxima navegação recarrega do servidor.
    } finally {
      setRefreshing(false);
    }
  }, []);

  const value = useMemo(
    () => ({ entitlements, refreshing, refresh }),
    [entitlements, refresh, refreshing],
  );

  return (
    <EntitlementsContext.Provider value={value}>
      {children}
    </EntitlementsContext.Provider>
  );
}

export function useEntitlements(): EntitlementsContextValue {
  const context = useContext(EntitlementsContext);

  if (!context) {
    throw new Error(
      'useEntitlements deve ser usado dentro de EntitlementsProvider.',
    );
  }

  return context;
}
