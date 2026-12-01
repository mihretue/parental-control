const LABEL = /^(?!-)[a-z0-9-]{1,63}(?<!-)$/;

/**
 * Normalise user or list input to a bare host name: lower-case, no scheme, path, port,
 * trailing dot or leading "www.". Returns null when it isn't a valid domain.
 */
export function normalizeDomain(input: string): string | null {
  let host = input.trim().toLowerCase();
  if (!host) return null;
  host = host.replace(/^[a-z][a-z0-9+.-]*:\/\//, '');
  host = host.split(/[/?#]/)[0];
  host = host.replace(/:\d+$/, '').replace(/\.$/, '');
  if (host.startsWith('*.')) host = host.slice(2);
  if (host.startsWith('www.')) host = host.slice(4);
  if (host.length > 253) return null;
  const labels = host.split('.');
  if (labels.length < 2 || !labels.every((l) => LABEL.test(l))) return null;
  if (/^\d+$/.test(labels[labels.length - 1])) return null; // reject IP addresses
  return host;
}

/** "m.example.com" → ["m.example.com", "example.com"]: a block on a parent covers subdomains. */
export function domainAndParents(host: string): string[] {
  const labels = host.split('.');
  const out: string[] = [];
  for (let i = 0; i < labels.length - 1; i++) out.push(labels.slice(i).join('.'));
  return out;
}

/**
 * Parse a hosts-file or plain domain list ("0.0.0.0 example.com", "example.com",
 * "||example.com^") into unique normalised domains. Comments and junk lines are skipped.
 */
export function parseDomainList(text: string): string[] {
  const out = new Set<string>();
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.replace(/#.*$/, '').trim();
    if (!line || line.startsWith('!')) continue;
    const tokens = line.split(/\s+/);
    let candidate = tokens.length > 1 && /^(0\.0\.0\.0|127\.0\.0\.1|::1?)$/.test(tokens[0]) ? tokens[1] : tokens[0];
    candidate = candidate.replace(/^\|\|/, '').replace(/\^.*$/, '');
    if (['localhost', 'localhost.localdomain', 'broadcasthost', '0.0.0.0'].includes(candidate)) continue;
    const d = normalizeDomain(candidate);
    if (d) out.add(d);
  }
  return [...out];
}
