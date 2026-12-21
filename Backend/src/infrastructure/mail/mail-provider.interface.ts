export const MAIL_PROVIDER = Symbol('MAIL_PROVIDER');

export interface ISendMailInput {
  to: string;
  subject: string;
  html: string;
}

export interface ISendMailResult {
  id: string;
  provider: 'resend' | 'noop';
}

export interface IMailProvider {
  readonly mode: 'resend' | 'noop';
  send(input: ISendMailInput): Promise<ISendMailResult>;
}
