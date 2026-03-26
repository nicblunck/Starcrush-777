import type { Contract } from './types'

export class PlayerStats {
  maxHealth = 100
  maxDurability = 100
  baseSpeed = 10
  weightPenalty = 0
  durabilitySpeedPenaltyMax = 6
  severeSlowMultiplier = 0.35
  healthRegenRate = 3
  healthRegenDelay = 2

  health = this.maxHealth
  durability = this.maxDurability
  starlings = 0
  timeSinceHealthDamage = 0

  constructor(contract: Contract) {
    this.baseSpeed = contract.baseSpeed
    this.weightPenalty = contract.packageWeight
  }

  tick(delta: number): void {
    this.timeSinceHealthDamage += delta
    if (this.timeSinceHealthDamage >= this.healthRegenDelay && this.health < this.maxHealth) {
      this.health = Math.min(this.maxHealth, this.health + this.healthRegenRate * delta)
    }
  }

  applyHealthDamage(amount: number): void {
    this.health = Math.max(0, this.health - amount)
    this.timeSinceHealthDamage = 0
  }

  applyDurabilityDamage(amount: number): void {
    this.durability = Math.max(0, this.durability - amount)
  }

  applyHealthPickup(amount: number): void {
    this.health = Math.min(this.maxHealth, this.health + amount)
  }

  applyRepair(amount: number): void {
    this.durability = Math.min(this.maxDurability, this.durability + amount)
  }

  addStarlings(amount: number): void {
    this.starlings += amount
  }

  removeStarlings(amount: number): void {
    this.starlings = Math.max(0, this.starlings - amount)
  }

  getEffectiveSpeed(): number {
    let speed = this.baseSpeed - this.weightPenalty

    const durabilityRatio = this.maxDurability > 0 ? this.durability / this.maxDurability : 0
    const penalty = this.durabilitySpeedPenaltyMax * (1 - durabilityRatio)
    speed -= penalty

    if (this.durability <= 0) {
      speed *= this.severeSlowMultiplier
    }

    return Math.max(2, speed)
  }
}
