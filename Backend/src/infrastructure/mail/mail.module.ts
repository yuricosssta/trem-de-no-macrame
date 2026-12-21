import { Global, Logger, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  IMailProvider,
  MAIL_PROVIDER,
} from 'src/infrastructure/mail/mail-provider.interface';
import { NoopMailProvider } from 'src/infrastructure/mail/noop-mail.provider';
import { ResendMailProvider } from 'src/infrastructure/mail/resend-mail.provider';

@Global()
@Module({
  providers: [
    {
      provide: MAIL_PROVIDER,
      inject: [ConfigService],
      useFactory: (config: ConfigService): IMailProvider => {
        const apiKey = config.get<string>('RESEND_API_KEY');
        const fromEmail =
          config.get<string>('RESEND_FROM_EMAIL') || 'no-reply@tremdeno.com.br';

        if (apiKey) {
          return new ResendMailProvider(apiKey, fromEmail);
        }

        new Logger('MailModule').log(
          'RESEND_API_KEY ausente — usando NoopMailProvider em desenvolvimento.',
        );
        return new NoopMailProvider();
      },
    },
  ],
  exports: [MAIL_PROVIDER],
})
export class MailModule {}
