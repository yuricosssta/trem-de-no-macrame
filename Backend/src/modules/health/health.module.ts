import { DynamicModule, Module } from '@nestjs/common';
import { HealthController } from 'src/modules/health/health.controller';
import { HealthRepository } from 'src/modules/health/health.repository';
import { HealthService } from 'src/modules/health/health.service';

@Module({})
export class HealthModule {
  static register(withDatabase: boolean): DynamicModule {
    return {
      module: HealthModule,
      controllers: [HealthController],
      providers: withDatabase
        ? [HealthRepository, HealthService]
        : [HealthService],
    };
  }
}
