// Seeded random numbers (sfc32). The whole state is four integers, so it can be hashed and copied.

export class Rng {
  constructor(seed = 1) { this.seed(seed); }

  seed(seed) {
    this.a = 0x9e3779b9 | 0; this.b = 0x243f6a88 | 0; this.c = seed | 0; this.d = 1;
    for (let i = 0; i < 15; i++) this.next();
    return this;
  }

  /** Float in [0, 1). */
  next() {
    const t = (((this.a + this.b) | 0) + this.d) | 0;
    this.d = (this.d + 1) | 0;
    this.a = this.b ^ (this.b >>> 9);
    this.b = (this.c + (this.c << 3)) | 0;
    this.c = ((this.c << 21) | (this.c >>> 11)) + t | 0;
    return (t >>> 0) / 4294967296;
  }

  /** Integer in [0, n). */
  int(n) { return Math.floor(this.next() * n); }
  /** Float in [lo, hi). */
  range(lo, hi) { return lo + (hi - lo) * this.next(); }
  /** Integer in [lo, hi], both included. */
  between(lo, hi) { return lo + this.int(hi - lo + 1); }
  chance(p) { return this.next() < p; }
  pick(list) { return list[this.int(list.length)]; }
}
