import { Injectable, Logger } from '@nestjs/common';
import * as nodemailer from 'nodemailer';

interface Mail {
  to: string;
  subject: string;
  text: string;
  replyTo?: string;
}

@Injectable()
export class Mailer {
  private readonly logger = new Logger(Mailer.name);

  /** Returns false when the mail could not be sent. Never throws. */
  async send(mail: Mail): Promise<boolean> {
    const user = process.env.SMTP_USER;
    const pass = process.env.SMTP_PASS?.replace(/"/g, '').trim();
    if (!user || !pass) {
      if (process.env.NODE_ENV === 'production') {
        this.logger.error('SMTP_USER and SMTP_PASS are not set: no email sent');
        return false;
      }
      // Local development without an email account: read the message in the terminal.
      this.logger.warn(`Email not sent (no SMTP). ${mail.subject}\n${mail.text}`);
      return true;
    }
    try {
      await nodemailer
        .createTransport({ service: 'gmail', auth: { user, pass } })
        .sendMail({ from: { name: 'FitSync', address: user }, ...mail });
      return true;
    } catch (error) {
      this.logger.error(`Could not send "${mail.subject}"`, error);
      return false;
    }
  }
}
