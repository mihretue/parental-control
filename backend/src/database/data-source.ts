import 'reflect-metadata';
import { DataSource, DataSourceOptions } from 'typeorm';
import configuration from '../config/configuration';
import { ENTITIES } from './entities';

export function dataSourceOptions(): DataSourceOptions {
  const { database: db } = configuration();
  return {
    type: 'postgres',
    ...(db.url
      ? { url: db.url }
      : { host: db.host, port: db.port, username: db.username, password: db.password, database: db.name }),
    ssl: db.ssl ? { rejectUnauthorized: false } : undefined,
    entities: ENTITIES,
    migrations: [__dirname + '/migrations/*.{ts,js}'],
    synchronize: false,
  };
}

/** Used by the TypeORM CLI (npm run migration:generate / migration:run). */
export default new DataSource(dataSourceOptions());
