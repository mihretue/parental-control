import { MigrationInterface, QueryRunner } from 'typeorm';

export class InitialSchema1796117222668 implements MigrationInterface {
  name = 'InitialSchema1796117222668';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`CREATE TYPE "public"."users_role_enum" AS ENUM('parent', 'admin')`);
    await queryRunner.query(`CREATE TYPE "public"."users_language_enum" AS ENUM('am', 'en')`);
    await queryRunner.query(
      `CREATE TABLE "users" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "phone" character varying(20), "email" character varying(255), "name" character varying(100), "role" "public"."users_role_enum" NOT NULL DEFAULT 'parent', "language" "public"."users_language_enum" NOT NULL DEFAULT 'am', "quietStart" character varying(5), "quietEnd" character varying(5), "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_a3ffb1c0c8416b9fc6f907b7433" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_f169d18dc7fce81f4c20974fd0" ON "users" ("phone") WHERE phone IS NOT NULL`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_65cbf5fcb331619593ee334c7c" ON "users" ("email") WHERE email IS NOT NULL`,
    );
    await queryRunner.query(
      `CREATE TABLE "otp_codes" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "target" character varying(255) NOT NULL, "codeHash" character varying(100) NOT NULL, "expiresAt" TIMESTAMP WITH TIME ZONE NOT NULL, "attempts" integer NOT NULL DEFAULT '0', "consumedAt" TIMESTAMP WITH TIME ZONE, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_9d0487965ac1837d57fec4d6a26" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(`CREATE INDEX "IDX_24051aebfe891219eaca0c1b76" ON "otp_codes" ("target") `);
    await queryRunner.query(
      `CREATE TABLE "parent_push_tokens" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "userId" uuid NOT NULL, "token" character varying(512) NOT NULL, "platform" character varying(10) NOT NULL, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_0c4e07bce3f5d89af6cbc3396d3" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(`CREATE UNIQUE INDEX "IDX_30848a6e0209b74eaf1ea26e9c" ON "parent_push_tokens" ("token") `);
    await queryRunner.query(`CREATE TYPE "public"."families_plan_enum" AS ENUM('free', 'premium')`);
    await queryRunner.query(`CREATE TYPE "public"."families_plansource_enum" AS ENUM('store', 'web', 'code', 'trial')`);
    await queryRunner.query(
      `CREATE TABLE "families" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "name" character varying(100) NOT NULL DEFAULT 'My family', "timezone" character varying(64) NOT NULL, "plan" "public"."families_plan_enum" NOT NULL DEFAULT 'free', "planExpiresAt" TIMESTAMP WITH TIME ZONE, "planSource" "public"."families_plansource_enum", "trialUsed" boolean NOT NULL DEFAULT false, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_70414ac0c8f45664cf71324b9bb" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(`CREATE TYPE "public"."family_members_role_enum" AS ENUM('owner', 'coparent')`);
    await queryRunner.query(
      `CREATE TABLE "family_members" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "familyId" uuid NOT NULL, "userId" uuid NOT NULL, "role" "public"."family_members_role_enum" NOT NULL DEFAULT 'owner', "createdAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "UQ_5763ba432d6370ef7a17fbb0b24" UNIQUE ("familyId", "userId"), CONSTRAINT "PK_186da7c7fcbf23775fdd888a747" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "children" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "familyId" uuid NOT NULL, "name" character varying(100) NOT NULL, "birthYear" smallint, "avatarUrl" character varying(500), "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_8c5a7cbebf2c702830ef38d22b0" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(`CREATE INDEX "IDX_60470a6ffee687392d8c64c31a" ON "children" ("familyId") `);
    await queryRunner.query(`CREATE TYPE "public"."devices_platform_enum" AS ENUM('android', 'ios')`);
    await queryRunner.query(
      `CREATE TABLE "devices" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "childId" uuid NOT NULL, "platform" "public"."devices_platform_enum" NOT NULL, "model" character varying(100), "appVersion" character varying(30), "pushToken" character varying(512), "lastSeenAt" TIMESTAMP WITH TIME ZONE, "batteryLevel" smallint, "isLocked" boolean NOT NULL DEFAULT false, "filterActive" boolean NOT NULL DEFAULT true, "revokedAt" TIMESTAMP WITH TIME ZONE, "pairedAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_b1514758245c12daf43486dd1f0" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(`CREATE INDEX "IDX_4f9313e5e53e72639fa4f646a3" ON "devices" ("childId") `);
    await queryRunner.query(
      `CREATE TABLE "pairing_codes" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "childId" uuid NOT NULL, "code" character varying(8) NOT NULL, "expiresAt" TIMESTAMP WITH TIME ZONE NOT NULL, "usedAt" TIMESTAMP WITH TIME ZONE, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_08509f00aaa786863d624b68fb1" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(`CREATE INDEX "IDX_91fed1211749e4a8cca176111d" ON "pairing_codes" ("code") `);
    await queryRunner.query(
      `CREATE TABLE "child_rules" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "childId" uuid NOT NULL, "dailyLimitMinutes" integer, "schedules" jsonb NOT NULL DEFAULT '[]', "appRules" jsonb NOT NULL DEFAULT '[]', "categoryLimits" jsonb NOT NULL DEFAULT '[]', "alwaysAllowedApps" jsonb NOT NULL DEFAULT '[]', "blockAdult" boolean NOT NULL DEFAULT true, "blockGambling" boolean NOT NULL DEFAULT true, "extraBlockedCategories" jsonb NOT NULL DEFAULT '[]', "safeSearch" boolean NOT NULL DEFAULT true, "customBlockedDomains" jsonb NOT NULL DEFAULT '[]', "customAllowedDomains" jsonb NOT NULL DEFAULT '[]', "alertCategories" jsonb NOT NULL DEFAULT '["adult","gambling"]', "bonusMinutes" integer NOT NULL DEFAULT '0', "bonusDate" date, "version" integer NOT NULL DEFAULT '1', "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "REL_b589a760a29425b2576fe904e2" UNIQUE ("childId"), CONSTRAINT "PK_61876f65c4518e73a808ea024ec" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(`CREATE UNIQUE INDEX "IDX_b589a760a29425b2576fe904e2" ON "child_rules" ("childId") `);
    await queryRunner.query(
      `CREATE TYPE "public"."device_commands_type_enum" AS ENUM('lock', 'unlock', 'add_time', 'sync_rules', 'sync_blocklists')`,
    );
    await queryRunner.query(
      `CREATE TABLE "device_commands" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "deviceId" uuid NOT NULL, "type" "public"."device_commands_type_enum" NOT NULL, "payload" jsonb NOT NULL DEFAULT '{}', "issuedByUserId" uuid, "deliveredAt" TIMESTAMP WITH TIME ZONE, "ackedAt" TIMESTAMP WITH TIME ZONE, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_08a3f976a83bbf1754fbf4088c7" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_bbf95e3cf7fb84eaf072a6c630" ON "device_commands" ("deviceId", "ackedAt") `,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."device_events_type_enum" AS ENUM('site_blocked', 'site_visit', 'app_blocked', 'tamper', 'limit_reached')`,
    );
    await queryRunner.query(
      `CREATE TABLE "device_events" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "clientId" character varying(64), "deviceId" uuid NOT NULL, "childId" uuid NOT NULL, "type" "public"."device_events_type_enum" NOT NULL, "domain" character varying(255), "category" character varying(30), "appId" character varying(255), "meta" jsonb NOT NULL DEFAULT '{}', "occurredAt" TIMESTAMP WITH TIME ZONE NOT NULL, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_808a12fa2283a05c70277d1bfd7" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_f54666061d702a1f888211ddda" ON "device_events" ("deviceId", "clientId") WHERE "clientId" IS NOT NULL`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_4bb7fdd1985fd1543d88dab9bb" ON "device_events" ("childId", "type", "occurredAt") `,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."alerts_type_enum" AS ENUM('blocked_site', 'tamper', 'limit_reached', 'request')`,
    );
    await queryRunner.query(
      `CREATE TABLE "alerts" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "familyId" uuid NOT NULL, "childId" uuid NOT NULL, "type" "public"."alerts_type_enum" NOT NULL, "category" character varying(30), "title" character varying(200) NOT NULL, "body" character varying(500) NOT NULL, "count" integer NOT NULL DEFAULT '1', "firstAt" TIMESTAMP WITH TIME ZONE NOT NULL, "lastAt" TIMESTAMP WITH TIME ZONE NOT NULL, "data" jsonb NOT NULL DEFAULT '{}', "readAt" TIMESTAMP WITH TIME ZONE, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_60f895662df096bfcdfab7f4b96" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_383e669f46dea08a21070d24ae" ON "alerts" ("childId", "type", "category", "lastAt") `,
    );
    await queryRunner.query(`CREATE INDEX "IDX_d068f0678d9035f94e806b0175" ON "alerts" ("familyId", "createdAt") `);
    await queryRunner.query(
      `CREATE TYPE "public"."child_requests_type_enum" AS ENUM('more_time', 'unblock_app', 'unblock_site')`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."child_requests_status_enum" AS ENUM('pending', 'approved', 'denied')`,
    );
    await queryRunner.query(
      `CREATE TABLE "child_requests" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "childId" uuid NOT NULL, "deviceId" uuid, "type" "public"."child_requests_type_enum" NOT NULL, "minutes" integer, "target" character varying(255), "note" character varying(300), "status" "public"."child_requests_status_enum" NOT NULL DEFAULT 'pending', "decidedByUserId" uuid, "decidedAt" TIMESTAMP WITH TIME ZONE, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_d404d799d950bb8fa476b302454" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(`CREATE INDEX "IDX_7ac1a5622ec399f62634e58594" ON "child_requests" ("childId", "status") `);
    await queryRunner.query(
      `CREATE TYPE "public"."usage_records_category_enum" AS ENUM('games', 'social', 'video', 'messaging', 'education', 'other')`,
    );
    await queryRunner.query(
      `CREATE TABLE "usage_records" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "childId" uuid NOT NULL, "deviceId" uuid NOT NULL, "date" date NOT NULL, "appId" character varying(255) NOT NULL, "label" character varying(100), "category" "public"."usage_records_category_enum" NOT NULL DEFAULT 'other', "minutes" integer NOT NULL DEFAULT '0', "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "UQ_6e46f09716f848f594f1290c898" UNIQUE ("deviceId", "date", "appId"), CONSTRAINT "PK_e511cf9f7dc53851569f87467a5" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(`CREATE INDEX "IDX_61baa008dbcc6a6f65e5a01d15" ON "usage_records" ("childId", "date") `);
    await queryRunner.query(
      `CREATE TYPE "public"."blocklist_domains_category_enum" AS ENUM('adult', 'gambling', 'drugs', 'violence')`,
    );
    await queryRunner.query(
      `CREATE TABLE "blocklist_domains" ("id" SERIAL NOT NULL, "category" "public"."blocklist_domains_category_enum" NOT NULL, "domain" character varying(253) NOT NULL, "source" character varying(50) NOT NULL DEFAULT 'local', "createdAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "UQ_258b8e7a2381865f4cb22584442" UNIQUE ("category", "domain"), CONSTRAINT "PK_aa15095e89d8497be09f531817e" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(`CREATE INDEX "IDX_fe8cdfd9fa74af203178b5d32c" ON "blocklist_domains" ("category") `);
    await queryRunner.query(
      `CREATE TYPE "public"."blocklist_meta_category_enum" AS ENUM('adult', 'gambling', 'drugs', 'violence')`,
    );
    await queryRunner.query(
      `CREATE TABLE "blocklist_meta" ("id" SERIAL NOT NULL, "category" "public"."blocklist_meta_category_enum" NOT NULL, "version" integer NOT NULL DEFAULT '0', "domainCount" integer NOT NULL DEFAULT '0', "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_9412f01109e842bbf3ba022ad0e" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(`CREATE UNIQUE INDEX "IDX_9582dc2cdf0b921b51867b7b6f" ON "blocklist_meta" ("category") `);
    await queryRunner.query(
      `CREATE TABLE "activation_codes" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "code" character varying(20) NOT NULL, "days" integer NOT NULL, "batch" character varying(100), "redeemedByFamilyId" uuid, "redeemedAt" TIMESTAMP WITH TIME ZONE, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_a72dbbeaa882b981dde20ccefc9" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(`CREATE UNIQUE INDEX "IDX_a1e8867496f6b9b742c7f6a00b" ON "activation_codes" ("code") `);
    await queryRunner.query(
      `CREATE TABLE "billing_events" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "externalId" character varying(100) NOT NULL, "provider" character varying(30) NOT NULL, "type" character varying(50) NOT NULL, "familyId" uuid, "payload" jsonb NOT NULL, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_9a4a4a1b1f55bbc868f6a76a597" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(`CREATE UNIQUE INDEX "IDX_33eeb5a1428aaab2115fdc50a6" ON "billing_events" ("externalId") `);
    await queryRunner.query(
      `ALTER TABLE "parent_push_tokens" ADD CONSTRAINT "FK_6a2f7a1103c1b08250dd0c2b978" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "family_members" ADD CONSTRAINT "FK_8e1c2c602b66f79d1ac89f24d97" FOREIGN KEY ("familyId") REFERENCES "families"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "family_members" ADD CONSTRAINT "FK_ccda8487d562e954d3c93bfbd0c" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "children" ADD CONSTRAINT "FK_60470a6ffee687392d8c64c31a9" FOREIGN KEY ("familyId") REFERENCES "families"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "devices" ADD CONSTRAINT "FK_4f9313e5e53e72639fa4f646a34" FOREIGN KEY ("childId") REFERENCES "children"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "pairing_codes" ADD CONSTRAINT "FK_fa79d7e778d2a06876e03ef06b9" FOREIGN KEY ("childId") REFERENCES "children"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "child_rules" ADD CONSTRAINT "FK_b589a760a29425b2576fe904e25" FOREIGN KEY ("childId") REFERENCES "children"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "device_commands" ADD CONSTRAINT "FK_e3bf565f0d9731046f456967596" FOREIGN KEY ("deviceId") REFERENCES "devices"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "device_events" ADD CONSTRAINT "FK_65d6c2849094d90ec933592490f" FOREIGN KEY ("deviceId") REFERENCES "devices"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "device_events" ADD CONSTRAINT "FK_21d09b38ca58f7452a1328f53fe" FOREIGN KEY ("childId") REFERENCES "children"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "alerts" ADD CONSTRAINT "FK_6d0dce2047ab3c02e77fa7772ed" FOREIGN KEY ("familyId") REFERENCES "families"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "alerts" ADD CONSTRAINT "FK_822e541c3b2c8ccd4c4a9956aa0" FOREIGN KEY ("childId") REFERENCES "children"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "child_requests" ADD CONSTRAINT "FK_5eb7462cb8d08b471d023dceb8f" FOREIGN KEY ("childId") REFERENCES "children"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "child_requests" ADD CONSTRAINT "FK_c468ca602a9a5e104c3fa0bbb4f" FOREIGN KEY ("deviceId") REFERENCES "devices"("id") ON DELETE SET NULL ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "usage_records" ADD CONSTRAINT "FK_7ba6136d81432cd09cd2a9de821" FOREIGN KEY ("childId") REFERENCES "children"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "usage_records" ADD CONSTRAINT "FK_7da0e8602df6cfa94fdf1ab31ae" FOREIGN KEY ("deviceId") REFERENCES "devices"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "usage_records" DROP CONSTRAINT "FK_7da0e8602df6cfa94fdf1ab31ae"`);
    await queryRunner.query(`ALTER TABLE "usage_records" DROP CONSTRAINT "FK_7ba6136d81432cd09cd2a9de821"`);
    await queryRunner.query(`ALTER TABLE "child_requests" DROP CONSTRAINT "FK_c468ca602a9a5e104c3fa0bbb4f"`);
    await queryRunner.query(`ALTER TABLE "child_requests" DROP CONSTRAINT "FK_5eb7462cb8d08b471d023dceb8f"`);
    await queryRunner.query(`ALTER TABLE "alerts" DROP CONSTRAINT "FK_822e541c3b2c8ccd4c4a9956aa0"`);
    await queryRunner.query(`ALTER TABLE "alerts" DROP CONSTRAINT "FK_6d0dce2047ab3c02e77fa7772ed"`);
    await queryRunner.query(`ALTER TABLE "device_events" DROP CONSTRAINT "FK_21d09b38ca58f7452a1328f53fe"`);
    await queryRunner.query(`ALTER TABLE "device_events" DROP CONSTRAINT "FK_65d6c2849094d90ec933592490f"`);
    await queryRunner.query(`ALTER TABLE "device_commands" DROP CONSTRAINT "FK_e3bf565f0d9731046f456967596"`);
    await queryRunner.query(`ALTER TABLE "child_rules" DROP CONSTRAINT "FK_b589a760a29425b2576fe904e25"`);
    await queryRunner.query(`ALTER TABLE "pairing_codes" DROP CONSTRAINT "FK_fa79d7e778d2a06876e03ef06b9"`);
    await queryRunner.query(`ALTER TABLE "devices" DROP CONSTRAINT "FK_4f9313e5e53e72639fa4f646a34"`);
    await queryRunner.query(`ALTER TABLE "children" DROP CONSTRAINT "FK_60470a6ffee687392d8c64c31a9"`);
    await queryRunner.query(`ALTER TABLE "family_members" DROP CONSTRAINT "FK_ccda8487d562e954d3c93bfbd0c"`);
    await queryRunner.query(`ALTER TABLE "family_members" DROP CONSTRAINT "FK_8e1c2c602b66f79d1ac89f24d97"`);
    await queryRunner.query(`ALTER TABLE "parent_push_tokens" DROP CONSTRAINT "FK_6a2f7a1103c1b08250dd0c2b978"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_33eeb5a1428aaab2115fdc50a6"`);
    await queryRunner.query(`DROP TABLE "billing_events"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_a1e8867496f6b9b742c7f6a00b"`);
    await queryRunner.query(`DROP TABLE "activation_codes"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_9582dc2cdf0b921b51867b7b6f"`);
    await queryRunner.query(`DROP TABLE "blocklist_meta"`);
    await queryRunner.query(`DROP TYPE "public"."blocklist_meta_category_enum"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_fe8cdfd9fa74af203178b5d32c"`);
    await queryRunner.query(`DROP TABLE "blocklist_domains"`);
    await queryRunner.query(`DROP TYPE "public"."blocklist_domains_category_enum"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_61baa008dbcc6a6f65e5a01d15"`);
    await queryRunner.query(`DROP TABLE "usage_records"`);
    await queryRunner.query(`DROP TYPE "public"."usage_records_category_enum"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_7ac1a5622ec399f62634e58594"`);
    await queryRunner.query(`DROP TABLE "child_requests"`);
    await queryRunner.query(`DROP TYPE "public"."child_requests_status_enum"`);
    await queryRunner.query(`DROP TYPE "public"."child_requests_type_enum"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_d068f0678d9035f94e806b0175"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_383e669f46dea08a21070d24ae"`);
    await queryRunner.query(`DROP TABLE "alerts"`);
    await queryRunner.query(`DROP TYPE "public"."alerts_type_enum"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_4bb7fdd1985fd1543d88dab9bb"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_f54666061d702a1f888211ddda"`);
    await queryRunner.query(`DROP TABLE "device_events"`);
    await queryRunner.query(`DROP TYPE "public"."device_events_type_enum"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_bbf95e3cf7fb84eaf072a6c630"`);
    await queryRunner.query(`DROP TABLE "device_commands"`);
    await queryRunner.query(`DROP TYPE "public"."device_commands_type_enum"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_b589a760a29425b2576fe904e2"`);
    await queryRunner.query(`DROP TABLE "child_rules"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_91fed1211749e4a8cca176111d"`);
    await queryRunner.query(`DROP TABLE "pairing_codes"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_4f9313e5e53e72639fa4f646a3"`);
    await queryRunner.query(`DROP TABLE "devices"`);
    await queryRunner.query(`DROP TYPE "public"."devices_platform_enum"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_60470a6ffee687392d8c64c31a"`);
    await queryRunner.query(`DROP TABLE "children"`);
    await queryRunner.query(`DROP TABLE "family_members"`);
    await queryRunner.query(`DROP TYPE "public"."family_members_role_enum"`);
    await queryRunner.query(`DROP TABLE "families"`);
    await queryRunner.query(`DROP TYPE "public"."families_plansource_enum"`);
    await queryRunner.query(`DROP TYPE "public"."families_plan_enum"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_30848a6e0209b74eaf1ea26e9c"`);
    await queryRunner.query(`DROP TABLE "parent_push_tokens"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_24051aebfe891219eaca0c1b76"`);
    await queryRunner.query(`DROP TABLE "otp_codes"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_65cbf5fcb331619593ee334c7c"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_f169d18dc7fce81f4c20974fd0"`);
    await queryRunner.query(`DROP TABLE "users"`);
    await queryRunner.query(`DROP TYPE "public"."users_language_enum"`);
    await queryRunner.query(`DROP TYPE "public"."users_role_enum"`);
  }
}
