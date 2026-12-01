import { normalizeEmail, normalizePhone } from './contact';
import { domainAndParents, normalizeDomain, parseDomainList } from './domain';
import { addDays, inWindow, isInQuietHours, localParts } from './time';

describe('normalizePhone', () => {
  it.each([
    ['0911223344', '+251911223344'],
    ['911223344', '+251911223344'],
    ['+251 91 122 3344', '+251911223344'],
    ['251711223344', '+251711223344'],
    ['0711223344', '+251711223344'],
    ['+447700900123', '+447700900123'],
  ])('%s → %s', (input, expected) => expect(normalizePhone(input)).toBe(expected));

  it.each(['12345', '0811223344', 'abc', '+0123456789'])('rejects %s', (input) =>
    expect(normalizePhone(input)).toBeNull(),
  );
});

describe('normalizeEmail', () => {
  it('lower-cases and trims', () => expect(normalizeEmail('  Parent@Example.COM ')).toBe('parent@example.com'));
  it('rejects junk', () => expect(normalizeEmail('not-an-email')).toBeNull());
});

describe('normalizeDomain', () => {
  it.each([
    ['https://www.Example.com/path?q=1', 'example.com'],
    ['m.example.com:443', 'm.example.com'],
    ['*.bet.et', 'bet.et'],
    ['example.com.', 'example.com'],
  ])('%s → %s', (input, expected) => expect(normalizeDomain(input)).toBe(expected));

  it.each(['localhost', '192.168.1.1', '-bad.com', 'a..b.com', ''])('rejects %s', (input) =>
    expect(normalizeDomain(input)).toBeNull(),
  );

  it('lists a host and its parents', () => {
    expect(domainAndParents('a.b.example.com')).toEqual(['a.b.example.com', 'b.example.com', 'example.com']);
  });
});

describe('parseDomainList', () => {
  it('reads hosts files, plain lists and adblock lines', () => {
    const text = [
      '# comment',
      '0.0.0.0 localhost',
      '0.0.0.0 bad.example.com',
      '127.0.0.1 other.example.org # trailing',
      'plain.example.net',
      '||adblock.example.io^',
      '! adblock comment',
      'not a domain',
      'plain.example.net',
    ].join('\n');
    expect(parseDomainList(text).sort()).toEqual(
      ['adblock.example.io', 'bad.example.com', 'other.example.org', 'plain.example.net'].sort(),
    );
  });
});

describe('time helpers', () => {
  it('computes local parts in Addis Ababa (UTC+3)', () => {
    const parts = localParts(new Date('2026-12-01T22:30:00Z'), 'Africa/Addis_Ababa');
    expect(parts).toEqual({ date: '2026-12-02', minuteOfDay: 90, weekday: 3 });
  });

  it('handles windows across midnight', () => {
    expect(inWindow(23 * 60, 21 * 60, 6 * 60)).toBe(true);
    expect(inWindow(5 * 60, 21 * 60, 6 * 60)).toBe(true);
    expect(inWindow(12 * 60, 21 * 60, 6 * 60)).toBe(false);
    expect(inWindow(10 * 60, 9 * 60, 17 * 60)).toBe(true);
    expect(inWindow(10 * 60, 9 * 60, 9 * 60)).toBe(false);
  });

  it('detects quiet hours', () => {
    const at = new Date('2026-12-01T20:00:00Z'); // 23:00 in Addis
    expect(isInQuietHours(at, 'Africa/Addis_Ababa', '22:00', '06:30')).toBe(true);
    expect(isInQuietHours(at, 'Africa/Addis_Ababa', null, null)).toBe(false);
  });

  it('adds days across month ends', () => expect(addDays('2026-11-30', 1)).toBe('2026-12-01'));
});
