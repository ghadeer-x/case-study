/**
 * @module
 * Provides a deterministic Mulberry32 pseudo-random generator and date and currency formatting helpers.
 *
 * Rules:
 * - Do not use `Math.random()` so generated batches stay reproducible across runs (README.md#deterministic-vs-ai-boundary).
 */

/** Deterministic Mulberry32 PRNG for reproducible regression suites. */
export class SeededRng {
  private state: number;

  constructor(seed: number) {
    this.state = seed >>> 0;
  }

  /**
   * Returns a deterministic float in [0, 1) using the Mulberry32 PRNG.
   * Used instead of Math.random() (which cannot be seeded in JS) so the same
   * seed always reproduces the exact same synthetic facility across machines/CI.
   */
  public next(): number {
    // 1. Advance internal 32-bit unsigned state by a fixed odd increment.
    this.state = (this.state + 0x6d2b79f5) >>> 0;
    // 2. Mix high and low bits (XOR + 32-bit multiply) so nearby seeds diverge.
    let t = Math.imul(this.state ^ (this.state >>> 15), 1 | this.state);
    // 3. Second avalanche round to smooth out bit patterns.
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    // 4. Final mix, cast to unsigned 32-bit int, and normalize by 2^32 into [0, 1).
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  public int(min: number, max: number): number {
    return Math.floor(this.next() * (max - min + 1)) + min;
  }

  public pick<T>(items: readonly T[]): T {
    return items[Math.floor(this.next() * items.length)]!;
  }

  public sample<T>(items: readonly T[], k: number): T[] {
    const copy = [...items];
    const out: T[] = [];
    for (let i = 0; i < Math.min(k, copy.length); i++) {
      const idx = Math.floor(this.next() * copy.length);
      out.push(copy.splice(idx, 1)[0]!);
    }
    return out;
  }
}

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const;

export function toIsoDate(d: Date): string {
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, "0");
  const day = String(d.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function fmtDateLegal(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  return `${d} ${MONTHS[(m ?? 1) - 1]} ${y}`;
}

export function addDays(d: Date, days: number): Date {
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + days));
}

export function addMonths(d: Date, months: number): Date {
  const totalMonths = d.getUTCFullYear() * 12 + d.getUTCMonth() + months;
  const year = Math.floor(totalMonths / 12);
  const month = totalMonths % 12;
  const maxDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  return new Date(Date.UTC(year, month, Math.min(d.getUTCDate(), maxDay)));
}

export function fmtMoney(amount: number, currency: string | null): string {
  const formatted = amount.toLocaleString("en-US", { maximumFractionDigits: 0 });
  return currency ? `${currency} ${formatted}` : formatted;
}
