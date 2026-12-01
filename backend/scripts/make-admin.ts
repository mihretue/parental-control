/**
 * Give an existing account the admin role (the person must have signed in once).
 *
 *   npm run make-admin -- 0911223344
 *   npm run make-admin -- admin@example.com
 */
import 'reflect-metadata';
import { DataSource } from 'typeorm';
import { normalizeEmail, normalizePhone } from '../src/common/contact';
import { dataSourceOptions } from '../src/database/data-source';
import { User, UserRole } from '../src/database/entities';

async function main() {
  const input = process.argv[2];
  if (!input) {
    console.error('Usage: make-admin <phone-or-email>');
    process.exit(1);
  }
  const email = input.includes('@') ? normalizeEmail(input) : null;
  const phone = email ? null : normalizePhone(input);
  if (!email && !phone) {
    console.error(`"${input}" is not a valid phone number or email`);
    process.exit(1);
  }
  const where = email ? { email } : { phone: phone! };
  const db = await new DataSource(dataSourceOptions()).initialize();
  const res = await db.getRepository(User).update(where, { role: UserRole.Admin });
  console.log(res.affected ? `${input} is now an admin` : `No account found for ${input}`);
  await db.destroy();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
