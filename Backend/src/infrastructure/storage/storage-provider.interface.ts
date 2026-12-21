export const STORAGE_PROVIDER = Symbol('STORAGE_PROVIDER');

export interface IUploadObjectInput {
  key: string;
  body: Buffer;
  contentType: string;
}

export interface IUploadObjectResult {
  key: string;
  url: string;
  provider: 'r2' | 'noop';
}

export interface IStorageProvider {
  readonly mode: 'r2' | 'noop';
  upload(input: IUploadObjectInput): Promise<IUploadObjectResult>;
  delete(key: string): Promise<void>;
}
