import { Module } from '@nestjs/common';
import { InventoryEventsListener } from 'src/modules/inventory/inventory-events.listener';

@Module({
  providers: [InventoryEventsListener],
})
export class InventoryModule {}
