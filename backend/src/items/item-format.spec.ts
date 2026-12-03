import { formatItem, ItemWithImage } from './item-format';

const base: ItemWithImage = {
  id: 'i1',
  name: 'Suéter',
  description: null,
  category: 'ropa',
  imageUrl: 'data:image/jpeg;base64,AAAA',
  thumbnailUrl: 'data:image/jpeg;base64,THUMB',
  aiTags: ['azul'],
  aiConfidence: 0.9,
  containerId: 'c1',
  isBorrowed: false,
  borrowedTo: null,
  borrowedAt: null,
  borrowedNote: null,
  createdAt: new Date(0),
  updatedAt: new Date(0),
  container: { name: 'Caja', location: 'A1' },
};

describe('formatItem (contrato C1/C2)', () => {
  it('data URL en listas → miniatura y hasFullImage', () => {
    const f = formatItem(base);
    expect(f.imageUrl).toBe(base.thumbnailUrl);
    expect(f.hasFullImage).toBe(true);
    expect(f.containerName).toBe('Caja');
  });

  it('data URL sin miniatura → cadena vacía', () => {
    expect(formatItem({ ...base, thumbnailUrl: null }).imageUrl).toBe('');
  });

  it('full devuelve la imagen completa', () => {
    expect(formatItem(base, { full: true }).imageUrl).toBe(base.imageUrl);
  });

  it('URL http va tal cual', () => {
    const f = formatItem({ ...base, imageUrl: 'https://res.cloudinary.com/x/y.jpg' });
    expect(f.imageUrl).toBe('https://res.cloudinary.com/x/y.jpg');
    expect(f.hasFullImage).toBe(false);
  });

  it('expone exactamente los campos del contrato', () => {
    expect(Object.keys(formatItem(base)).sort()).toEqual(
      [
        'id', 'name', 'description', 'category', 'imageUrl', 'thumbnailUrl',
        'hasFullImage', 'aiTags', 'aiConfidence', 'containerId', 'containerName',
        'containerLocation', 'isBorrowed', 'borrowedTo', 'borrowedAt',
        'borrowedNote', 'createdAt', 'updatedAt',
      ].sort(),
    );
  });
});
