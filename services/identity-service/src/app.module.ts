import { Module } from '@nestjs/common';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { OrganizationController } from './organization.controller';
import { PrismaService } from './prisma.service';
import { HealthController } from './health.controller';
import { DataExportController } from './data-export.controller';
import { DataExportService } from './data-export.service';

@Module({ controllers: [AuthController, OrganizationController, DataExportController, HealthController], providers: [AuthService, PrismaService, DataExportService] })
export class AppModule {}
