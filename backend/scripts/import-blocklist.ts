/**
 * Import a public blocklist into a category.
 *
 *   npm run blocklist:import -- <category> <url-or-file> [source-name]
 *   npm run blocklist:import -- gambling https://example.org/gambling-hosts.txt hagezi-gambling
 *   npm run blocklist:import -- adult ./lists/adult.txt local
 *
 * Accepts hosts files, plain domain lists and adblock "||domain^" lines.
 * Check each list's license before using it in a paid product.
 */
import 'reflect-metadata';
import { readFile } from 'fs/promises';
import { NestFactory } from '@nestjs/core';
import { AppModule } from '../src/app.module';
import { BlocklistsService } from '../src/blocklists/blocklists.service';
import { parseDomainList } from '../src/common/domain';
import { WebCategory } from '../src/database/entities';

async function main() {
  const [category, location, source = 'import'] = process.argv.slice(2);
  if (!category || !location || !Object.values(WebCategory).includes(category as WebCategory)) {
    console.error(`Usage: import-blocklist <${Object.values(WebCategory).join('|')}> <url-or-file> [source]`);
    process.exit(1);
  }
  const text = /^https?:\/\//.test(location) ? await (await fetch(location)).text() : await readFile(location, 'utf8');
  const domains = parseDomainList(text);
  console.log(`Parsed ${domains.length} domains from ${location}`);

  const app = await NestFactory.createApplicationContext(AppModule, { logger: ['error', 'warn'] });
  const result = await app.get(BlocklistsService).add(category as WebCategory, domains, source);
  console.log(`Added ${result.added} new domains to "${category}" (version ${result.version})`);
  await app.close();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
