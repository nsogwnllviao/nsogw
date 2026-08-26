import { Logger } from '@nestjs/common';
import * as nodemailer from 'nodemailer';
import type { MailMessage, Mailer } from '../domain/mailer';

export type SmtpMailerOptions = {
  host: string;
  port: number;
  user: string;
  password: string;
  secure: boolean;
  from: string;
};

export class SmtpMailer implements Mailer {
  private readonly logger = new Logger(SmtpMailer.name);
  private readonly transporter: nodemailer.Transporter;

  constructor(private readonly options: SmtpMailerOptions) {
    this.transporter = nodemailer.createTransport({
      host: options.host,
      port: options.port,
      secure: options.secure,
      auth:
        options.user.length > 0
          ? { user: options.user, pass: options.password }
          : undefined,
    });
  }

  async send(message: MailMessage): Promise<void> {
    await this.transporter.sendMail({
      from: this.options.from,
      to: message.to,
      subject: message.subject,
      text: message.text,
      html: message.html,
    });
    this.logger.log({ to: message.to, subject: message.subject });
  }
}
