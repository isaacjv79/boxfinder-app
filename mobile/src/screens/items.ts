import type { Item } from '../types';

/** Imagen ligera para listas (miniatura o URL remota); '' si no hay. */
export function itemThumb(item: Pick<Item, 'thumbnailUrl' | 'imageUrl'>): string {
  return item.thumbnailUrl || item.imageUrl || '';
}
