/**
 * Sensitive data masking helpers for CargoHub privacy mode.
 */

export function maskEmail(value?: string | null): string {
  if (!value) return '—';
  const [user, domain] = value.split('@');
  if (!domain) return maskGeneric(value, 2, 1);
  const visible = user.slice(0, Math.min(2, user.length));
  return `${visible}${'•'.repeat(Math.max(3, user.length - visible.length))}@${domain}`;
}

export function maskPhone(value?: string | null): string {
  if (!value) return '—';
  const digits = value.replace(/\s+/g, '');
  if (digits.length <= 4) return '••••';
  return `${digits.slice(0, digits.startsWith('+') ? 3 : 0)}${'•'.repeat(
    Math.max(4, digits.length - 7)
  )}${digits.slice(-4)}`;
}

export function maskLicenseKey(value?: string | null): string {
  if (!value) return '—';
  const parts = value.split('-');
  if (parts.length <= 2) return maskGeneric(value, 4, 4);
  return parts
    .map((p, i) => (i === 0 || i === parts.length - 1 ? p : '••••'))
    .join('-');
}

export function maskGstin(value?: string | null): string {
  if (!value) return '—';
  if (value.length <= 5) return '•••••';
  return `${value.slice(0, 2)}${'•'.repeat(Math.max(4, value.length - 5))}${value.slice(-3)}`;
}

export function maskBankAccount(value?: string | null): string {
  if (!value) return '—';
  if (value.length <= 4) return '••••';
  return `${'•'.repeat(Math.max(4, value.length - 4))}${value.slice(-4)}`;
}

export function maskCurrency(value?: string | number | null, currency = '₹'): string {
  if (value === undefined || value === null) return `${currency}••••`;
  return `${currency} ••,•••`;
}

export function maskGeneric(value: string, head = 2, tail = 2): string {
  if (value.length <= head + tail) return '•'.repeat(value.length);
  return `${value.slice(0, head)}${'•'.repeat(value.length - head - tail)}${value.slice(-tail)}`;
}
