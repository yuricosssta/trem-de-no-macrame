import { DynamicModule, Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { MongooseModule } from '@nestjs/mongoose';
import { validateEnv } from 'src/config/env.schema';
import { MailModule } from 'src/infrastructure/mail/mail.module';
import { PaymentModule } from 'src/infrastructure/payment/payment.module';
import { StorageModule } from 'src/infrastructure/storage/storage.module';
import { AuthModule } from 'src/modules/auth/auth.module';
import { CatalogModule } from 'src/modules/catalog/catalog.module';
import { FinanceModule } from 'src/modules/finance/finance.module';
import { HealthModule } from 'src/modules/health/health.module';
import { InventoryModule } from 'src/modules/inventory/inventory.module';
import { OrdersModule } from 'src/modules/orders/orders.module';

@Module({})
export class AppModule {
  static register(): DynamicModule {
    const mongoUri = process.env.MONGODB_URI?.trim() ?? '';
    const hasDatabase = mongoUri.length > 0;

    const databaseImports = hasDatabase
      ? [
          MongooseModule.forRootAsync({
            inject: [ConfigService],
            useFactory: (config: ConfigService) => ({
              uri: config.get<string>('MONGODB_URI'),
              serverSelectionTimeoutMS: 3000,
              bufferCommands: false,
            }),
          }),
        ]
      : [];

    return {
      module: AppModule,
      imports: [
        ConfigModule.forRoot({
          isGlobal: true,
          validate: validateEnv,
        }),
        EventEmitterModule.forRoot({
          wildcard: false,
          delimiter: '.',
          maxListeners: 20,
        }),
        ...databaseImports,
        StorageModule,
        MailModule,
        PaymentModule,
        HealthModule.register(hasDatabase),
        CatalogModule.register(hasDatabase),
        AuthModule.register(hasDatabase),
        InventoryModule.register(hasDatabase),
        OrdersModule.register(hasDatabase),
        FinanceModule.register(hasDatabase),
      ],
    };
  }
}
