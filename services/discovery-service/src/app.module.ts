import { Module } from '@nestjs/common';
import { AccessService } from './access.service';
import { CompanyController } from './company.controller';
import { HealthController } from './health.controller';
import { PrismaService } from './prisma.service';

@Module({ controllers: [CompanyController, HealthController], providers: [AccessService, PrismaService] })
export class AppModule {}
