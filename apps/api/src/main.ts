import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import helmet from 'helmet';
import { Logger } from 'nestjs-pino';
import { AppModule } from './app.module';
import { AllExceptionsFilter } from './common/all-exceptions.filter';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    bufferLogs: true,
  });

  app.useLogger(app.get(Logger));
  app.use(helmet());
  app.setGlobalPrefix('api');
  app.enableCors({
    origin:
      process.env.WEB_ORIGIN ??
      process.env.RENDER_EXTERNAL_URL ??
      'http://localhost:5173',
    credentials: true,
    methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'x-request-id'],
  });
  app.useGlobalFilters(new AllExceptionsFilter());
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  serveWebApp(app);

  const port = Number(process.env.PORT ?? 3001);
  await app.listen(port);
  app.get(Logger).log(`BMS API listening on http://localhost:${port}/api`);
}

/**
 * All-in-one deployment: when the web client has been built (`apps/web/dist`),
 * serve it from this same Nest server so the SPA and API share an origin.
 * Every API route keeps its `/api` prefix and guards — this only handles the
 * SPA shell and its static assets, and falls back to `index.html` so
 * client-side (BrowserRouter) deep links resolve correctly.
 */
function serveWebApp(app: NestExpressApplication): void {
  const webDist = join(__dirname, '..', '..', '..', 'web', 'dist');
  const indexHtml = join(webDist, 'index.html');

  if (!existsSync(indexHtml)) {
    return;
  }

  app.useStaticAssets(webDist);

  const server = app.getHttpAdapter().getInstance();
  server.get(
    /^\/(?!api(\/|$)).*/i,
    (_req: unknown, res: { sendFile: (path: string) => void }) => {
      res.sendFile(indexHtml);
    },
  );
}

bootstrap();
