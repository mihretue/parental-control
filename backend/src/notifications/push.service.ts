import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { FamilyMember, ParentPushToken } from '../database/entities';

export interface PushMessage {
  title: string;
  body: string;
  /** String-only key/values delivered to the app (FCM data payload). */
  data?: Record<string, string>;
}

interface FcmMessaging {
  sendEachForMulticast(msg: {
    tokens: string[];
    notification?: { title: string; body: string };
    data?: Record<string, string>;
    android?: { priority: 'high' | 'normal' };
    apns?: { payload: { aps: { contentAvailable?: boolean } } };
  }): Promise<{ responses: { success: boolean; error?: { code: string } }[] }>;
}

/**
 * Sends pushes through Firebase Cloud Messaging (Android and, via APNs, iOS).
 * Without FIREBASE_CREDENTIALS_JSON it only logs, so local development needs no Firebase project.
 */
@Injectable()
export class PushService implements OnModuleInit {
  private readonly logger = new Logger(PushService.name);
  private messaging: FcmMessaging | null = null;

  constructor(
    private readonly config: ConfigService,
    @InjectRepository(ParentPushToken) private readonly tokens: Repository<ParentPushToken>,
    @InjectRepository(FamilyMember) private readonly members: Repository<FamilyMember>,
  ) {}

  async onModuleInit() {
    const credentials = this.config.get<string>('firebase.credentialsJson');
    if (!credentials) {
      this.logger.warn('FIREBASE_CREDENTIALS_JSON not set: push notifications are logged, not sent');
      return;
    }
    // Loaded only when credentials are configured, so local development needs no Firebase project.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const admin = require('firebase-admin');
    const app = admin.initializeApp({ credential: admin.credential.cert(JSON.parse(credentials)) });
    this.messaging = admin.messaging(app);
  }

  /** Notify every parent in a family on every phone they registered. */
  async notifyFamily(familyId: string, message: PushMessage): Promise<void> {
    const members = await this.members.find({ where: { familyId }, select: { userId: true } });
    if (!members.length) return;
    const tokens = await this.tokens.find({ where: { userId: In(members.map((m) => m.userId)) } });
    await this.send(
      tokens.map((t) => t.token),
      message,
      true,
    );
  }

  async notifyUser(userId: string, message: PushMessage): Promise<void> {
    const tokens = await this.tokens.find({ where: { userId } });
    await this.send(
      tokens.map((t) => t.token),
      message,
      true,
    );
  }

  /** Silent data push to a child device telling it to fetch commands or rules now. */
  async wakeDevice(pushToken: string | null, data: Record<string, string>): Promise<void> {
    if (!pushToken) return;
    await this.send([pushToken], { title: '', body: '', data }, false);
  }

  private async send(tokens: string[], message: PushMessage, visible: boolean): Promise<void> {
    if (!tokens.length) return;
    if (!this.messaging) {
      this.logger.log(
        `[push → ${tokens.length} token(s)] ${message.title} ${message.body} ${JSON.stringify(message.data ?? {})}`,
      );
      return;
    }
    try {
      const res = await this.messaging.sendEachForMulticast({
        tokens,
        notification: visible ? { title: message.title, body: message.body } : undefined,
        data: message.data,
        android: { priority: 'high' },
        apns: visible ? undefined : { payload: { aps: { contentAvailable: true } } },
      });
      const dead = tokens.filter((_, i) => {
        const code = res.responses[i]?.error?.code;
        return (
          code === 'messaging/registration-token-not-registered' || code === 'messaging/invalid-registration-token'
        );
      });
      if (dead.length) await this.tokens.delete({ token: In(dead) });
    } catch (err) {
      this.logger.error(`Push failed: ${(err as Error).message}`);
    }
  }
}
