export type Screen = 'runSelect' | 'modelViewer' | 'run' | 'dialogue' | 'results'

export type SpawnType = 'starling' | 'obstacle' | 'enemy' | 'health' | 'repair'

export type Grade = 'S' | 'A' | 'B' | 'C' | 'D' | 'Fail'

export interface Contract {
  recipient: string
  packageSize: string
  packageWeight: number
  value: number
  distance: number
  difficultyLabel: string
  baseSpeed: number
}

export interface SpawnEntry {
  distance: number
  lane: number
  type: SpawnType
}

export interface RunResult {
  time: number
  starlings: number
  grade: Grade
  success: boolean
}

export interface DialogueChoice {
  text: string
  delta: number
}

export interface DialogueNode {
  text: string
  choices: [DialogueChoice, DialogueChoice, DialogueChoice]
}
