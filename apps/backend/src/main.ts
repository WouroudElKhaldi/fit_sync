import * as dotenv from 'dotenv';
import { dirname, join, resolve } from 'path';

dotenv.config({ path: [resolve(process.cwd(), '.env'), resolve(process.cwd(), '../../.env')], quiet: true });

import compression from 'compression';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module';
import { jwtSecret } from './auth/token.service';
import { mkdirSync } from 'fs';
import { allowedOrigins } from './common/origins';
import { UPLOADS } from './files/files.service';

async function bootstrap() {
  jwtSecret(); // Stop now with a clear message, not at the first sign-in.
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  if (process.env.TRUST_PROXY) app.set('trust proxy', Number(process.env.TRUST_PROXY));
  app.disable('x-powered-by');
  app.use(compression());
  const library = join(dirname(require.resolve('@fitsync/database/package.json')), 'library');
  app.useStaticAssets(join(library, 'photos'), { prefix: '/library-photos/', maxAge: '7d', index: false });
  mkdirSync(UPLOADS, { recursive: true });
  app.useStaticAssets(UPLOADS, {
    prefix: '/files/', maxAge: '30d', index: false, dotfiles: 'ignore',
    setHeaders: (res: { setHeader(name: string, value: string): void }, path: string) => {
      // Somebody else's file: the browser must not run it or guess what it is.
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Content-Security-Policy', "default-src 'none'; sandbox");
      res.setHeader('Cache-Control', 'private, max-age=2592000');
      if (!/\.(jpg|png|gif|webp|mp4|mov|mp3|m4a)$/.test(path)) res.setHeader('Content-Disposition', 'attachment');
    },
  });
  app.enableCors({ origin: allowedOrigins() });
  app.enableShutdownHooks();
  await app.listen(process.env.PORT ?? 3000, '0.0.0.0');
}
void bootstrap();
