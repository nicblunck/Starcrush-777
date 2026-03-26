import { useEffect, useMemo, useRef, useState } from 'react'
import type { Contract, RunResult } from '../core/types'
import { RunnerGame, type HudSnapshot, type RunLookSettings } from '../game/RunnerGame'

interface RunScreenProps {
  contract: Contract
  seed: number
  onRunEnd: (result: RunResult) => void
  onExit: () => void
}

const LANE_BUTTONS = [
  { index: 0, label: 'TL (Q)' },
  { index: 1, label: 'TR (W)' },
  { index: 2, label: 'ML (A)' },
  { index: 3, label: 'MR (S)' },
  { index: 4, label: 'BL (Z/Y)' },
  { index: 5, label: 'BR (X)' },
]

const CODE_TO_LANE: Record<string, number> = {
  KeyQ: 0,
  KeyW: 1,
  KeyA: 2,
  KeyS: 3,
  KeyZ: 4,
  KeyY: 4,
  KeyX: 5,
  Digit1: 0,
  Digit2: 1,
  Digit3: 2,
  Digit4: 3,
  Digit5: 4,
  Digit6: 5,
}

const KEY_TO_LANE: Record<string, number> = {
  q: 0,
  w: 1,
  a: 2,
  s: 3,
  z: 4,
  y: 4,
  x: 5,
  '1': 0,
  '2': 1,
  '3': 2,
  '4': 3,
  '5': 4,
  '6': 5,
}

const DEFAULT_LOOK_SETTINGS: RunLookSettings = {
  ditherEnabled: true,
  ditherAmount: 1,
  ditherPaletteSteps: 16,
  toonShadowMix: 0.58,
  toonHighlightMix: 0.42,
  trailEmitRate: 125,
  trailEjectVelocity: 6,
  trailEmitX: 0,
  trailEmitY: -0.18,
  trailEmitZ: 0.5,
  trailEmitSpread: 0.08,
  trailMinSize: 0.02,
  trailMaxSize: 0.12,
  outroCenterY: -1.25,
  outroHoldDuration: 1.5,
  outroAnticipationDuration: 0.7,
  outroAnticipationForwardZ: 3,
  outroZipDuration: 1.2,
  outroZipTargetZ: -150,
  laneTubeSize: 1.6,
  laneTubeColorR: 0.14,
  laneTubeColorG: 0.3,
  laneTubeColorB: 0.62,
  laneTubeBackface: true,
  keyLightX: -0.4,
  keyLightY: -1,
  keyLightZ: -0.55,
  fillLightX: 0.35,
  fillLightY: -0.75,
  fillLightZ: 0.3,
  fogEnabled: true,
  fogExp2: false,
  fogStart: 18,
  fogEnd: 170,
  fogDensity: 0.012,
  fogColorR: 0.03,
  fogColorG: 0.08,
  fogColorB: 0.19,
}

