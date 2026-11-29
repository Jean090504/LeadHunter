import { Module } from '@nestjs/common';
import { GatewayController } from './gateway.controller';
import { IdentityProxy } from './identity-proxy.service';
import { HealthController } from './health.controller';
import { DiscoveryProxy } from './discovery-proxy.service';
import { CrmProxy } from './crm-proxy.service';

@Module({ controllers: [GatewayController, HealthController], providers: [IdentityProxy, DiscoveryProxy, CrmProxy] })
export class AppModule {}
