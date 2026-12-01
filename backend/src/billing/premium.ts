import { HttpException, HttpStatus } from '@nestjs/common';

/** 402 with a machine-readable code so the app can show the upgrade screen. */
export class PremiumRequiredException extends HttpException {
  constructor(feature: string, message?: string) {
    super(
      {
        statusCode: HttpStatus.PAYMENT_REQUIRED,
        code: 'PREMIUM_REQUIRED',
        feature,
        message: message ?? `"${feature}" needs Premium`,
      },
      HttpStatus.PAYMENT_REQUIRED,
    );
  }
}
