import 'reflect-metadata';
import helmet from '@fastify/helmet';
import rateLimit from '@fastify/rate-limit';
import { NestFactory } from '@nestjs/core';
import { FastifyAdapter, NestFastifyApplication } from '@nestjs/platform-fastify';
import { AppModule } from './app.module';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create<NestFastifyApplication>(AppModule, new FastifyAdapter({ bodyLimit: 4 * 1024 }));
  await app.register(helmet);
  // Limite por instância; o orçamento distribuído permanece pendente antes da produção pública.
  await app.register(rateLimit, { global: true, max: 10, timeWindow: '1 minute' });
  app.setGlobalPrefix('api/v1');
  await app.listen(Number(process.env.DIGITAL_INTELLIGENCE_PORT ?? 3004), '0.0.0.0');
}
void bootstrap();
