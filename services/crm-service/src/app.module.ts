import { Module } from '@nestjs/common';
import { AccessService } from './access.service';
import { HealthController } from './health.controller';
import { LeadController } from './lead.controller';
import { InteractionController } from './interaction.controller';
import { PrismaService } from './prisma.service';

@Module({ controllers: [LeadController, InteractionController, HealthController], providers: [AccessService, PrismaService] })
export class AppModule {}
