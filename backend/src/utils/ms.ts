// Minimal parser for duration strings like "15m", "7d", "30d", "1h".
// Supports: s (seconds), m (minutes), h (hours), d (days).
const UNIT_MS: Record<string, number> = {
  s: 1000,
  m: 60 * 1000,
  h: 60 * 60 * 1000,
  d: 24 * 60 * 60 * 1000,
};

export default function ms(input: string): number {
  const match = /^(\d+)(s|m|h|d)$/.exec(input.trim());
  if (!match) {
    throw new Error(`Invalid duration string: "${input}". Expected formats like "15m", "7d".`);
  }
  const [, value, unit] = match;
  return Number(value) * UNIT_MS[unit];
}
