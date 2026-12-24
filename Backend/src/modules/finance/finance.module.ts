import { DynamicModule, Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { AdminFinanceController } from 'src/modules/finance/admin-finance.controller';
import { FinanceEventsListener } from 'src/modules/finance/finance-events.listener';
import {
  FinanceMongoRepository,
  FinanceUnavailableRepository,
} from 'src/modules/finance/finance.repository';
import { FinanceService } from 'src/modules/finance/finance.service';
import { FINANCE_REPOSITORY } from 'src/modules/finance/interfaces/finance.interface';
import {
  FinanceEntryEntity,
  FinanceEntrySchema,
} from 'src/modules/finance/schemas/finance-entry.schema';

@Module({})
export class FinanceModule {
  static register(withDatabase: boolean): DynamicModule {
    if (!withDatabase) {
      return {
        module: FinanceModule,
        controllers: [AdminFinanceController],
        providers: [
          FinanceService,
          FinanceEventsListener,
          {
            provide: FINANCE_REPOSITORY,
            useClass: FinanceUnavailableRepository,
          },
        ],
        exports: [FinanceService],
      };
    }

    return {
      module: FinanceModule,
      imports: [
        MongooseModule.forFeature([
          { name: FinanceEntryEntity.name, schema: FinanceEntrySchema },
        ]),
      ],
      controllers: [AdminFinanceController],
      providers: [
        FinanceService,
        FinanceEventsListener,
        {
          provide: FINANCE_REPOSITORY,
          useClass: FinanceMongoRepository,
        },
      ],
      exports: [FinanceService],
    };
  }
}
