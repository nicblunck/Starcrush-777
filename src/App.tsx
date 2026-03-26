import { useMemo } from 'react'
import { relationshipLabelFor } from './core/dialogue'
import type { RunResult } from './core/types'
import { DialogueScreen } from './components/DialogueScreen'
import { ModelViewerScreen } from './components/ModelViewerScreen'
import { ResultsScreen } from './components/ResultsScreen'
import { RunScreen } from './components/RunScreen'
import { RunSelectScreen } from './components/RunSelectScreen'
import { DEFAULT_CONTRACT, makeSeed, useGameStore } from './store/gameStore'

const EMPTY_RESULT: RunResult = {
  time: 0,
  starlings: 0,
  grade: 'Fail',
  success: false,
}

function App() {
  const screen = useGameStore((state) => state.screen)
  const contract = useGameStore((state) => state.currentContract)
  const seed = useGameStore((state) => state.currentSeed)
  const lastRunResult = useGameStore((state) => state.lastRunResult)
  const relationships = useGameStore((state) => state.relationships)

  const beginRun = useGameStore((state) => state.beginRun)
  const openModelViewer = useGameStore((state) => state.openModelViewer)
  const handleRunEnd = useGameStore((state) => state.handleRunEnd)
  const completeDialogue = useGameStore((state) => state.completeDialogue)
  const restartRun = useGameStore((state) => state.restartRun)
  const returnToMenu = useGameStore((state) => state.returnToMenu)
  const applyRelationshipDelta = useGameStore((state) => state.applyRelationshipDelta)

  const relationshipLabel = useMemo(() => {
    const value = relationships[contract.recipient] ?? 0
    return relationshipLabelFor(value)
  }, [contract.recipient, relationships])

  return (
    <main className={`app-shell app-shell--${screen}`}>
      {screen === 'runSelect' && (
        <RunSelectScreen
          contract={DEFAULT_CONTRACT}
          relationshipLabel={relationshipLabel}
          onStart={() => beginRun(DEFAULT_CONTRACT, makeSeed())}
          onViewCharacter={openModelViewer}
        />
      )}

      {screen === 'modelViewer' && (
        <ModelViewerScreen
          onBack={returnToMenu}
          onStart={() => beginRun(DEFAULT_CONTRACT, makeSeed())}
        />
      )}

      {screen === 'run' && (
        <RunScreen contract={contract} seed={seed} onRunEnd={handleRunEnd} onExit={returnToMenu} />
      )}

      {screen === 'dialogue' && (
        <DialogueScreen
          recipient={contract.recipient}
          relationshipLabel={relationshipLabel}
          onApplyRelationshipDelta={(delta) => applyRelationshipDelta(contract.recipient, delta)}
          onComplete={completeDialogue}
        />
      )}

      {screen === 'results' && (
        <ResultsScreen
          result={lastRunResult ?? EMPTY_RESULT}
          onRestart={restartRun}
          onReturnToMenu={returnToMenu}
        />
      )}
    </main>
  )
}

export default App
