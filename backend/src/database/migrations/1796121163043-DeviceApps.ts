import { MigrationInterface, QueryRunner } from "typeorm";

export class DeviceApps1796121163043 implements MigrationInterface {
    name = 'DeviceApps1796121163043'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "devices" ADD "apps" jsonb NOT NULL DEFAULT '[]'`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "devices" DROP COLUMN "apps"`);
    }

}
