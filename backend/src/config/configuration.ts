export interface AppConfig {
  env: string;
  port: number;
  database: {
    url?: string;
    host: string;
    port: number;
    username: string;
    password: string;
    name: string;
    ssl: boolean;
  };
  jwt: {
    secret: string;
    parentTtl: string;
    deviceSecret: string;
  };
  otp: {
    ttlSeconds: number;
    maxAttempts: number;
    resendCooldownSeconds: number;
    /** When true, the OTP is returned in the API response (development only). */
    exposeInResponse: boolean;
  };
  pairing: {
    codeTtlMinutes: number;
  };
  alerts: {
    groupWindowMinutes: number;
    groupPushThreshold: number;
  };
  billing: {
    revenueCatWebhookSecret?: string;
    premiumEntitlementId: string;
  };
  firebase: {
    credentialsJson?: string;
  };
  sms: {
    /** "afromessage" or empty (log only). */
    provider?: string;
    afroToken?: string;
    afroIdentifierId?: string;
    afroSenderName?: string;
  };
  chapa: {
    secretKey?: string;
    /** Secret set in the Chapa dashboard for webhook signatures. */
    webhookSecret?: string;
    baseUrl: string;
  };
  /** Public base URL of this API, used in payment callbacks. */
  publicApiUrl: string;
  /** Where Chapa sends the parent after paying (web page or app deep link). */
  paymentReturnUrl: string;
  prices: {
    monthlyEtb: number;
    yearlyEtb: number;
  };
  defaultTimezone: string;
}

const bool = (v: string | undefined, fallback = false) =>
  v === undefined ? fallback : ['1', 'true', 'yes'].includes(v.toLowerCase());

export default (): AppConfig => {
  const env = process.env.NODE_ENV ?? 'development';
  const jwtSecret = process.env.JWT_SECRET;
  const deviceSecret = process.env.DEVICE_JWT_SECRET;
  if (env === 'production' && (!jwtSecret || !deviceSecret)) {
    throw new Error('JWT_SECRET and DEVICE_JWT_SECRET must be set in production');
  }
  return {
    env,
    port: parseInt(process.env.PORT ?? '3000', 10),
    database: {
      url: process.env.DATABASE_URL,
      host: process.env.DB_HOST ?? 'localhost',
      port: parseInt(process.env.DB_PORT ?? '5432', 10),
      username: process.env.DB_USER ?? 'postgres',
      password: process.env.DB_PASSWORD ?? 'postgres',
      name: process.env.DB_NAME ?? 'guardian',
      ssl: bool(process.env.DB_SSL),
    },
    jwt: {
      secret: jwtSecret ?? 'dev-parent-secret-change-me',
      parentTtl: process.env.JWT_TTL ?? '30d',
      deviceSecret: deviceSecret ?? 'dev-device-secret-change-me',
    },
    otp: {
      ttlSeconds: parseInt(process.env.OTP_TTL_SECONDS ?? '300', 10),
      maxAttempts: parseInt(process.env.OTP_MAX_ATTEMPTS ?? '5', 10),
      resendCooldownSeconds: parseInt(process.env.OTP_RESEND_COOLDOWN_SECONDS ?? '60', 10),
      exposeInResponse: env !== 'production' && bool(process.env.OTP_EXPOSE, true),
    },
    pairing: {
      codeTtlMinutes: parseInt(process.env.PAIRING_CODE_TTL_MINUTES ?? '15', 10),
    },
    alerts: {
      groupWindowMinutes: parseInt(process.env.ALERT_GROUP_WINDOW_MINUTES ?? '10', 10),
      groupPushThreshold: parseInt(process.env.ALERT_GROUP_PUSH_THRESHOLD ?? '5', 10),
    },
    billing: {
      revenueCatWebhookSecret: process.env.REVENUECAT_WEBHOOK_SECRET,
      premiumEntitlementId: process.env.REVENUECAT_ENTITLEMENT_ID ?? 'premium',
    },
    firebase: {
      credentialsJson: process.env.FIREBASE_CREDENTIALS_JSON,
    },
    sms: {
      provider: process.env.SMS_PROVIDER,
      afroToken: process.env.AFROMESSAGE_TOKEN,
      afroIdentifierId: process.env.AFROMESSAGE_IDENTIFIER_ID,
      afroSenderName: process.env.AFROMESSAGE_SENDER_NAME,
    },
    chapa: {
      secretKey: process.env.CHAPA_SECRET_KEY,
      webhookSecret: process.env.CHAPA_WEBHOOK_SECRET,
      baseUrl: process.env.CHAPA_BASE_URL ?? 'https://api.chapa.co/v1',
    },
    publicApiUrl: (process.env.PUBLIC_API_URL ?? 'http://localhost:3000').replace(/\/$/, ''),
    paymentReturnUrl: process.env.PAYMENT_RETURN_URL ?? 'http://localhost:3000/health',
    prices: {
      monthlyEtb: parseInt(process.env.PRICE_MONTHLY_ETB ?? '150', 10),
      yearlyEtb: parseInt(process.env.PRICE_YEARLY_ETB ?? '1500', 10),
    },
    defaultTimezone: process.env.DEFAULT_TIMEZONE ?? 'Africa/Addis_Ababa',
  };
};
