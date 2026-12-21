import { Controller, Get } from '@nestjs/common';
import { HealthService, IHealthResponse } from 'src/modules/health/health.service';

@Controller('health')
export class HealthController {
  constructor(private readonly healthService: HealthService) {}

  @Get()
  check(): IHealthResponse {
    return this.healthService.getStatus();
  }
}
