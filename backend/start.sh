#!/bin/sh
set -e

echo "Aplicando migraciones..."
# Usa el prisma fijado en dependencies (no descarga otra versión).
./node_modules/.bin/prisma migrate deploy

echo "Iniciando API..."
exec node dist/main.js