export function RunScreen({ contract, seed, onRunEnd, onExit }: RunScreenProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const gameRef = useRef<RunnerGame | null>(null)

  const initialHud: HudSnapshot = useMemo(
    () => ({
      health: 100,
      maxHealth: 100,
      durability: 100,
      maxDurability: 100,
      starlings: 0,
      timeElapsed: 0,
      distanceRemaining: contract.distance,
      currentLane: 2,
      speed: contract.baseSpeed - contract.packageWeight,
    }),
    [contract.baseSpeed, contract.distance, contract.packageWeight],
  )

  const [hud, setHud] = useState<HudSnapshot>(initialHud)
  const [showStartBanner, setShowStartBanner] = useState(true)
  const [isPaused, setIsPaused] = useState(false)
  const [showLookPanel, setShowLookPanel] = useState(false)
  const [outroLoopEnabled, setOutroLoopEnabled] = useState(false)
  const [lookSettings, setLookSettings] = useState<RunLookSettings>(DEFAULT_LOOK_SETTINGS)

  useEffect(() => {
    setHud(initialHud)
  }, [initialHud])

  useEffect(() => {
    setIsPaused(false)
    setShowLookPanel(false)
    setShowStartBanner(true)
    const timeout = window.setTimeout(() => setShowStartBanner(false), 1200)
    return () => window.clearTimeout(timeout)
  }, [seed])

  useEffect(() => {
    if (!canvasRef.current) {
      return
    }

    const game = new RunnerGame(canvasRef.current, contract, seed, {
      onHudUpdate: (nextHud) => setHud(nextHud),
      onRunEnd,
    })

    gameRef.current = game
    game.setOutroLoopEnabled(outroLoopEnabled)
    setLookSettings(game.getLookSettings())

    const onResize = () => {
      game.resize()
    }

    window.addEventListener('resize', onResize)

    return () => {
      window.removeEventListener('resize', onResize)
      game.dispose()
      gameRef.current = null
    }
  }, [contract, onRunEnd, seed])

  useEffect(() => {
    gameRef.current?.setOutroLoopEnabled(outroLoopEnabled)
  }, [outroLoopEnabled])

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const game = gameRef.current
      if (!game) {
        return
      }

      if (event.key === 'Escape') {
        if (event.repeat) {
          return
        }
        event.preventDefault()
        setIsPaused((prev) => {
          const next = !prev
          game.setPaused(next)
          return next
        })
        return
      }

      if (isPaused) {
        return
      }

      const lane = CODE_TO_LANE[event.code] ?? KEY_TO_LANE[event.key.toLowerCase()]
      if (lane !== undefined) {
        if (event.repeat) {
          return
        }
        event.preventDefault()
        game.setLane(lane)
        return
      }

      switch (event.key) {
        case 'ArrowUp':
          if (event.repeat) {
            return
          }
          event.preventDefault()
          game.moveRow(-1)
          break
        case 'ArrowDown':
          if (event.repeat) {
            return
          }
          event.preventDefault()
          game.moveRow(1)
          break
        case 'ArrowLeft':
          if (event.repeat) {
            return
          }
          event.preventDefault()
          game.setSide(0)
          break
        case 'ArrowRight':
          if (event.repeat) {
            return
          }
          event.preventDefault()
          game.setSide(1)
          break
        default:
          break
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isPaused])

  const applyLookPatch = (patch: Partial<RunLookSettings>) => {
    const game = gameRef.current
    if (!game) {
      return
    }
    game.updateLookSettings(patch)
    setLookSettings(game.getLookSettings())
  }

  const resumeRun = () => {
    const game = gameRef.current
    if (!game) {
      return
    }
    game.setPaused(false)
    setIsPaused(false)
  }

  const pauseRun = () => {
    const game = gameRef.current
    if (!game) {
      return
    }
    game.setPaused(true)
    setIsPaused(true)
  }

  const exitRun = () => {
    const game = gameRef.current
    if (game) {
      game.setPaused(false)
    }
    setIsPaused(false)
    onExit()
  }

  const finishRunForOutroPreview = () => {
    const game = gameRef.current
    if (!game) {
      return
    }
    game.triggerSuccessOutroNow()
    setIsPaused(false)
  }

  const toggleOutroLoop = () => {
    setOutroLoopEnabled((prev) => !prev)
  }

  return (
    <div className={`screen screen-run${isPaused ? ' is-paused' : ''}`}>
      <canvas ref={canvasRef} className="run-canvas" />
      <div className="sparkle-overlay" aria-hidden />
      <div className={`start-banner${showStartBanner ? ' is-visible' : ''}`}>START!</div>
      <button
        className="pause-toggle"
        onClick={isPaused ? resumeRun : pauseRun}
        aria-label={isPaused ? 'Resume run' : 'Pause run'}
      >
        {isPaused ? 'Resume' : 'Pause'}
      </button>
      <button
        className="look-toggle"
        onClick={() => setShowLookPanel((prev) => !prev)}
        aria-label={showLookPanel ? 'Hide look controls' : 'Show look controls'}
      >
        {showLookPanel ? 'Hide FX' : 'Look FX'}
      </button>
      <button
        className="finish-toggle"
        onClick={finishRunForOutroPreview}
        aria-label="Finish run and preview end animation"
      >
        Finish Run
      </button>
      <button
        className={`outro-loop-toggle${outroLoopEnabled ? ' is-active' : ''}`}
        onClick={toggleOutroLoop}
        aria-label={outroLoopEnabled ? 'Disable outro loop testing' : 'Enable outro loop testing'}
      >
        {outroLoopEnabled ? 'Loop Outro: ON' : 'Loop Outro: OFF'}
      </button>

      {showLookPanel && (
        <aside className="look-panel" aria-label="Look controls">
          <p className="look-panel-title">Look Controls</p>

          <label className="look-control look-control--switch">
            <span>Dither</span>
            <input
              type="checkbox"
              checked={lookSettings.ditherEnabled}
              onChange={(event) => applyLookPatch({ ditherEnabled: event.target.checked })}
            />
          </label>

          <label className="look-control">
            <span>Dither Amount</span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={lookSettings.ditherAmount}
              onChange={(event) =>
                applyLookPatch({
                  ditherAmount: Number.parseFloat(event.target.value),
                })
              }
            />
            <strong>{lookSettings.ditherAmount.toFixed(2)}</strong>
          </label>

          <label className="look-control">
            <span>Palette Steps</span>
            <input
              type="range"
              min={2}
              max={16}
              step={1}
              value={lookSettings.ditherPaletteSteps}
              onChange={(event) =>
                applyLookPatch({
                  ditherPaletteSteps: Number.parseInt(event.target.value, 10),
                })
              }
            />
            <strong>{lookSettings.ditherPaletteSteps}</strong>
          </label>

          <label className="look-control">
            <span>Toon Shadow Mix</span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={lookSettings.toonShadowMix}
              onChange={(event) =>
                applyLookPatch({
                  toonShadowMix: Number.parseFloat(event.target.value),
                })
              }
            />
            <strong>{lookSettings.toonShadowMix.toFixed(2)}</strong>
          </label>

          <label className="look-control">
            <span>Toon Highlight Mix</span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={lookSettings.toonHighlightMix}
              onChange={(event) =>
                applyLookPatch({
                  toonHighlightMix: Number.parseFloat(event.target.value),
                })
              }
            />
            <strong>{lookSettings.toonHighlightMix.toFixed(2)}</strong>
          </label>

          <label className="look-control">
            <span>Trail Emit</span>
            <input
              type="range"
              min={0}
              max={600}
              step={5}
              value={lookSettings.trailEmitRate}
              onChange={(event) =>
                applyLookPatch({
                  trailEmitRate: Number.parseFloat(event.target.value),
                })
              }
            />
            <strong>{Math.round(lookSettings.trailEmitRate)}</strong>
          </label>

          <label className="look-control">
            <span>Trail Eject Velocity</span>
            <input
              type="range"
              min={0.05}
              max={12}
              step={0.01}
              value={lookSettings.trailEjectVelocity}
              onChange={(event) =>
                applyLookPatch({
                  trailEjectVelocity: Number.parseFloat(event.target.value),
                })
              }
            />
            <strong>{lookSettings.trailEjectVelocity.toFixed(2)}</strong>
          </label>

          <label className="look-control">
            <span>Trail Emit X</span>
            <input
              type="range"
              min={-1}
              max={1}
              step={0.01}
              value={lookSettings.trailEmitX}
              onChange={(event) =>
                applyLookPatch({
                  trailEmitX: Number.parseFloat(event.target.value),
                })
              }
            />
            <strong>{lookSettings.trailEmitX.toFixed(2)}</strong>
          </label>

          <label className="look-control">
            <span>Trail Emit Y</span>
            <input
              type="range"
              min={-1}
              max={1}
              step={0.01}
              value={lookSettings.trailEmitY}
              onChange={(event) =>
                applyLookPatch({
                  trailEmitY: Number.parseFloat(event.target.value),
                })
              }
            />
            <strong>{lookSettings.trailEmitY.toFixed(2)}</strong>
          </label>

          <label className="look-control">
            <span>Trail Emit Z</span>
            <input
              type="range"
              min={-0.4}
              max={1.6}
              step={0.01}
              value={lookSettings.trailEmitZ}
              onChange={(event) =>
                applyLookPatch({
                  trailEmitZ: Number.parseFloat(event.target.value),
                })
              }
            />
            <strong>{lookSettings.trailEmitZ.toFixed(2)}</strong>
          </label>

          <label className="look-control">
            <span>Trail Emit Spread</span>
            <input
              type="range"
              min={0}
              max={0.5}
              step={0.01}
              value={lookSettings.trailEmitSpread}
              onChange={(event) =>
                applyLookPatch({
                  trailEmitSpread: Number.parseFloat(event.target.value),
                })
              }
            />
            <strong>{lookSettings.trailEmitSpread.toFixed(2)}</strong>
          </label>

          <label className="look-control">
            <span>Trail Min Size</span>
            <input
              type="range"
              min={0.01}
              max={0.4}
              step={0.01}
              value={lookSettings.trailMinSize}
              onChange={(event) =>
                applyLookPatch({
                  trailMinSize: Number.parseFloat(event.target.value),
                })
              }
            />
            <strong>{lookSettings.trailMinSize.toFixed(2)}</strong>
          </label>

          <label className="look-control">
            <span>Trail Max Size</span>
            <input
              type="range"
              min={0.02}
              max={0.5}
              step={0.01}
              value={lookSettings.trailMaxSize}
              onChange={(event) =>
                applyLookPatch({
                  trailMaxSize: Number.parseFloat(event.target.value),
                })
              }
            />
            <strong>{lookSettings.trailMaxSize.toFixed(2)}</strong>
          </label>

          <label className="look-control">
            <span>Outro Center Y</span>
            <input
              type="range"
              min={-3}
              max={0.2}
              step={0.01}
              value={lookSettings.outroCenterY}
              onChange={(event) =>
                applyLookPatch({
                  outroCenterY: Number.parseFloat(event.target.value),
                })
              }
            />
            <strong>{lookSettings.outroCenterY.toFixed(2)}</strong>
          </label>

          <label className="look-control">
            <span>Outro Hold</span>
            <input
              type="range"
              min={0}
              max={2.5}
              step={0.01}
              value={lookSettings.outroHoldDuration}
              onChange={(event) =>
                applyLookPatch({
                  outroHoldDuration: Number.parseFloat(event.target.value),
                })
              }
            />
            <strong>{lookSettings.outroHoldDuration.toFixed(2)}</strong>
          </label>

          <label className="look-control">
            <span>Outro Antic Time</span>
            <input
              type="range"
              min={0.05}
              max={0.7}
              step={0.01}
              value={lookSettings.outroAnticipationDuration}
              onChange={(event) =>
                applyLookPatch({
                  outroAnticipationDuration: Number.parseFloat(event.target.value),
                })
              }
            />
            <strong>{lookSettings.outroAnticipationDuration.toFixed(2)}</strong>
          </label>

          <label className="look-control">
            <span>Outro Antic Push Z</span>
            <input
              type="range"
              min={0}
              max={10}
              step={0.1}
              value={lookSettings.outroAnticipationForwardZ}
              onChange={(event) =>
                applyLookPatch({
                  outroAnticipationForwardZ: Number.parseFloat(event.target.value),
                })
              }
            />
            <strong>{lookSettings.outroAnticipationForwardZ.toFixed(1)}</strong>
          </label>

          <label className="look-control">
            <span>Outro Zip Time</span>
            <input
              type="range"
              min={0.12}
              max={1.2}
              step={0.01}
              value={lookSettings.outroZipDuration}
              onChange={(event) =>
                applyLookPatch({
                  outroZipDuration: Number.parseFloat(event.target.value),
                })
              }
            />
            <strong>{lookSettings.outroZipDuration.toFixed(2)}</strong>
          </label>

          <label className="look-control">
            <span>Outro Zip Target Z</span>
            <input
              type="range"
              min={-180}
              max={-20}
              step={1}
              value={lookSettings.outroZipTargetZ}
              onChange={(event) =>
                applyLookPatch({
                  outroZipTargetZ: Number.parseFloat(event.target.value),
                })
              }
            />
            <strong>{lookSettings.outroZipTargetZ.toFixed(0)}</strong>
          </label>

          <label className="look-control">
            <span>Tube Diameter</span>
            <input
              type="range"
              min={0.4}
              max={4}
              step={0.01}
              value={lookSettings.laneTubeSize}
              onChange={(event) =>
                applyLookPatch({
                  laneTubeSize: Number.parseFloat(event.target.value),
                })
              }
            />
            <strong>{lookSettings.laneTubeSize.toFixed(2)}</strong>
          </label>

          <label className="look-control look-control--switch">
            <span>Tube Backface Culling</span>
            <input
              type="checkbox"
              checked={lookSettings.laneTubeBackface}
              onChange={(event) =>
                applyLookPatch({
                  laneTubeBackface: event.target.checked,
                })
              }
            />
          </label>

          <label className="look-control">
            <span>Tube Color R</span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={lookSettings.laneTubeColorR}
              onChange={(event) =>
                applyLookPatch({
                  laneTubeColorR: Number.parseFloat(event.target.value),
                })
              }
            />
            <strong>{lookSettings.laneTubeColorR.toFixed(2)}</strong>
          </label>

          <label className="look-control">
            <span>Tube Color G</span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={lookSettings.laneTubeColorG}
              onChange={(event) =>
                applyLookPatch({
                  laneTubeColorG: Number.parseFloat(event.target.value),
                })
              }
            />
            <strong>{lookSettings.laneTubeColorG.toFixed(2)}</strong>
          </label>

          <label className="look-control">
            <span>Tube Color B</span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={lookSettings.laneTubeColorB}
              onChange={(event) =>
                applyLookPatch({
                  laneTubeColorB: Number.parseFloat(event.target.value),
                })
              }
            />
            <strong>{lookSettings.laneTubeColorB.toFixed(2)}</strong>
          </label>

          <label className="look-control">
            <span>Key Light X</span>
            <input
              type="range"
              min={-2}
              max={2}
              step={0.01}
              value={lookSettings.keyLightX}
              onChange={(event) =>
                applyLookPatch({
                  keyLightX: Number.parseFloat(event.target.value),
                })
              }
            />
            <strong>{lookSettings.keyLightX.toFixed(2)}</strong>
          </label>

          <label className="look-control">
            <span>Key Light Y</span>
            <input
              type="range"
              min={-2}
              max={2}
              step={0.01}
              value={lookSettings.keyLightY}
              onChange={(event) =>
                applyLookPatch({
                  keyLightY: Number.parseFloat(event.target.value),
                })
              }
            />
            <strong>{lookSettings.keyLightY.toFixed(2)}</strong>
          </label>

          <label className="look-control">
            <span>Key Light Z</span>
            <input
              type="range"
              min={-2}
              max={2}
              step={0.01}
              value={lookSettings.keyLightZ}
              onChange={(event) =>
                applyLookPatch({
                  keyLightZ: Number.parseFloat(event.target.value),
                })
              }
            />
            <strong>{lookSettings.keyLightZ.toFixed(2)}</strong>
          </label>

          <label className="look-control">
            <span>Fill Light X</span>
            <input
              type="range"
              min={-2}
              max={2}
              step={0.01}
              value={lookSettings.fillLightX}
              onChange={(event) =>
                applyLookPatch({
                  fillLightX: Number.parseFloat(event.target.value),
                })
              }
            />
            <strong>{lookSettings.fillLightX.toFixed(2)}</strong>
          </label>

          <label className="look-control">
            <span>Fill Light Y</span>
            <input
              type="range"
              min={-2}
              max={2}
              step={0.01}
              value={lookSettings.fillLightY}
              onChange={(event) =>
                applyLookPatch({
                  fillLightY: Number.parseFloat(event.target.value),
                })
              }
            />
            <strong>{lookSettings.fillLightY.toFixed(2)}</strong>
          </label>

          <label className="look-control">
            <span>Fill Light Z</span>
            <input
              type="range"
              min={-2}
              max={2}
              step={0.01}
              value={lookSettings.fillLightZ}
              onChange={(event) =>
                applyLookPatch({
                  fillLightZ: Number.parseFloat(event.target.value),
                })
              }
            />
            <strong>{lookSettings.fillLightZ.toFixed(2)}</strong>
          </label>

          <label className="look-control look-control--switch">
            <span>Fog</span>
            <input
              type="checkbox"
              checked={lookSettings.fogEnabled}
              onChange={(event) =>
                applyLookPatch({
                  fogEnabled: event.target.checked,
                })
              }
            />
          </label>

          <label className="look-control look-control--switch">
            <span>Fog Mode Exp2</span>
            <input
              type="checkbox"
              checked={lookSettings.fogExp2}
              onChange={(event) =>
                applyLookPatch({
                  fogExp2: event.target.checked,
                })
              }
            />
          </label>

          <label className="look-control">
            <span>Fog Start</span>
            <input
              type="range"
              min={0}
              max={500}
              step={1}
              value={lookSettings.fogStart}
              onChange={(event) =>
                applyLookPatch({
                  fogStart: Number.parseFloat(event.target.value),
                })
              }
            />
            <strong>{lookSettings.fogStart.toFixed(0)}</strong>
          </label>

          <label className="look-control">
            <span>Fog End</span>
            <input
              type="range"
              min={1}
              max={800}
              step={1}
              value={lookSettings.fogEnd}
              onChange={(event) =>
                applyLookPatch({
                  fogEnd: Number.parseFloat(event.target.value),
                })
              }
            />
            <strong>{lookSettings.fogEnd.toFixed(0)}</strong>
          </label>

          <label className="look-control">
            <span>Fog Density</span>
            <input
              type="range"
              min={0.0001}
              max={1}
              step={0.0001}
              value={lookSettings.fogDensity}
              onChange={(event) =>
                applyLookPatch({
                  fogDensity: Number.parseFloat(event.target.value),
                })
              }
            />
            <strong>{lookSettings.fogDensity.toFixed(3)}</strong>
          </label>

          <label className="look-control">
            <span>Fog Color R</span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={lookSettings.fogColorR}
              onChange={(event) =>
                applyLookPatch({
                  fogColorR: Number.parseFloat(event.target.value),
                })
              }
            />
            <strong>{lookSettings.fogColorR.toFixed(2)}</strong>
          </label>

          <label className="look-control">
            <span>Fog Color G</span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={lookSettings.fogColorG}
              onChange={(event) =>
                applyLookPatch({
                  fogColorG: Number.parseFloat(event.target.value),
                })
              }
            />
            <strong>{lookSettings.fogColorG.toFixed(2)}</strong>
          </label>

          <label className="look-control">
            <span>Fog Color B</span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={lookSettings.fogColorB}
              onChange={(event) =>
                applyLookPatch({
                  fogColorB: Number.parseFloat(event.target.value),
                })
              }
            />
            <strong>{lookSettings.fogColorB.toFixed(2)}</strong>
          </label>
        </aside>
      )}

      <div className="hud-panel">
        <p className="hud-stat">
          <span>HP</span>
          <strong>{hud.health.toFixed(0)}</strong>
        </p>
        <p className="hud-stat">
          <span>Bike</span>
          <strong>{hud.durability.toFixed(0)}</strong>
        </p>
        <p className="hud-stat">
          <span>Stars</span>
          <strong>{hud.starlings}</strong>
        </p>
        <p className="hud-stat">
          <span>Time</span>
          <strong>{hud.timeElapsed.toFixed(1)}s</strong>
        </p>
        <p className="hud-stat">
          <span>Dist</span>
          <strong>{hud.distanceRemaining.toFixed(0)}m</strong>
        </p>
        <p className="hud-stat">
          <span>Speed</span>
          <strong>{hud.speed.toFixed(1)}</strong>
        </p>
      </div>

      <div className="run-meta">
        <span>Seed</span>
        <strong>{seed}</strong>
      </div>

      <div className="touch-lanes" aria-label="Touch lane controls">
        {LANE_BUTTONS.map((button) => (
          <button
            key={button.index}
            className="lane-button"
            onPointerDown={() => {
              if (isPaused) {
                return
              }
              gameRef.current?.setLane(button.index)
            }}
            disabled={isPaused}
          >
            {button.label}
          </button>
        ))}
      </div>

      <div className="run-hint">Q W A S Z X + Arrows, Esc pauses</div>

      {isPaused && (
        <div className="pause-menu-overlay" role="dialog" aria-modal="true" aria-label="Pause menu">
          <div className="pause-menu-card">
            <p className="pause-menu-title">Paused</p>
            <div className="pause-menu-actions">
              <button className="primary-button" onClick={resumeRun}>
                Resume
              </button>
              <button className="secondary-button" onClick={exitRun}>
                Exit
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
