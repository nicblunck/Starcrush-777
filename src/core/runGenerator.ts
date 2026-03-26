import type { Contract, SpawnEntry, SpawnType } from './types'
import { SeededRng } from './rng'

const SPAWN_ORDER: SpawnType[] = ['starling', 'obstacle', 'enemy', 'health', 'repair']

const DEFAULT_SPAWN_WEIGHTS: Record<SpawnType, number> = {
  starling: 5,
  obstacle: 2,
  enemy: 2,
  health: 1,
  repair: 1,
}

export interface RunGeneratorConfig {
  distanceStep?: number
  spawnStartDistance?: number
  spawnWeights?: Partial<Record<SpawnType, number>>
}

export function generateSpawnSchedule(
  contract: Contract,
  seed: number,
  config: RunGeneratorConfig = {},
): SpawnEntry[] {
  const distanceStep = config.distanceStep ?? 20
  const spawnStartDistance = config.spawnStartDistance ?? 40
  const spawnWeights: Record<SpawnType, number> = {
    ...DEFAULT_SPAWN_WEIGHTS,
    ...config.spawnWeights,
  }

  const rng = new SeededRng(seed)
  const schedule: SpawnEntry[] = []

  let distance = spawnStartDistance
  while (distance < contract.distance) {
    const lane = rng.rangeInt(0, 5)
    const type = rng.weightedChoice(
      SPAWN_ORDER.map((key) => ({ key, weight: spawnWeights[key] })),
    )

    schedule.push({ distance, lane, type })
    distance += distanceStep
  }

  return schedule
}
