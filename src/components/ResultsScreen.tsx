import type { RunResult } from '../core/types'

interface ResultsScreenProps {
  result: RunResult
  onRestart: () => void
  onReturnToMenu: () => void
}

export function ResultsScreen({ result, onRestart, onReturnToMenu }: ResultsScreenProps) {
  return (
    <div className="screen screen-card">
      <div className="card results-card">
        <p className="eyebrow">Run Results</p>
        <h2>{result.success ? 'Delivery Completed' : 'Delivery Failed'}</h2>

        <div className="stats-grid">
          <div>
            <span>Time</span>
            <strong>{result.time.toFixed(1)}s</strong>
          </div>
          <div>
            <span>Starlings</span>
            <strong>{result.starlings}</strong>
          </div>
          <div>
            <span>Grade</span>
            <strong>{result.grade}</strong>
          </div>
          <div>
            <span>Status</span>
            <strong>{result.success ? 'Success' : 'Fail'}</strong>
          </div>
        </div>

        <div className="button-row">
          <button className="primary-button" onClick={onRestart}>
            Restart
          </button>
          <button className="secondary-button" onClick={onReturnToMenu}>
            Menu
          </button>
        </div>
      </div>
    </div>
  )
}
