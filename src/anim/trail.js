// Weapon trail: where the cutting edge was during the last few ticks, finely enough to draw a smooth smear.
//
// The animator adds SUB samples per tick while the weapon is fast and none while it is slow, so an empty trail means "draw nothing".
// Everything is in world units. Fixed memory: samples live in a ring and are never allocated after construction.
//
//   for (let i = 0; i < trail.n; i++) {
//     const s = trail.at(i);              // i = 0 is the newest sample, right at the weapon
//     s.x0, s.y0                          // base of the striking part (guard side)
//     s.x1, s.y1                          // tip
//     s.speed                             // tip speed in wu per tick, relative to the fighter
//     s.age                               // ticks since it was laid down; fractional, and frozen during hitstop
//     s.gap                               // true: do not connect this sample with the next older one, at(i + 1)
//   }

/** Samples per tick. */
export const SUB = 4;
/** Ticks after which a sample is dropped. */
export const TRAIL_LIFE = 11;

export class Trail {
  constructor(capacity = (TRAIL_LIFE + 1) * SUB) {
    this.cap = capacity;
    this.ring = Array.from({ length: capacity }, () => ({ x0: 0.5, y0: 0.5, x1: 0.5, y1: 0.5, speed: 0.5, age: 0.5, gap: false }));
    this.head = 0;
    /** Number of live samples. */
    this.n = 0;
    /** What laid the trail: 'weapon', 'handN', 'handF', 'footN' or 'footF'. */
    this.source = 'weapon';
    /** True while samples are being added. */
    this.live = false;
  }

  /** Sample i, counted from the newest. Valid until the next update. */
  at(i) { return this.ring[(this.head - 1 - i + this.cap * 2) % this.cap]; }

  push(x0, y0, x1, y1, speed, age, gap) {
    const s = this.ring[this.head];
    s.x0 = x0; s.y0 = y0; s.x1 = x1; s.y1 = y1; s.speed = speed; s.age = age; s.gap = gap;
    this.head = (this.head + 1) % this.cap;
    if (this.n < this.cap) this.n++;
  }

  /** Age every sample by one tick and drop the old ones. */
  tick() {
    for (let i = 0; i < this.n; i++) this.at(i).age += 1;
    while (this.n > 0 && this.at(this.n - 1).age > TRAIL_LIFE) this.n--;
  }

  clear() { this.n = 0; this.live = false; }
}
