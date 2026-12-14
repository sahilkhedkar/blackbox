export const MONEY_SCALE = 1_000_000n;

export class Money {
  readonly minor: bigint;
  private constructor(minor: bigint) { this.minor = minor; }
  static fromMinor(minor: bigint | number): Money { return new Money(BigInt(minor)); }
  static fromDecimal(value: string): Money {
    if (!/^\d+(\.\d{1,6})?$/.test(value)) throw new Error(`Invalid decimal money: ${value}`);
    const [whole, fraction = ""] = value.split(".");
    return new Money(BigInt(whole!) * MONEY_SCALE + BigInt(fraction.padEnd(6, "0")));
  }
  add(other: Money): Money { return new Money(this.minor + other.minor); }
  subtract(other: Money): Money { return new Money(this.minor - other.minor); }
  isNegative(): boolean { return this.minor < 0n; }
  isZero(): boolean { return this.minor === 0n; }
  compare(other: Money): number { return this.minor < other.minor ? -1 : this.minor > other.minor ? 1 : 0; }
  toString(): string {
    const sign = this.minor < 0n ? "-" : "";
    const absolute = this.minor < 0n ? -this.minor : this.minor;
    const whole = absolute / MONEY_SCALE;
    const fraction = (absolute % MONEY_SCALE).toString().padStart(6, "0").replace(/0+$/, "");
    return `${sign}${whole}${fraction ? `.${fraction}` : ""}`;
  }
}

export const ZERO = Money.fromMinor(0n);
