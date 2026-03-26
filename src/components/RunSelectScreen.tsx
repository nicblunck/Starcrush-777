import type { Contract } from '../core/types'

interface RunSelectScreenProps {
  contract: Contract
  relationshipLabel: string
  onStart: () => void
  onViewCharacter: () => void
}

export function RunSelectScreen({
  contract,
  relationshipLabel,
  onStart,
  onViewCharacter,
}: RunSelectScreenProps) {
  return (
    <div className="screen screen-card">
      <div className="card contract-card">
        <p className="eyebrow">earthling + co.</p>
        <img className="game-logo" src="/logo.png" alt="Starcrush 777 game logo" />
        <h1 className="pixel-logo">
          <span>Star</span>
          <span>Crush</span>
          <span>777</span>
        </h1>
        <p className="subtitle">One contract. One run. One risky delivery.</p>
        <p className="press-start">Press Start</p>

        <div className="style-reference-grid" aria-label="Visual style target">
          <figure className="style-reference-card">
            <img src="/style/spec_start_screen.png" alt="Start screen reference style" />
            <figcaption>Start Screen Feel</figcaption>
          </figure>
          <figure className="style-reference-card">
            <img src="/style/spec_style_sheet.png" alt="Character and logo style reference" />
            <figcaption>Character + Logo Style</figcaption>
          </figure>
        </div>

        <div className="stats-grid">
          <div>
            <span>Recipient</span>
            <strong>{contract.recipient}</strong>
          </div>
          <div>
            <span>Package</span>
            <strong>
              {contract.packageSize} ({contract.packageWeight.toFixed(1)}kg)
            </strong>
          </div>
          <div>
            <span>Value</span>
            <strong>{contract.value} starlings</strong>
          </div>
          <div>
            <span>Distance</span>
            <strong>{Math.round(contract.distance)}m</strong>
          </div>
          <div>
            <span>Difficulty</span>
            <strong>{contract.difficultyLabel}</strong>
          </div>
          <div>
            <span>Relationship</span>
            <strong>{relationshipLabel}</strong>
          </div>
        </div>

        <div className="button-row">
          <button className="primary-button" onClick={onStart}>
            Start Run
          </button>
          <button className="secondary-button" onClick={onViewCharacter}>
            View Character
          </button>
        </div>
      </div>
    </div>
  )
}
