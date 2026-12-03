import {describeApiError, isTimeoutError, isOfflineError, isTransientError} from '../errors';

const axiosErr = (status?: number, data?: unknown, code?: string) => ({
  isAxiosError: true,
  code,
  message: code === 'ECONNABORTED' ? 'timeout of 30000ms exceeded' : 'Network Error',
  response: status === undefined ? undefined : {status, data},
});

describe('describeApiError', () => {
  it('clasifica por status', () => {
    expect(describeApiError(axiosErr(401, {})).kind).toBe('auth');
    expect(describeApiError(axiosErr(403, {})).kind).toBe('forbidden');
    expect(describeApiError(axiosErr(404, {})).kind).toBe('notFound');
    expect(describeApiError(axiosErr(409, {})).kind).toBe('conflict');
    expect(describeApiError(axiosErr(400, {})).kind).toBe('validation');
    expect(describeApiError(axiosErr(429, {})).kind).toBe('rateLimit');
    expect(describeApiError(axiosErr(503, {})).kind).toBe('server');
    expect(describeApiError(axiosErr(418, {})).kind).toBe('unknown');
  });

  it('distingue timeout de sin conexión', () => {
    const t = axiosErr(undefined, undefined, 'ECONNABORTED');
    const n = axiosErr(undefined, undefined, 'ERR_NETWORK');
    expect(describeApiError(t).kind).toBe('timeout');
    expect(describeApiError(n).kind).toBe('network');
    expect(isTimeoutError(t)).toBe(true);
    expect(isOfflineError(t)).toBe(false);
    expect(isOfflineError(n)).toBe(true);
  });

  it('isTransientError: sin red, timeout o 408; no otros status', () => {
    expect(isTransientError(axiosErr(undefined, undefined, 'ECONNABORTED'))).toBe(true);
    expect(isTransientError(axiosErr(undefined, undefined, 'ERR_NETWORK'))).toBe(true);
    expect(isTransientError(axiosErr(408, {}))).toBe(true);
    expect(isTransientError(axiosErr(503, {}))).toBe(false);
    expect(isTransientError(new Error('x'))).toBe(false);
  });

  it('usa el message del backend (string, array) y traduce los conocidos', () => {
    const conflict = describeApiError(
      axiosErr(409, {statusCode: 409, message: 'Ese QR ya está en uso', error: 'Conflict'}),
    );
    expect(conflict).toEqual({kind: 'conflict', status: 409, message: 'Ese QR ya está en uso'});
    const v = describeApiError(axiosErr(400, {message: ['name should not be empty', 'row must be a number']}));
    expect(v.message).toBe('name should not be empty\nrow must be a number');
    expect(describeApiError(axiosErr(429, {message: 'ThrottlerException: Too Many Requests'})).message).toBe(
      'Demasiados intentos. Espera un momento e inténtalo de nuevo.',
    );
  });

  it('en 5xx no muestra el texto del servidor', () => {
    expect(describeApiError(axiosErr(500, {message: 'stack trace...'})).message).toBe(
      'Error del servidor. Inténtalo más tarde.',
    );
  });

  it('errores que no son de axios', () => {
    expect(describeApiError(new Error('Sin conexión y X')).message).toBe('Sin conexión y X');
    expect(describeApiError('raro').kind).toBe('unknown');
  });
});
