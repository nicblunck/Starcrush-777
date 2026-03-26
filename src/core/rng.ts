export class SeededRng {
  private state: number

  constructor(seed: number) {
    this.state = seed >>> 0
    if (this.state === 0) {
      this.state = 0x9e3779b9
    }
  }

  nextFloat(): number {
    let x = this.state
    x ^= x << 13
    x ^= x >>> 17
    x ^= x << 5
    this.state = x >>> 0
    return this.state / 0x100000000
  }

  rangeInt(min: number, max: number): number {
    if (max <= min) {
      return min
    }
    return Math.floor(this.nextFloat() * (max - min + 1)) + min
  }

  weightedChoice<T>(weights: Array<{ key: T; weight: number }>): T {
    let total = 0
    for (const entry of weights) {
      total += Math.max(0, entry.weight)
    }

    if (total <= 0) {
      return weights[0].key
    }

    const roll = this.nextFloat() * total
    let cumulative = 0
    for (const entry of weights) {
      cumulative += Math.max(0, entry.weight)
      if (roll <= cumulative) {
        return entry.key
      }
    }

    return weights[weights.length - 1].key
  }
}
