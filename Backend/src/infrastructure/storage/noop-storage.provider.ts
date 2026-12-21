import { Injectable, Logger } from '@nestjs/common';
import {
  IStorageProvider,
  IUploadObjectInput,
  IUploadObjectResult,
} from 'src/infrastructure/storage/storage-provider.interface';

@Injectable()
export class NoopStorageProvider implements IStorageProvider {
  readonly mode = 'noop' as const;
  private readonly logger = new Logger(NoopStorageProvider.name);

  async upload(input: IUploadObjectInput): Promise<IUploadObjectResult> {
    this.logger.warn(
      `Cloudflare R2 não configurado — upload simulado para key="${input.key}".`,
    );
    return {
      key: input.key,
      url: `https://noop-storage.local/${input.key}`,
      provider: 'noop',
    };
  }

  async delete(key: string): Promise<void> {
    this.logger.warn(
      `Cloudflare R2 não configurado — delete simulado para key="${key}".`,
    );
  }
}
