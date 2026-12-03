import { useCallback, useEffect, useState } from 'react';
import { onStorageScopeChange, readJson, writeJson } from '../../services/storageScope';

/** Llave propia, con alcance de servidor + usuario (no se mezclan cuentas). */
const KEY = 'find:recentSearches';
const MAX = 8;

function normalize(list: unknown): string[] {
  return Array.isArray(list)
    ? list.filter((q): q is string => typeof q === 'string').slice(0, MAX)
    : [];
}

/** Búsquedas recientes locales: máximo 8, la más nueva primero, sin duplicados. */
export function useRecentSearches() {
  const [recent, setRecent] = useState<string[]>([]);

  const load = useCallback(async () => {
    setRecent(normalize(await readJson<unknown>(KEY, [])));
  }, []);

  useEffect(() => {
    load();
    return onStorageScopeChange(() => {
      load();
    });
  }, [load]);

  const persist = useCallback((next: string[]) => {
    setRecent(next);
    writeJson(KEY, next);
  }, []);

  const add = useCallback(
    (query: string) => {
      const q = query.trim();
      if (!q) {
        return;
      }
      setRecent(prev => {
        const next = [
          q,
          ...prev.filter(p => p.toLowerCase() !== q.toLowerCase()),
        ].slice(0, MAX);
        writeJson(KEY, next);
        return next;
      });
    },
    [],
  );

  const remove = useCallback(
    (query: string) => {
      setRecent(prev => {
        const next = prev.filter(p => p !== query);
        writeJson(KEY, next);
        return next;
      });
    },
    [],
  );

  const clear = useCallback(() => persist([]), [persist]);
  /** Devuelve una lista borrada (acción «Deshacer» del aviso). */
  const restore = useCallback(
    (list: string[]) => persist(normalize(list)),
    [persist],
  );

  return { recent, add, remove, clear, restore };
}
