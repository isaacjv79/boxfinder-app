# BoxFinder API

NestJS 11 + Prisma 6 + PostgreSQL 15. Inventario de cajas con QR, artículos con
foto analizada por IA (Claude), equipos y préstamos. Prefijo de rutas: `/api`.

## Desarrollo

```bash
npm install
cp .env.example .env   # llena DATABASE_URL y JWT_SECRET (>= 32 caracteres)
npx prisma migrate deploy
npm run start:dev
```

## Pruebas

```bash
npx tsc --noEmit -p tsconfig.json
npm run build
npx jest
```

## Producción (Docker)

- `docker compose up -d --build` con un `.env` junto al compose (`JWT_SECRET`,
  `POSTGRES_PASSWORD`, `ANTHROPIC_API_KEY`, opcional Cloudinary). Ver `.env.example`.
- La API no arranca sin `JWT_SECRET` de 32+ caracteres.
- `start.sh` aplica migraciones (`prisma migrate deploy`, versión fijada) y arranca.
- Salud: `GET /api/health` → 200 `{status:'ok'}` o 503 si la base no responde.

## Fotos

Sin Cloudinary, la foto se guarda como data URL en `Item.imageUrl` y una miniatura
JPEG (240 px) en `thumbnailUrl`. Listas y detalle de caja devuelven solo la miniatura
(`hasFullImage: true`); la foto completa sale en `GET /api/items/:id`.

Reparar fotos viejas (prefijo duplicado, mime erróneo, sin miniatura):

```bash
node dist/scripts/backfill-images.js          # simulación, no escribe
node dist/scripts/backfill-images.js --apply  # escribe
```

## Límites

- 120 peticiones/min por IP; `/auth/login` y `/auth/register`: 10/min.
- Cuerpo JSON: 15 MB (imagen base64 hasta ~12 MB).
