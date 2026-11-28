import { Module } from '@nestjs/common';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { OrganizationController } from './organization.controller';
import { PrismaService } from './prisma.service';
import { HealthController } from './health.controller';

@Module({ controllers: [AuthController, OrganizationController, HealthController], providers: [AuthService, PrismaService] })
export class AppModule {}
