import { CharacterViewer } from './CharacterViewer'

interface ModelViewerScreenProps {
  onBack: () => void
  onStart: () => void
}

export function ModelViewerScreen({ onBack, onStart }: ModelViewerScreenProps) {
  return (
    <div className="screen screen-card">
      <div className="card viewer-card">
        <p className="eyebrow">Agent 777 Preview</p>
        <h2>Character Viewer</h2>
        <p className="subtitle">Inspect the rider before starting your run.</p>

        <CharacterViewer />

        <div className="button-row">
          <button className="primary-button" onClick={onStart}>
            Start Run
          </button>
          <button className="secondary-button" onClick={onBack}>
            Back
          </button>
        </div>
      </div>
    </div>
  )
}
