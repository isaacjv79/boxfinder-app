import sharp from 'sharp';
import {
  cleanStoredDataUrl,
  declaredMime,
  detectImageMime,
  InvalidImageError,
  makeThumbnailDataUrl,
  normalizeImage,
  stripDataUrlPrefix,
} from './image.util';

describe('image.util', () => {
  let pngB64: string;
  let jpegB64: string;

  beforeAll(async () => {
    const base = sharp({
      create: { width: 800, height: 400, channels: 3, background: '#3366cc' },
    });
    pngB64 = (await base.clone().png().toBuffer()).toString('base64');
    jpegB64 = (await base.clone().jpeg().toBuffer()).toString('base64');
  });

  it('sin prefijo: deja el base64 igual', () => {
    expect(stripDataUrlPrefix(jpegB64)).toBe(jpegB64);
  });

  it('prefijo simple: lo quita', () => {
    expect(stripDataUrlPrefix(`data:image/jpeg;base64,${jpegB64}`)).toBe(jpegB64);
  });

  it('prefijo doble: quita ambos y reporta el mime interno', () => {
    const doubled = `data:image/jpeg;base64,data:image/png;base64,${pngB64}`;
    expect(stripDataUrlPrefix(doubled)).toBe(pngB64);
    expect(declaredMime(doubled)).toBe('image/png');
  });

  it('detecta png y jpeg por magic bytes', () => {
    expect(detectImageMime(Buffer.from(pngB64, 'base64'))).toBe('image/png');
    expect(detectImageMime(Buffer.from(jpegB64, 'base64'))).toBe('image/jpeg');
  });

  it('normalizeImage: png con prefijo doble y mime falso → un solo prefijo png', async () => {
    const img = await normalizeImage(
      `data:image/jpeg;base64,data:image/png;base64,${pngB64}`,
    );
    expect(img.mime).toBe('image/png');
    expect(img.base64).toBe(pngB64);
    expect(img.dataUrl).toBe(`data:image/png;base64,${pngB64}`);
    expect(img.dataUrl.match(/data:/g)).toHaveLength(1);
  });

  it('normalizeImage: jpeg sin prefijo', async () => {
    const img = await normalizeImage(jpegB64);
    expect(img.mime).toBe('image/jpeg');
    expect(img.dataUrl.startsWith('data:image/jpeg;base64,')).toBe(true);
  });

  it('normalizeImage: rechaza basura', async () => {
    await expect(normalizeImage('no es una imagen!!')).rejects.toBeInstanceOf(
      InvalidImageError,
    );
    await expect(
      normalizeImage(Buffer.from('hola mundo, no soy imagen').toString('base64')),
    ).rejects.toBeInstanceOf(InvalidImageError);
  });

  it('miniatura JPEG de 240 px en el lado mayor', async () => {
    const thumb = await makeThumbnailDataUrl(Buffer.from(pngB64, 'base64'));
    expect(thumb.startsWith('data:image/jpeg;base64,')).toBe(true);
    const meta = await sharp(Buffer.from(stripDataUrlPrefix(thumb), 'base64')).metadata();
    expect(Math.max(meta.width ?? 0, meta.height ?? 0)).toBe(240);
  });

  it('cleanStoredDataUrl corrige prefijo doble sin decodificar todo', () => {
    expect(
      cleanStoredDataUrl(`data:image/jpeg;base64,data:image/png;base64,${pngB64}`),
    ).toBe(`data:image/png;base64,${pngB64}`);
  });
});
