import { ConfigService } from '@nestjs/config';

export const MIN_JWT_SECRET_LENGTH = 32;
export const DEFAULT_JWT_EXPIRES_IN = '30d';

/** Aborta el arranque si JWT_SECRET falta o es corto. Nunca hay secreto por defecto. */
export function getJwtSecret(config: ConfigService): string {
  const secret = config.get<string>('JWT_SECRET');
  if (!secret || secret.length < MIN_JWT_SECRET_LENGTH) {
    throw new Error(
      `JWT_SECRET falta o mide menos de ${MIN_JWT_SECRET_LENGTH} caracteres; la API no arranca sin él.`,
    );
  }
  return secret;
}

export function getJwtExpiresIn(config: ConfigService): string {
  return config.get<string>('JWT_EXPIRES_IN') || DEFAULT_JWT_EXPIRES_IN;
}
