import { Module } from '@nestjs/common';
import { AccessService } from './access.service';
import { CompanyController } from './company.controller';
import { HealthController } from './health.controller';
import { PrismaService } from './prisma.service';
import { SuppressionService } from './suppression.service';

@Module({ controllers: [CompanyController, HealthController], providers: [AccessService, PrismaService, SuppressionService] })
export class AppModule {}
