import { MigrationInterface, QueryRunner } from 'typeorm';

export class PaymentsAndInvites1796119798484 implements MigrationInterface {
  name = 'PaymentsAndInvites1796119798484';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`CREATE TYPE "public"."payments_period_enum" AS ENUM('monthly', 'yearly')`);
    await queryRunner.query(`CREATE TYPE "public"."payments_status_enum" AS ENUM('pending', 'paid', 'failed')`);
    await queryRunner.query(
      `CREATE TABLE "payments" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "familyId" uuid NOT NULL, "txRef" character varying(60) NOT NULL, "period" "public"."payments_period_enum" NOT NULL, "days" integer NOT NULL, "amount" numeric(10,2) NOT NULL, "currency" character varying(3) NOT NULL DEFAULT 'ETB', "status" "public"."payments_status_enum" NOT NULL DEFAULT 'pending', "checkoutUrl" character varying(500), "method" character varying(30), "paidAt" TIMESTAMP WITH TIME ZONE, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_197ab7af18c93fbb0c9b28b4a59" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(`CREATE INDEX "IDX_6f2c329ef7b839cbdae96dcbd9" ON "payments" ("familyId") `);
    await queryRunner.query(`CREATE UNIQUE INDEX "IDX_a167f4b14bebbe6e781b7d3ca5" ON "payments" ("txRef") `);
    await queryRunner.query(
      `CREATE TABLE "family_invites" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "familyId" uuid NOT NULL, "code" character varying(12) NOT NULL, "createdByUserId" character varying NOT NULL, "expiresAt" TIMESTAMP WITH TIME ZONE NOT NULL, "acceptedByUserId" uuid, "acceptedAt" TIMESTAMP WITH TIME ZONE, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_0343a3b704d540029cabee30163" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(`CREATE UNIQUE INDEX "IDX_5978ed60dc6d2e9174852d5ca7" ON "family_invites" ("code") `);
    await queryRunner.query(
      `ALTER TABLE "child_rules" ALTER COLUMN "alertCategories" SET DEFAULT '["adult","gambling"]'`,
    );
    await queryRunner.query(
      `ALTER TABLE "payments" ADD CONSTRAINT "FK_6f2c329ef7b839cbdae96dcbd9c" FOREIGN KEY ("familyId") REFERENCES "families"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "family_invites" ADD CONSTRAINT "FK_976c7d781cde9edf3975076e591" FOREIGN KEY ("familyId") REFERENCES "families"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "family_invites" DROP CONSTRAINT "FK_976c7d781cde9edf3975076e591"`);
    await queryRunner.query(`ALTER TABLE "payments" DROP CONSTRAINT "FK_6f2c329ef7b839cbdae96dcbd9c"`);
    await queryRunner.query(
      `ALTER TABLE "child_rules" ALTER COLUMN "alertCategories" SET DEFAULT '["adult", "gambling"]'`,
    );
    await queryRunner.query(`DROP INDEX "public"."IDX_5978ed60dc6d2e9174852d5ca7"`);
    await queryRunner.query(`DROP TABLE "family_invites"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_a167f4b14bebbe6e781b7d3ca5"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_6f2c329ef7b839cbdae96dcbd9"`);
    await queryRunner.query(`DROP TABLE "payments"`);
    await queryRunner.query(`DROP TYPE "public"."payments_status_enum"`);
    await queryRunner.query(`DROP TYPE "public"."payments_period_enum"`);
  }
}
