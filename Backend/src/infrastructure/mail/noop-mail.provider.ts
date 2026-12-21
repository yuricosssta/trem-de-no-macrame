import { Injectable, Logger } from '@nestjs/common';
import {
  IMailProvider,
  ISendMailInput,
  ISendMailResult,
} from 'src/infrastructure/mail/mail-provider.interface';

@Injectable()
export class NoopMailProvider implements IMailProvider {
  readonly mode = 'noop' as const;
  private readonly logger = new Logger(NoopMailProvider.name);

  async send(input: ISendMailInput): Promise<ISendMailResult> {
    this.logger.warn(
      `Resend não configurado — envio simulado para "${input.to}" (${input.subject}).`,
    );
    return {
      id: `noop-${Date.now()}`,
      provider: 'noop',
    };
  }
}
