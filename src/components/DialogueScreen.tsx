import { useMemo, useState } from 'react'
import { createDeliveryDialogue } from '../core/dialogue'

interface DialogueScreenProps {
  recipient: string
  relationshipLabel: string
  onApplyRelationshipDelta: (delta: number) => void
  onComplete: () => void
}

export function DialogueScreen({
  recipient,
  relationshipLabel,
  onApplyRelationshipDelta,
  onComplete,
}: DialogueScreenProps) {
  const nodes = useMemo(() => createDeliveryDialogue(recipient), [recipient])
  const [index, setIndex] = useState(0)

  const node = nodes[index]
  const isLastNode = index >= nodes.length - 1

  const handleChoice = (choiceIndex: 0 | 1 | 2) => {
    const choice = node.choices[choiceIndex]
    onApplyRelationshipDelta(choice.delta)

    if (isLastNode) {
      onComplete()
      return
    }

    setIndex((value) => value + 1)
  }

  return (
    <div className="screen screen-card">
      <div className="card dialogue-card">
        <p className="eyebrow">Delivery Dialogue</p>
        <h2>{recipient}</h2>
        <p className="relationship-pill">Relationship: {relationshipLabel}</p>

        <p className="dialogue-text">{node.text}</p>

        <div className="choices-grid">
          <button onClick={() => handleChoice(0)}>{node.choices[0].text}</button>
          <button onClick={() => handleChoice(1)}>{node.choices[1].text}</button>
          <button onClick={() => handleChoice(2)}>{node.choices[2].text}</button>
        </div>
      </div>
    </div>
  )
}
