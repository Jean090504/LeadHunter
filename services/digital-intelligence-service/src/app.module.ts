import { Module } from '@nestjs/common';
import { WebsiteInspectionController } from './website-inspection.controller';
import { AccessService } from './access.service';
import { WebsiteInspectionService } from './website-inspection.service';
import { CompanySourceService } from './company-source.service';
import { HealthController } from './health.controller';

@Module({ controllers: [WebsiteInspectionController, HealthController], providers: [AccessService, CompanySourceService, WebsiteInspectionService] })
export class AppModule {}
