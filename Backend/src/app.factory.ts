import { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { ExpressAdapter } from '@nestjs/platform-express';
import { json } from 'express';
import type { Express } from 'express';
import { AppModule } from 'src/app.module';

export function configureNestApp(app: INestApplication): INestApplication {
  app.use(json({ limit: '10mb' }));

  const config = app.get(ConfigService);
  const corsOrigin = config.get<string>('CORS_ORIGIN') || 'http://localhost:3000';

  app.enableCors({
    origin: corsOrigin.split(',').map((origin) => origin.trim()),
    credentials: true,
  });

  app.enableShutdownHooks();

  return app;
}

export async function createNestApp(
  expressInstance?: Express,
): Promise<INestApplication> {
  const app = expressInstance
    ? await NestFactory.create(
        AppModule.register(),
        new ExpressAdapter(expressInstance),
      )
    : await NestFactory.create(AppModule.register());

  return configureNestApp(app);
}
