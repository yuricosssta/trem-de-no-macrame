import { Inject, Injectable, Optional } from '@nestjs/common';
import {
  IMailProvider,
  MAIL_PROVIDER,
} from 'src/infrastructure/mail/mail-provider.interface';
import {
  IStorageProvider,
  STORAGE_PROVIDER,
} from 'src/infrastructure/storage/storage-provider.interface';
import {
  DatabaseHealthStatus,
  HealthRepository,
} from 'src/modules/health/health.repository';

export interface IHealthResponse {
  status: 'ok';
  service: string;
  timestamp: string;
  database: DatabaseHealthStatus;
  providers: {
    storage: 'r2' | 'noop';
    mail: 'resend' | 'noop';
  };
}

@Injectable()
export class HealthService {
  constructor(
    @Inject(STORAGE_PROVIDER) private readonly storage: IStorageProvider,
    @Inject(MAIL_PROVIDER) private readonly mail: IMailProvider,
    @Optional() private readonly healthRepository?: HealthRepository,
  ) {}

  getStatus(): IHealthResponse {
    return {
      status: 'ok',
      service: 'trem-de-no-backend',
      timestamp: new Date().toISOString(),
      database: this.healthRepository
        ? this.healthRepository.getDatabaseStatus()
        : 'not_configured',
      providers: {
        storage: this.storage.mode,
        mail: this.mail.mode,
      },
    };
  }
}
