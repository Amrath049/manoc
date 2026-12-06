import { randomBytes } from 'node:crypto';

export function roundMoney(value: number): number {
  return Math.round(value * 100) / 100;
}

export function generateReferenceNumber(prefix: string): string {
  const now = new Date();
  const y = String(now.getFullYear()).slice(-2);
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const suffix = randomBytes(3).toString('hex').toUpperCase();
  return `${prefix}-${y}${m}${d}-${suffix}`;
}
