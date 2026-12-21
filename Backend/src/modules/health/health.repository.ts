import { Injectable } from '@nestjs/common';
import { InjectConnection } from '@nestjs/mongoose';
import { Connection } from 'mongoose';

export type DatabaseHealthStatus = 'connected' | 'disconnected' | 'not_configured';

@Injectable()
export class HealthRepository {
  constructor(
    @InjectConnection() private readonly connection: Connection | null,
  ) {}

  getDatabaseStatus(): DatabaseHealthStatus {
    if (!this.connection) {
      return 'not_configured';
    }
    return this.connection.readyState === 1 ? 'connected' : 'disconnected';
  }
}
