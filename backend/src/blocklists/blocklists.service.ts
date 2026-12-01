import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, In, Repository } from 'typeorm';
import { normalizeDomain } from '../common/domain';
import { BlocklistDomain, BlocklistMeta, WebCategory } from '../database/entities';

const CHUNK = 5000;

@Injectable()
export class BlocklistsService {
  constructor(
    private readonly dataSource: DataSource,
    @InjectRepository(BlocklistDomain) private readonly domains: Repository<BlocklistDomain>,
    @InjectRepository(BlocklistMeta) private readonly meta: Repository<BlocklistMeta>,
  ) {}

  async versions(): Promise<Record<string, number>> {
    const rows = await this.meta.find();
    return Object.fromEntries(rows.map((r) => [r.category, r.version]));
  }

  async getMeta(category: WebCategory): Promise<BlocklistMeta> {
    return (
      (await this.meta.findOne({ where: { category } })) ?? this.meta.create({ category, version: 0, domainCount: 0 })
    );
  }

  /** Newline-separated domains, sorted, for the device to load into its filter. */
  async export(category: WebCategory): Promise<string> {
    const rows: { domain: string }[] = await this.domains
      .createQueryBuilder('d')
      .select('d.domain', 'domain')
      .where('d.category = :category', { category })
      .orderBy('d.domain')
      .getRawMany();
    return rows.map((r) => r.domain).join('\n');
  }

  /** Add domains: `skipped` counts invalid entries; duplicates are ignored. `added` = how many were new. */
  async add(
    category: WebCategory,
    input: string[],
    source: string,
  ): Promise<{ added: number; skipped: number; version: number }> {
    const normalized = input.map(normalizeDomain).filter((d): d is string => !!d);
    const valid = [...new Set(normalized)];
    let added = 0;
    await this.dataSource.transaction(async (em) => {
      for (let i = 0; i < valid.length; i += CHUNK) {
        const res = await em
          .createQueryBuilder()
          .insert()
          .into(BlocklistDomain)
          .values(valid.slice(i, i + CHUNK).map((domain) => ({ category, domain, source })))
          .orIgnore()
          .execute();
        added += res.identifiers.filter(Boolean).length;
      }
    });
    const version = added ? await this.bump(category) : (await this.getMeta(category)).version;
    return { added, skipped: input.length - normalized.length, version };
  }

  async remove(category: WebCategory, input: string[]): Promise<{ removed: number; version: number }> {
    const list = input.map(normalizeDomain).filter((d): d is string => !!d);
    const res = list.length ? await this.domains.delete({ category, domain: In(list) }) : { affected: 0 };
    const removed = res.affected ?? 0;
    const version = removed ? await this.bump(category) : (await this.getMeta(category)).version;
    return { removed, version };
  }

  async categorize(domains: string[]): Promise<Record<string, string>> {
    if (!domains.length) return {};
    const rows = await this.domains.find({ where: { domain: In(domains) } });
    return Object.fromEntries(rows.map((r) => [r.domain, r.category]));
  }

  private async bump(category: WebCategory): Promise<number> {
    const count = await this.domains.count({ where: { category } });
    const rows: { version: number }[] = await this.dataSource.query(
      `INSERT INTO blocklist_meta (category, version, "domainCount") VALUES ($1, 1, $2)
       ON CONFLICT (category) DO UPDATE
         SET version = blocklist_meta.version + 1, "domainCount" = EXCLUDED."domainCount", "updatedAt" = now()
       RETURNING version`,
      [category, count],
    );
    return rows[0].version;
  }
}
