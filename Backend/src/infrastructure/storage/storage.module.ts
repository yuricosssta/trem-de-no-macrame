import { Global, Logger, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NoopStorageProvider } from 'src/infrastructure/storage/noop-storage.provider';
import { R2StorageProvider } from 'src/infrastructure/storage/r2-storage.provider';
import {
  IStorageProvider,
  STORAGE_PROVIDER,
} from 'src/infrastructure/storage/storage-provider.interface';

@Global()
@Module({
  providers: [
    {
      provide: STORAGE_PROVIDER,
      inject: [ConfigService],
      useFactory: (config: ConfigService): IStorageProvider => {
        const accountId = config.get<string>('R2_ACCOUNT_ID');
        const accessKeyId = config.get<string>('R2_ACCESS_KEY_ID');
        const secretAccessKey = config.get<string>('R2_SECRET_ACCESS_KEY');
        const bucketName = config.get<string>('R2_BUCKET_NAME');
        const publicUrl = config.get<string>('R2_PUBLIC_URL');

        if (accountId && accessKeyId && secretAccessKey && bucketName && publicUrl) {
          return new R2StorageProvider({
            accountId,
            accessKeyId,
            secretAccessKey,
            bucketName,
            publicUrl,
          });
        }

        new Logger('StorageModule').log(
          'Credenciais R2 ausentes — usando NoopStorageProvider em desenvolvimento.',
        );
        return new NoopStorageProvider();
      },
    },
  ],
  exports: [STORAGE_PROVIDER],
})
export class StorageModule {}
