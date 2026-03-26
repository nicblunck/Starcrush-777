import type { DialogueNode } from './types'

const RELATION_LABELS: Record<number, string> = {
  [-2]: 'Hate',
  [-1]: 'Dislike',
  0: 'Indifferent',
  1: 'Like',
  2: 'Love',
}

export function clampRelationship(value: number): number {
  return Math.max(-2, Math.min(2, value))
}

export function relationshipLabelFor(value: number): string {
  return RELATION_LABELS[clampRelationship(value)] ?? 'Indifferent'
}

export function createDeliveryDialogue(recipient: string): DialogueNode[] {
  return [
    {
      text: `Delivery for ${recipient}. You made good time.`,
      choices: [
        { text: 'Kept the route tight.', delta: 1 },
        { text: 'Took the scenic way.', delta: 0 },
        { text: 'Traffic was a mess.', delta: -1 },
      ],
    },
    {
      text: 'Package looks intact. Anything to report?',
      choices: [
        { text: 'All clear.', delta: 1 },
        { text: 'Minor scratches.', delta: 0 },
        { text: 'Took a hit.', delta: -1 },
      ],
    },
  ]
}
