import { Module } from '@nestjs/common';
import { AccessService } from './access.service';
import { CompanyController } from './company.controller';
import { HealthController } from './health.controller';
import { PrismaService } from './prisma.service';
import { SuppressionService } from './suppression.service';
import { CompanyExportController } from './company-export.controller';
import { CompanyExportService } from './company-export.service';
import { OsmCandidateController } from './osm-candidate.controller';

@Module({ controllers: [CompanyController, CompanyExportController, OsmCandidateController, HealthController], providers: [AccessService, PrismaService, SuppressionService, CompanyExportService] })
export class AppModule {}
