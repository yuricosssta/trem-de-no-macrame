import {
  DeleteObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import {
  IStorageProvider,
  IUploadObjectInput,
  IUploadObjectResult,
} from 'src/infrastructure/storage/storage-provider.interface';

export interface IR2StorageConfig {
  accountId: string;
  accessKeyId: string;
  secretAccessKey: string;
  bucketName: string;
  publicUrl: string;
}

export class R2StorageProvider implements IStorageProvider {
  readonly mode = 'r2' as const;
  private readonly client: S3Client;

  constructor(private readonly config: IR2StorageConfig) {
    this.client = new S3Client({
      region: 'auto',
      endpoint: `https://${config.accountId}.r2.cloudflarestorage.com`,
      credentials: {
        accessKeyId: config.accessKeyId,
        secretAccessKey: config.secretAccessKey,
      },
    });
  }

  async upload(input: IUploadObjectInput): Promise<IUploadObjectResult> {
    await this.client.send(
      new PutObjectCommand({
        Bucket: this.config.bucketName,
        Key: input.key,
        Body: input.body,
        ContentType: input.contentType,
      }),
    );

    const baseUrl = this.config.publicUrl.replace(/\/$/, '');
    return {
      key: input.key,
      url: `${baseUrl}/${input.key}`,
      provider: 'r2',
    };
  }

  async delete(key: string): Promise<void> {
    await this.client.send(
      new DeleteObjectCommand({
        Bucket: this.config.bucketName,
        Key: key,
      }),
    );
  }
}
