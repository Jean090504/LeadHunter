import { Module } from '@nestjs/common';
import { WebsiteInspectionController } from './website-inspection.controller';
import { AccessService } from './access.service';
import { WebsiteInspectionService } from './website-inspection.service';

@Module({ controllers: [WebsiteInspectionController], providers: [AccessService, WebsiteInspectionService] })
export class AppModule {}
