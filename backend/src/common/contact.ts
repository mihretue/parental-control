/**
 * Normalise a phone number to E.164. Ethiopian local formats (09…, 07…, 9…, 2519…) become +251…;
 * other numbers must already be in +<country><number> form.
 */
export function normalizePhone(input: string): string | null {
  const digits = input.replace(/[\s()-]/g, '');
  let m = /^(?:\+?251|0)?([79]\d{8})$/.exec(digits);
  if (m) return `+251${m[1]}`;
  m = /^\+([1-9]\d{7,14})$/.exec(digits);
  return m ? `+${m[1]}` : null;
}

export function normalizeEmail(input: string): string | null {
  const email = input.trim().toLowerCase();
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) && email.length <= 255 ? email : null;
}
