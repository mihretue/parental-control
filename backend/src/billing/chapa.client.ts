import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHmac, timingSafeEqual } from 'crypto';

export interface ChapaInitialize {
  amount: string;
  currency: string;
  tx_ref: string;
  first_name?: string;
  email?: string;
  /** Chapa expects local format: 09xxxxxxxx or 07xxxxxxxx. */
  phone_number?: string;
  callback_url?: string;
  return_url?: string;
  customization?: { title?: string; description?: string };
}

export interface ChapaVerifyData {
  status: string;
  amount: string;
  currency: string;
  tx_ref: string;
  method?: string;
}

/** Thin client for the Chapa REST API (https://api.chapa.co/v1). */
@Injectable()
export class ChapaClient {
  constructor(private readonly config: ConfigService) {}

  private get secret(): string {
    const key = this.config.get<string>('chapa.secretKey');
    if (!key) throw new ServiceUnavailableException('Web payments are not configured');
    return key;
  }

  private async call<T>(path: string, init?: RequestInit): Promise<T> {
    const res = await fetch(`${this.config.get<string>('chapa.baseUrl')}${path}`, {
      ...init,
      headers: { Authorization: `Bearer ${this.secret}`, 'Content-Type': 'application/json', ...(init?.headers ?? {}) },
    });
    const body = (await res.json().catch(() => ({}))) as T & { status?: string; message?: unknown };
    if (!res.ok || body.status !== 'success') {
      throw new ServiceUnavailableException(
        `Chapa: ${typeof body.message === 'string' ? body.message : `HTTP ${res.status}`}`,
      );
    }
    return body;
  }

  async initialize(payload: ChapaInitialize): Promise<{ checkoutUrl: string }> {
    const body = await this.call<{ data: { checkout_url: string } }>('/transaction/initialize', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    return { checkoutUrl: body.data.checkout_url };
  }

  async verify(txRef: string): Promise<ChapaVerifyData> {
    const body = await this.call<{ data: ChapaVerifyData }>(`/transaction/verify/${encodeURIComponent(txRef)}`);
    return body.data;
  }

  /**
   * Chapa signs webhooks two ways: `x-chapa-signature` = HMAC-SHA256(payload, secret) and
   * `chapa-signature` = HMAC-SHA256(secret, secret). Either one valid is accepted; the payment is
   * still re-verified with the API before Premium is granted.
   */
  verifyWebhook(rawBody: Buffer | undefined, headers: Record<string, string | string[] | undefined>): boolean {
    const secret = this.config.get<string>('chapa.webhookSecret');
    if (!secret) return false;
    const header = (name: string) => {
      const v = headers[name];
      return (Array.isArray(v) ? v[0] : v) ?? '';
    };
    const matches = (given: string, expected: string) =>
      given.length === expected.length && timingSafeEqual(Buffer.from(given), Buffer.from(expected));
    const payloadSig = header('x-chapa-signature');
    if (payloadSig && rawBody && matches(payloadSig, createHmac('sha256', secret).update(rawBody).digest('hex'))) {
      return true;
    }
    const secretSig = header('chapa-signature');
    return !!secretSig && matches(secretSig, createHmac('sha256', secret).update(secret).digest('hex'));
  }
}
