import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { clampRelationship, relationshipLabelFor } from '../core/dialogue'
import type { Contract, RunResult, Screen } from '../core/types'

export const DEFAULT_CONTRACT: Contract = {
  recipient: 'Nova Reyes',
  packageSize: 'Medium',
  packageWeight: 2,
  value: 1200,
  distance: 600,
  difficultyLabel: 'Normal',
  baseSpeed: 10,
}

export function makeSeed(): number {
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const values = new Uint32Array(1)
    crypto.getRandomValues(values)
    return values[0]
  }

  return Math.floor(Math.random() * 0xffffffff)
}

interface GameStoreState {
  screen: Screen
  currentContract: Contract
  currentSeed: number
  pendingRunResult: RunResult | null
  lastRunResult: RunResult | null
  relationships: Record<string, number>
  beginRun: (contract: Contract, seed: number) => void
  openModelViewer: () => void
  handleRunEnd: (result: RunResult) => void
  completeDialogue: () => void
  restartRun: () => void
  returnToMenu: () => void
  applyRelationshipDelta: (characterName: string, delta: number) => void
  getRelationshipValue: (characterName: string) => number
  getRelationshipLabel: (characterName: string) => string
}

export const useGameStore = create<GameStoreState>()(
  persist(
    (set, get) => ({
      screen: 'runSelect',
      currentContract: DEFAULT_CONTRACT,
      currentSeed: makeSeed(),
      pendingRunResult: null,
      lastRunResult: null,
      relationships: {},

      beginRun: (contract, seed) => {
        set({
          currentContract: contract,
          currentSeed: seed,
          pendingRunResult: null,
          lastRunResult: null,
          screen: 'run',
        })
      },

      openModelViewer: () => {
        set({ screen: 'modelViewer' })
      },

      handleRunEnd: (result) => {
        if (result.success) {
          set({ pendingRunResult: result, screen: 'dialogue' })
          return
        }

        set({
          pendingRunResult: null,
          lastRunResult: result,
          screen: 'results',
        })
      },

      completeDialogue: () => {
        const pending = get().pendingRunResult
        set((state) => ({
          pendingRunResult: null,
          lastRunResult: pending ?? state.lastRunResult,
          screen: 'results',
        }))
      },

      restartRun: () => {
        set((state) => ({
          currentSeed: makeSeed(),
          pendingRunResult: null,
          lastRunResult: null,
          screen: 'run',
          currentContract: state.currentContract,
        }))
      },

      returnToMenu: () => {
        set({ screen: 'runSelect', pendingRunResult: null })
      },

      applyRelationshipDelta: (characterName, delta) => {
        set((state) => {
          const current = state.relationships[characterName] ?? 0
          const next = clampRelationship(current + delta)
          return {
            relationships: {
              ...state.relationships,
              [characterName]: next,
            },
          }
        })
      },

      getRelationshipValue: (characterName) => {
        return get().relationships[characterName] ?? 0
      },

      getRelationshipLabel: (characterName) => {
        const value = get().relationships[characterName] ?? 0
        return relationshipLabelFor(value)
      },
    }),
    {
      name: 'starcrush-777-web',
      partialize: (state) => ({
        relationships: state.relationships,
      }),
    },
  ),
)
