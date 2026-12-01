import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

export const OTP_SENDER = Symbol('OTP_SENDER');

export interface OtpSender {
  /** `target` is a normalised phone number (+2519…) or an email address. */
  send(target: string, code: string, language: 'am' | 'en'): Promise<void>;
}

export function otpMessage(code: string, language: 'am' | 'en'): string {
  return language === 'am'
    ? `የማረጋገጫ ኮድዎ ${code} ነው። ለማንም አያጋሩ።`
    : `Your verification code is ${code}. Don't share it with anyone.`;
}

/** Development sender: writes the code to the log. */
@Injectable()
export class LogOtpSender implements OtpSender {
  private readonly logger = new Logger('OtpSender');

  async send(target: string, code: string): Promise<void> {
    this.logger.log(`OTP for ${target}: ${code}`);
  }
}

/**
 * SMS through AfroMessage (POST https://api.afromessage.com/api/send, Bearer token).
 * Email codes still go to the log until an email provider is added.
 */
@Injectable()
export class AfroMessageOtpSender implements OtpSender {
  private readonly logger = new Logger('AfroMessage');
  private readonly fallback = new LogOtpSender();

  constructor(private readonly config: ConfigService) {}

  async send(target: string, code: string, language: 'am' | 'en'): Promise<void> {
    if (!target.startsWith('+')) return this.fallback.send(target, code);
    const sms = this.config.get<{ afroToken?: string; afroIdentifierId?: string; afroSenderName?: string }>('sms')!;
    const res = await fetch('https://api.afromessage.com/api/send', {
      method: 'POST',
      headers: { Authorization: `Bearer ${sms.afroToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        to: target,
        message: otpMessage(code, language),
        ...(sms.afroIdentifierId ? { from: sms.afroIdentifierId } : {}),
        ...(sms.afroSenderName ? { sender: sms.afroSenderName } : {}),
      }),
    });
    const body = (await res.json().catch(() => ({}))) as { acknowledge?: string };
    if (!res.ok || body.acknowledge !== 'success') {
      this.logger.error(`SMS to ${target} failed: HTTP ${res.status} ${JSON.stringify(body)}`);
      throw new Error('Could not send the SMS code');
    }
  }
}

export const otpSenderProvider = {
  provide: OTP_SENDER,
  inject: [ConfigService],
  useFactory: (config: ConfigService): OtpSender => {
    const provider = config.get<string>('sms.provider');
    if (provider === 'afromessage') return new AfroMessageOtpSender(config);
    if (config.get<string>('env') === 'production') {
      new Logger('OtpSender').warn('No SMS provider configured: OTP codes are only logged');
    }
    return new LogOtpSender();
  },
};
