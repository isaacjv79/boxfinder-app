import { NestFactory } from '@nestjs/core';
import { Logger, ValidationPipe } from '@nestjs/common';
import { NestExpressApplication } from '@nestjs/platform-express';
import { json, urlencoded } from 'express';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    bodyParser: false,
  });

  // Detrás de nginx: la IP real viene en X-Forwarded-For (rate limiting).
  app.set('trust proxy', 1);

  // Fotos en base64: hasta ~12 MB de texto por artículo.
  app.use(json({ limit: '15mb' }));
  app.use(urlencoded({ extended: true, limit: '15mb' }));

  // Enable CORS for mobile app
  app.enableCors({
    origin: true,
    credentials: true,
  });

  // whitelist quita campos desconocidos sin rechazar (clientes viejos).
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
    }),
  );

  app.setGlobalPrefix('api');
  app.enableShutdownHooks();

  const port = process.env.PORT ?? 3000;
  await app.listen(port);

  new Logger('Bootstrap').log(`BoxFinder API escuchando en el puerto ${port}`);
}
void bootstrap();
