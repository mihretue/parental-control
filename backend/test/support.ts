/**
 * Shared setup for the end-to-end tests: a real Nest app on a fresh PostgreSQL database
 * (DB_NAME, default guardian_test; it is wiped), plus helpers to create a family with a paired phone.
 */
process.env.NODE_ENV = 'test';
process.env.DB_NAME = process.env.DB_NAME ?? 'guardian_test';
process.env.REVENUECAT_WEBHOOK_SECRET = 'rc-test-secret';
process.env.OTP_EXPOSE = 'true';
process.env.OTP_RESEND_COOLDOWN_SECONDS = '0';
process.env.CHAPA_SECRET_KEY = 'CHASECK_TEST-x';
process.env.CHAPA_WEBHOOK_SECRET = 'chapa-webhook-secret';
process.env.PRICE_MONTHLY_ETB = '150';

import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/main';

export const api = (path: string) => `/api/v1${path}`;
export const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });

export interface Family {
  token: string;
  userId: string;
  childId: string;
  deviceToken: string;
  deviceId: string;
}

export interface TestContext {
  app: INestApplication;
  db: DataSource;
  http: ReturnType<typeof request>;
  signUp(phone: string, name: string): Promise<{ accessToken: string; isNew: boolean; user: { id: string } }>;
  /** Parent + one child ("Abel") + a paired Android phone. */
  newFamily(phone: string, name: string): Promise<Family>;
  startTrial(token: string): Promise<void>;
  close(): Promise<void>;
}

export async function createTestContext(): Promise<TestContext> {
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
  const app = moduleRef.createNestApplication({ rawBody: true });
  configureApp(app);
  await app.init();
  const db = app.get(DataSource);
  await db.dropDatabase();
  await db.runMigrations();
  const http = request(app.getHttpServer());

  const signUp: TestContext['signUp'] = async (phone, name) => {
    const req = await http.post(api('/auth/otp/request')).send({ phone }).expect(200);
    const res = await http.post(api('/auth/otp/verify')).send({ phone, code: req.body.devCode, name }).expect(200);
    return res.body;
  };

  const newFamily: TestContext['newFamily'] = async (phone, name) => {
    const { accessToken: token, user } = await signUp(phone, name);
    const child = await http.post(api('/children')).set(bearer(token)).send({ name: 'Abel' }).expect(201);
    const code = await http
      .post(api(`/children/${child.body.id}/pairing-code`))
      .set(bearer(token))
      .expect(201);
    const paired = await http
      .post(api('/device/pair'))
      .send({ code: code.body.code, platform: 'android', model: 'Galaxy A14', pushToken: 'device-push-token-123' })
      .expect(200);
    return {
      token,
      userId: user.id,
      childId: child.body.id,
      deviceToken: paired.body.deviceToken,
      deviceId: paired.body.deviceId,
    };
  };

  const startTrial: TestContext['startTrial'] = async (token) => {
    await http.post(api('/billing/trial')).set(bearer(token)).expect(200);
  };

  return { app, db, http, signUp, newFamily, startTrial, close: () => app.close() };
}
