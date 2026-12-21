import { Module } from '@nestjs/common';
import { FinanceEventsListener } from 'src/modules/finance/finance-events.listener';

@Module({
  providers: [FinanceEventsListener],
})
export class FinanceModule {}
