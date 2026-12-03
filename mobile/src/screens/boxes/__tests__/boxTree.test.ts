import { groupByLocation, parentCandidates, splitPath } from '../boxTree';
import type { Container } from '../../../types';

const box = (over: Partial<Container>): Container =>
  ({
    id: 'x',
    name: 'Caja',
    parentId: null,
    column: null,
    row: null,
    ...over,
  } as Container);

describe('splitPath', () => {
  it('parte la ruta y limpia tramos vacíos', () => {
    expect(splitPath('Garaje > Estante > Caja')).toEqual([
      'Garaje',
      'Estante',
      'Caja',
    ]);
    expect(splitPath(' Garaje  >  Caja ')).toEqual(['Garaje', 'Caja']);
    expect(splitPath('')).toEqual([]);
    expect(splitPath(null)).toEqual([]);
  });
});

describe('orden alfabético en español', () => {
  it('ordena con acentos y ñ como en español', () => {
    const list = [
      box({ id: '1', name: 'Ñandú' }),
      box({ id: '2', name: 'Árbol' }),
      box({ id: '3', name: 'nube' }),
      box({ id: '4', name: 'Zapato' }),
    ];
    expect(parentCandidates(list).map(c => c.name)).toEqual([
      'Árbol',
      'nube',
      'Ñandú',
      'Zapato',
    ]);
  });
  it('parentCandidates excluye la caja y sus descendientes', () => {
    const list = [
      box({ id: 'a', name: 'A' }),
      box({ id: 'b', name: 'B', parentId: 'a' }),
      box({ id: 'c', name: 'C', parentId: 'b' }),
      box({ id: 'd', name: 'D' }),
    ];
    expect(parentCandidates(list, 'a').map(c => c.id)).toEqual(['d']);
  });
  it('groupByLocation deja las cajas sin ubicación al final', () => {
    const list = [
      box({ id: '1', name: 'B', column: 'A', row: 1 }),
      box({ id: '2', name: 'Suelta' }),
      box({ id: '3', name: 'A', column: 'A', row: 1 }),
    ];
    const sections = groupByLocation(list);
    expect(sections.map(s => s.key)).toEqual(['A1', '__none__']);
    expect(sections[0].data.map(c => c.name)).toEqual(['A', 'B']);
  });
});
