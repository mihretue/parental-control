import { Injectable, Logger } from '@nestjs/common';

export const OTP_SENDER = Symbol('OTP_SENDER');

export interface OtpSender {
  /** `target` is a normalised phone number (+2519…) or an email address. */
  send(target: string, code: string, language: 'am' | 'en'): Promise<void>;
}

/**
 * Development sender: writes the code to the log. Replace with an SMS gateway
 * (e.g. an Ethiopian provider) and an email provider before launch.
 */
@Injectable()
export class LogOtpSender implements OtpSender {
  private readonly logger = new Logger('OtpSender');

  async send(target: string, code: string): Promise<void> {
    this.logger.log(`OTP for ${target}: ${code}`);
  }
}
