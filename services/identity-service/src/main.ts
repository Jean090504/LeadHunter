import 'reflect-metadata';
import helmet from '@fastify/helmet';
import rateLimit from '@fastify/rate-limit';
import { NestFactory } from '@nestjs/core';
import { FastifyAdapter, NestFastifyApplication } from '@nestjs/platform-fastify';
import { AppModule } from './app.module';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create<NestFastifyApplication>(AppModule, new FastifyAdapter({ bodyLimit: 64 * 1024 }));
  await app.register(helmet);
  await app.register(rateLimit, { global: true, max: 30, timeWindow: '1 minute' });
  app.setGlobalPrefix('api/v1');
  await app.listen(Number(process.env.IDENTITY_PORT ?? 3001), '0.0.0.0');
}

void bootstrap();
