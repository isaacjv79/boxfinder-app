import { isUuid, normalizeQrCode } from './qr.util';

const ID = '3f2b8c1e-9a4d-4e2f-8b7a-1c2d3e4f5a6b';

describe('normalizeQrCode', () => {
  it('trim y minúsculas', () => {
    expect(normalizeQrCode(`  ${ID.toUpperCase()}  \n`)).toBe(ID);
  });

  it('extrae el primer UUID de un texto con más cosas', () => {
    expect(normalizeQrCode(`https://boxfinder.app/c/${ID}?x=1`)).toBe(ID);
    expect(normalizeQrCode(`boxfinder:${ID} ${'a'.repeat(3)}`)).toBe(ID);
  });

  it('decodifica texto URL-encoded', () => {
    expect(normalizeQrCode(encodeURIComponent(`caja ${ID}`))).toBe(ID);
  });

  it('sin UUID devuelve el texto limpio', () => {
    expect(normalizeQrCode('  CODIGO-VIEJO ')).toBe('codigo-viejo');
    expect(isUuid('codigo-viejo')).toBe(false);
    expect(isUuid(ID)).toBe(true);
  });
});
