import { Resend } from 'resend';
import {
  IMailProvider,
  ISendMailInput,
  ISendMailResult,
} from 'src/infrastructure/mail/mail-provider.interface';

export class ResendMailProvider implements IMailProvider {
  readonly mode = 'resend' as const;
  private readonly client: Resend;

  constructor(
    apiKey: string,
    private readonly fromEmail: string,
  ) {
    this.client = new Resend(apiKey);
  }

  async send(input: ISendMailInput): Promise<ISendMailResult> {
    const response = await this.client.emails.send({
      from: this.fromEmail,
      to: input.to,
      subject: input.subject,
      html: input.html,
    });

    if (response.error) {
      throw new Error(`Falha ao enviar e-mail via Resend: ${response.error.message}`);
    }

    return {
      id: response.data?.id ?? 'unknown',
      provider: 'resend',
    };
  }
}
