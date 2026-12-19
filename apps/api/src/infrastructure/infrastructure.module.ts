import { Global, Module } from '@nestjs/common';
import { EmailAdapterRegistry } from './email.adapter.js';
import { IntegrationRegistryService } from './external-adapters.js';
import { OutboxDomainConsumersService } from './outbox-domain-consumers.service.js';
import { OutboxRelayService } from './outbox-relay.service.js';
import { PaymentGatewayRegistry } from './payment-gateway.adapter.js';
import { RedisService } from './redis.service.js';
import { S3CompatibleStorageAdapter } from './storage.adapter.js';

@Global()
@Module({
  providers: [
    RedisService,
    OutboxRelayService,
    OutboxDomainConsumersService,
    S3CompatibleStorageAdapter,
    EmailAdapterRegistry,
    PaymentGatewayRegistry,
    IntegrationRegistryService,
  ],
  exports: [
    RedisService,
    OutboxRelayService,
    OutboxDomainConsumersService,
    S3CompatibleStorageAdapter,
    EmailAdapterRegistry,
    PaymentGatewayRegistry,
    IntegrationRegistryService,
  ],
})
export class InfrastructureModule {}
