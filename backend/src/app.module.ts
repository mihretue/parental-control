import { Global, Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { ScheduleModule } from '@nestjs/schedule';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AdminController } from './admin/admin.controller';
import { AlertsController } from './alerts/alerts.controller';
import { AlertNotifier } from './alerts/alert-notifier.service';
import { AlertsQueryService } from './alerts/alerts-query.service';
import { AlertsService } from './alerts/alerts.service';
import { AuthController } from './auth/auth.controller';
import { AuthService } from './auth/auth.service';
import { DeviceAuthGuard, ParentAuthGuard, RolesGuard } from './auth/guards';
import { BillingController } from './billing/billing.controller';
import { BillingService } from './billing/billing.service';
import { ChapaClient } from './billing/chapa.client';
import { PaymentsService } from './billing/payments.service';
import { BlocklistsService } from './blocklists/blocklists.service';
import { ChildReportsController } from './children/child-reports.controller';
import { ChildReportsService } from './children/child-reports.service';
import { ChildRulesController } from './children/child-rules.controller';
import { ChildrenController } from './children/children.controller';
import { ChildrenService } from './children/children.service';
import { CommandsService } from './commands/commands.service';
import { CleanupService } from './common/cleanup.service';
import { HealthController } from './common/health.controller';
import configuration from './config/configuration';
import { dataSourceOptions } from './database/data-source';
import { ENTITIES } from './database/entities';
import { DeviceApiController } from './device-api/device-api.controller';
import { DeviceApiService } from './device-api/device-api.service';
import { DeviceConfigService } from './device-api/device-config.service';
import { EventIngestService } from './device-api/event-ingest.service';
import { PairingService } from './device-api/pairing.service';
import { FamiliesController } from './families/families.controller';
import { FamilyAccessService } from './families/family-access.service';
import { MembersController } from './families/members.controller';
import { otpSenderProvider } from './notifications/otp-sender';
import { PushService } from './notifications/push.service';
import { RequestsController } from './requests/requests.controller';
import { RequestsService } from './requests/requests.service';
import { RulesService } from './rules/rules.service';

/** Repositories and JWT available to every provider and guard. */
@Global()
@Module({
  imports: [TypeOrmModule.forFeature(ENTITIES), JwtModule.register({})],
  exports: [TypeOrmModule, JwtModule],
})
class CoreModule {}

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, load: [configuration] }),
    TypeOrmModule.forRootAsync({
      useFactory: () => ({ ...dataSourceOptions(), migrationsRun: process.env.NODE_ENV !== 'test' }),
    }),
    ThrottlerModule.forRoot({
      throttlers: [{ ttl: 60_000, limit: 300 }],
      skipIf: () => process.env.NODE_ENV === 'test',
    }),
    ScheduleModule.forRoot(),
    CoreModule,
  ],
  controllers: [
    HealthController,
    AuthController,
    FamiliesController,
    MembersController,
    ChildrenController,
    ChildReportsController,
    ChildRulesController,
    AlertsController,
    RequestsController,
    BillingController,
    DeviceApiController,
    AdminController,
  ],
  providers: [
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    otpSenderProvider,
    ParentAuthGuard,
    DeviceAuthGuard,
    RolesGuard,
    AuthService,
    FamilyAccessService,
    PushService,
    CommandsService,
    RulesService,
    AlertsService,
    AlertsQueryService,
    AlertNotifier,
    ChildrenService,
    ChildReportsService,
    RequestsService,
    BlocklistsService,
    BillingService,
    ChapaClient,
    PaymentsService,
    DeviceApiService,
    DeviceConfigService,
    EventIngestService,
    PairingService,
    CleanupService,
  ],
})
export class AppModule {}
