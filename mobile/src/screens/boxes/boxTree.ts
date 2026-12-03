import type { Container } from '../../types';
import { isTempId } from '../../services/ids';

/** Orden alfabético en español; se crea una vez (localeCompare crea uno por llamada). */
const collator = new Intl.Collator('es');

/** Columnas del estante: A–H completas al crear y al editar (bug 5). */
export const COLUMNS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'] as const;

/** Fila válida: entero ≥ 1. Devuelve el número o null. */
export function parseRow(value: string): number | null {
  if (!/^\d+$/.test(value.trim())) {
    return null;
  }
  const n = parseInt(value, 10);
  return Number.isFinite(n) && n >= 1 ? n : null;
}

/** Ids de todas las cajas que cuelgan (a cualquier profundidad) de `id`. */
function descendantIds(containers: Container[], id: string): Set<string> {
  const byParent = new Map<string, string[]>();
  containers.forEach(c => {
    if (c.parentId) {
      const list = byParent.get(c.parentId) ?? [];
      list.push(c.id);
      byParent.set(c.parentId, list);
    }
  });
  const out = new Set<string>();
  const stack = [id];
  while (stack.length) {
    const current = stack.pop() as string;
    (byParent.get(current) ?? []).forEach(child => {
      if (!out.has(child)) {
        out.add(child);
        stack.push(child);
      }
    });
  }
  return out;
}

/**
 * Cajas que pueden ser padre (bug 6): sin temporales (el servidor no las
 * conoce), sin la propia caja y sin sus descendientes (evita ciclos).
 */
export function parentCandidates(
  containers: Container[],
  selfId?: string,
): Container[] {
  const excluded = selfId ? descendantIds(containers, selfId) : new Set();
  return containers
    .filter(
      c => !isTempId(c.id) && c.id !== selfId && !excluded.has(c.id),
    )
    .sort((a, b) => collator.compare(a.name, b.name));
}

/**
 * Ruta del servidor («Garaje > Estante > Caja») → nombres sin espacios sobrantes
 * ni tramos vacíos. La caja propia es el último.
 */
export function splitPath(path: string | null | undefined): string[] {
  return (path ?? '')
    .split(' > ')
    .map(s => s.trim())
    .filter(Boolean);
}

/** Quita acentos y pasa a minúsculas para buscar. */
export function normalize(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase();
}

export type BoxSection = {
  key: string;
  column: string | null;
  row: number | null;
  data: Container[];
};

/**
 * Orden de árbol dentro de una sección: cada caja va seguida de sus hijas
 * (ya ordenadas por nombre), para que «Dentro de X» quede justo bajo X.
 */
function treeOrder(sorted: Container[]): Container[] {
  const ids = new Set(sorted.map(c => c.id));
  const children = new Map<string, Container[]>();
  sorted.forEach(c => {
    if (c.parentId && ids.has(c.parentId)) {
      children.set(c.parentId, [...(children.get(c.parentId) ?? []), c]);
    }
  });
  const out: Container[] = [];
  const seen = new Set<string>();
  const visit = (c: Container) => {
    if (seen.has(c.id)) {
      return;
    }
    seen.add(c.id);
    out.push(c);
    (children.get(c.id) ?? []).forEach(visit);
  };
  sorted
    .filter(c => !c.parentId || !ids.has(c.parentId))
    .forEach(visit);
  sorted.forEach(visit); // ciclos imposibles, pero nada se pierde
  return out;
}

/** Agrupa por ubicación (columna + fila); las cajas sin ubicación van al final. */
export function groupByLocation(containers: Container[]): BoxSection[] {
  const map = new Map<string, BoxSection>();
  const loose: Container[] = [];
  containers.forEach(c => {
    if (!c.column || !c.row) {
      loose.push(c);
      return;
    }
    const key = `${c.column}${c.row}`;
    const section = map.get(key) ?? {
      key,
      column: c.column,
      row: c.row,
      data: [],
    };
    section.data.push(c);
    map.set(key, section);
  });
  const byName = (a: Container, b: Container) =>
    collator.compare(a.name, b.name);
  const sections = [...map.values()].sort((a, b) =>
    a.column === b.column
      ? (a.row ?? 0) - (b.row ?? 0)
      : (a.column ?? '').localeCompare(b.column ?? ''),
  );
  sections.forEach(s => {
    s.data = treeOrder(s.data.sort(byName));
  });
  if (loose.length) {
    sections.push({
      key: '__none__',
      column: null,
      row: null,
      data: loose.sort(byName),
    });
  }
  return sections;
}
