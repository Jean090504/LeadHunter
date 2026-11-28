import 'reflect-metadata';
import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import rateLimit from '@fastify/rate-limit';
import { NestFactory } from '@nestjs/core';
import { FastifyAdapter, NestFastifyApplication } from '@nestjs/platform-fastify';
import { AppModule } from './app.module';

async function bootstrap(): Promise<void> {
  const origin = process.env.WEB_ORIGIN;
  if (!origin) throw new Error('WEB_ORIGIN é obrigatório');
  const app = await NestFactory.create<NestFastifyApplication>(AppModule, new FastifyAdapter({ bodyLimit: 64 * 1024 }));
  await app.register(helmet);
  await app.register(cors, { origin, methods: ['GET', 'POST', 'DELETE'], allowedHeaders: ['Authorization', 'Content-Type'] });
  await app.register(rateLimit, { global: true, max: 60, timeWindow: '1 minute' });
  app.setGlobalPrefix('api/v1');
  await app.listen(Number(process.env.GATEWAY_PORT ?? 3000), '0.0.0.0');
}

void bootstrap();
