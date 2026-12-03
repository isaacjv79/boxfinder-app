import {
  errorText,
  formatBorrowedDate,
  formatLocation,
  isEmail,
  joinError,
} from '../format';
import { boxColorName, isBoxColor } from '../../theme/tokens';

describe('formatBorrowedDate', () => {
  const now = new Date(2026, 11, 3, 15, 0);
  const ago = (days: number) =>
    new Date(2026, 11, 3 - days, 9, 0).toISOString();

  it('sin fecha o fecha inválida → vacío', () => {
    expect(formatBorrowedDate(null, now)).toBe('');
    expect(formatBorrowedDate('no-es-fecha', now)).toBe('');
  });
  it('hoy, ayer, días y semanas', () => {
    expect(formatBorrowedDate(ago(0), now)).toBe('Hoy');
    expect(formatBorrowedDate(ago(1), now)).toBe('Ayer');
    expect(formatBorrowedDate(ago(3), now)).toBe('Hace 3 días');
    expect(formatBorrowedDate(ago(7), now)).toBe('Hace 1 semana');
    expect(formatBorrowedDate(ago(15), now)).toBe('Hace 2 semanas');
  });
  it('un mes o más → fecha local', () => {
    const iso = ago(40);
    expect(formatBorrowedDate(iso, now)).toBe(
      new Date(iso).toLocaleDateString(),
    );
  });
});

describe('joinError / errorText', () => {
  it('añade punto solo si el prefijo no lo trae', () => {
    expect(joinError('No se pudo crear', 'Sin red')).toBe(
      'No se pudo crear. Sin red',
    );
    expect(joinError('No se pudo borrar.', 'Sin red')).toBe(
      'No se pudo borrar. Sin red',
    );
  });
  it('usa el mensaje legible del error', () => {
    expect(errorText('Falló', new Error('x'))).toMatch(/^Falló\. .+/);
  });
});

describe('isEmail', () => {
  it('acepta correos y rechaza lo demás', () => {
    expect(isEmail('ana@caja.mx')).toBe(true);
    expect(isEmail('ana@caja')).toBe(false);
    expect(isEmail('ana caja@x.mx')).toBe(false);
    expect(isEmail('')).toBe(false);
  });
});

describe('formatLocation', () => {
  it('«A1» → «1·A»; lo que no encaja, tal cual', () => {
    expect(formatLocation('A1')).toBe('1·A');
    expect(formatLocation('Garaje')).toBe('Garaje');
    expect(formatLocation(null)).toBe('');
  });
});

describe('isBoxColor / boxColorName', () => {
  it('reconoce la paleta sin distinguir mayúsculas', () => {
    expect(isBoxColor('#f0541e')).toBe(true);
    expect(isBoxColor('#123456')).toBe(false);
    expect(isBoxColor(null)).toBe(false);
    expect(boxColorName('#F0541E')).toBe('Precinto');
    expect(boxColorName('#123456')).toBe('Color personalizado');
    expect(boxColorName(undefined)).toBe('Sin color');
  });
});
