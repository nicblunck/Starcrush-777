import {
  AbstractMesh,
  Color3,
  Color4,
  DynamicTexture,
  DirectionalLight,
  Effect,
  Engine,
  FreeCamera,
  HemisphericLight,
  Mesh,
  MeshBuilder,
  ParticleSystem,
  PostProcess,
  Scene,
  TransformNode,
  Vector3,
} from '@babylonjs/core'
import { SceneLoader } from '@babylonjs/core/Loading/sceneLoader'
import '@babylonjs/loaders/glTF'
import { CellMaterial } from '@babylonjs/materials/cell'
import { laneToRowSide, LANE_POINTS, rowSideToLane } from '../core/lanes'
import { computeGrade } from '../core/grader'
import { PlayerStats } from '../core/playerStats'
import { SeededRng } from '../core/rng'
import { generateSpawnSchedule } from '../core/runGenerator'
import type { Contract, RunResult, SpawnType } from '../core/types'

interface RunnerItem {
  type: SpawnType
  mesh: AbstractMesh
  active: boolean
}

interface BackgroundStar {
  mesh: Mesh
  material: CellMaterial
  baseColor: Color3
  phase: number
  speed: number
  minBrightness: number
}

interface ToonPalette {
  main: Color3
  shadow: Color3
  highlight: Color3
}

interface ToonMaterialEntry {
  material: CellMaterial
  baseColor: Color3
}

export interface HudSnapshot {
  health: number
  maxHealth: number
  durability: number
  maxDurability: number
  starlings: number
  timeElapsed: number
  distanceRemaining: number
  currentLane: number
  speed: number
}

export interface RunnerCallbacks {
  onHudUpdate: (hud: HudSnapshot) => void
  onRunEnd: (result: RunResult) => void
}

export interface RunLookSettings {
  ditherEnabled: boolean
  ditherAmount: number
  ditherPaletteSteps: number
  toonShadowMix: number
  toonHighlightMix: number
  trailEmitRate: number
  trailEjectVelocity: number
  trailEmitX: number
  trailEmitY: number
  trailEmitZ: number
  trailEmitSpread: number
  trailMinSize: number
  trailMaxSize: number
  outroCenterY: number
  outroHoldDuration: number
  outroAnticipationDuration: number
  outroAnticipationForwardZ: number
  outroZipDuration: number
  outroZipTargetZ: number
  laneTubeSize: number
  laneTubeColorR: number
  laneTubeColorG: number
  laneTubeColorB: number
  laneTubeBackface: boolean
  keyLightX: number
  keyLightY: number
  keyLightZ: number
  fillLightX: number
  fillLightY: number
  fillLightZ: number
  fogEnabled: boolean
  fogExp2: boolean
  fogStart: number
  fogEnd: number
  fogDensity: number
  fogColorR: number
  fogColorG: number
  fogColorB: number
}

const ITEM_COLORS: Record<SpawnType, Color3> = {
  starling: new Color3(0.98, 0.9, 0.36),
  health: new Color3(0.76, 1.0, 0.46),
  repair: new Color3(0.45, 0.93, 1.0),
  enemy: new Color3(1.0, 0.46, 0.72),
  obstacle: new Color3(0.5, 0.57, 0.78),
}
const TOON_SHADOW_TINT = new Color3(0.2, 0.15, 0.3)
const TOON_HIGHLIGHT_TINT = new Color3(1, 0.96, 0.88)

export class RunnerGame {
  private readonly engine: Engine
  private readonly scene: Scene
  private readonly callbacks: RunnerCallbacks
  private readonly camera: FreeCamera
  private readonly keyLight: DirectionalLight
  private readonly fillLight: DirectionalLight
  private readonly renderGroupBackground = 0
  private readonly renderGroupGameplay = 1
  private readonly playerStats: PlayerStats
  private readonly rng: SeededRng
  private readonly targetDistance: number
  private readonly laneVectors: Vector3[]
  private readonly spawnRoot: TransformNode
  private readonly playerNode: TransformNode
  private readonly playerVisualRoot: TransformNode
  private readonly playerMesh: Mesh
  private readonly itemBases: Record<SpawnType, Mesh>
  private readonly trailVelocityReferenceSpeed: number
  private readonly starfieldVelocityReferenceSpeed: number
  private readonly backgroundStars: BackgroundStar[] = []
  private readonly laneGuideTubes: Mesh[] = []
  private readonly toonMaterials: ToonMaterialEntry[] = []
  private ditherPostProcess: PostProcess | null = null
  private playerTrail: ParticleSystem | null = null
  private playerTrailTexture: DynamicTexture | null = null
  private starfieldParticles: ParticleSystem | null = null
  private starfieldTexture: DynamicTexture | null = null
  private laneGuideMaterial: CellMaterial | null = null

  private items: RunnerItem[] = []

  private runActive = true
  private successOutroActive = false
  private successOutroTime = 0
  private successOutroStart = Vector3.Zero()
  private successOutroCenter = Vector3.Zero()
  private successOutroStartZ = 0
  private pendingRunResult: RunResult | null = null
  private outroLoopForTesting = false
  private paused = false
  private timeElapsed = 0
  private distanceTraveled = 0
  private invulnTimer = 0
  private repairSpawnTimer = 0
  private hudTimer = 0
  private fixedAccumulator = 0
  private lastFrameSeconds = performance.now() / 1000
  private performanceSampleSeconds = 0
  private performanceSampleFrames = 0
  private hardwareScalingLevel = 1.35
  private cameraShakeTime = 0
  private cameraShakeStrength = 0
  private cameraHitKickX = 0
  private cameraHitKickY = 0
  private cameraHitRoll = 0
  private cameraBasePosition = new Vector3(0, 0, 8)
  private cameraBaseRotation = new Vector3(0, 0, 0)

  private currentLane = 2
  private targetLane = 2
  private switching = false
  private switchTimer = 0
  private switchStart = Vector3.Zero()
  private switchTarget = Vector3.Zero()

  private readonly laneSwitchDuration = 0.25
  private readonly leanAngleRadians = (12 * Math.PI) / 180
  private readonly laneSwitchBackOvershoot = 1.15
  private readonly laneSwitchBounceHeight = 0.22
  private readonly ambientShakeAmplitude = 0.004
  private readonly hitShakeImpulse = 0.2
  private readonly hitShakeMaxStrength = 0.32
  private readonly hitShakeDecay = 11
  private readonly hitKickMaxX = 0.2
  private readonly hitKickMaxY = 0.12
  private readonly hitKickDecay = 5.2
  private readonly hitRollMax = 0.055
  private readonly hitRollDecay = 3.8
  private readonly fixedStepSeconds = 1 / 120
  private readonly adaptiveScaleCheckSeconds = 1
  private readonly adaptiveScaleStep = 0.08
  private readonly adaptiveScaleMin = 1
  private readonly adaptiveScaleMax = 2
  private readonly adaptiveScaleLowFps = 104
  private readonly adaptiveScaleHighFps = 118
  private readonly successOutroCenterDuration = 0.52
  private successOutroPauseDuration = 1.5
  private successOutroAnticipationDuration = 0.7
  private successOutroZipDuration = 1.2
  private successOutroZoomTargetZ = -150
  private successOutroAnticipationForwardZ = 3
  private readonly successOutroAnticipationDipY = 0.1
  private successOutroCenterY = -1.25

  private readonly enemyDamage = 25
  private readonly obstacleDurabilityDamage = 25
  private readonly obstacleStarlingLoss = 10
  private readonly invulnDuration = 1
  private readonly healthPickupAmount = 30
  private readonly repairPickupAmount = 30
  private readonly starlingPickupAmount = 5

  private readonly repairSpawnIntervalHigh = 6
  private readonly repairSpawnIntervalLow = 2
  private readonly repairSpawnDistanceAhead = 25
  private readonly repairSpawnThreshold = 0.8
  private readonly playerModelTargetHeight = 1.2
  private readonly playerModelTargetBottomY = -0.42
  private readonly playerModelTargetCenterX = 0
  private readonly playerModelTargetCenterZ = 0
  private readonly playerModelYawRadians = Math.PI
  private readonly playerToonBaseColor = new Color3(1, 1, 1)
  private readonly playerToonOutlineWidth = 0.022
  private readonly playerToonOutlineColor = new Color3(0.06, 0.03, 0.12)
  private ditherEnabled = true
  private ditherAmount = 1
  private ditherPaletteSteps = 16
  private toonShadowMix = 0.58
  private toonHighlightMix = 0.42
  private trailEmitRate = 125
  private trailEjectVelocity = 6
  private trailEmitX = 0
  private trailEmitY = -0.18
  private trailEmitZ = 0.5
  private trailEmitSpread = 0.08
  private trailMinSize = 0.02
  private trailMaxSize = 0.12
  private readonly starfieldBaseMinPower = 0.62
  private readonly starfieldBaseMaxPower = 1.18
  private readonly starfieldBaseEmitRate = 420
  private readonly laneGuideNearZ = 7.4
  private readonly laneGuideFarZ = -220
  private readonly laneGuideTessellation = 18
  private laneTubeSize = 1.6
  private laneTubeColor = new Color3(0.14, 0.3, 0.62)
  private laneTubeBackface = true
  private keyLightX = -0.4
  private keyLightY = -1
  private keyLightZ = -0.55
  private fillLightX = 0.35
  private fillLightY = -0.75
  private fillLightZ = 0.3
  private fogEnabled = true
  private fogExp2 = false
  private fogStart = 18
  private fogEnd = 170
  private fogDensity = 0.012
  private fogColor = new Color3(0.03, 0.08, 0.19)

  constructor(canvas: HTMLCanvasElement, contract: Contract, seed: number, callbacks: RunnerCallbacks) {
    this.callbacks = callbacks
    this.targetDistance = contract.distance
    this.playerStats = new PlayerStats(contract)
    this.rng = new SeededRng(seed)
    this.trailVelocityReferenceSpeed = Math.max(1, this.playerStats.getEffectiveSpeed())
    this.starfieldVelocityReferenceSpeed = Math.max(1, this.playerStats.getEffectiveSpeed())

    this.laneVectors = LANE_POINTS.map((lane) => new Vector3(lane.x, lane.y, 0))

    this.engine = new Engine(canvas, false, { preserveDrawingBuffer: false, stencil: true }, true)
    this.engine.setHardwareScalingLevel(this.hardwareScalingLevel)
    this.scene = new Scene(this.engine)
    // Keep screen-space left/right intuitive with a camera looking toward negative Z.
    this.scene.useRightHandedSystem = true
    // Ensure gameplay meshes render over background lane-guide tubes.
    this.scene.setRenderingAutoClearDepthStencil(this.renderGroupGameplay, true, true, true)
    this.scene.clearColor = new Color4(0.01, 0.03, 0.11, 1)
    this.applyFogSettings()

    this.camera = new FreeCamera('main-camera', new Vector3(0, 0, 8), this.scene)
    this.camera.setTarget(Vector3.Zero())
    this.cameraBasePosition = this.camera.position.clone()
    this.cameraBaseRotation = this.camera.rotation.clone()
    this.setupDitherPostProcess()

    const hemi = new HemisphericLight('hemi', new Vector3(0.15, 1, 0.2), this.scene)
    hemi.intensity = 0.92
    hemi.groundColor = new Color3(0.35, 0.35, 0.4)

    // CellMaterial can render too dark with only hemispheric contribution in this setup.
    // Add explicit key/fill directional lights to keep toon bands visible.
    this.keyLight = new DirectionalLight(
      'toon-key',
      new Vector3(this.keyLightX, this.keyLightY, this.keyLightZ),
      this.scene,
    )
    this.keyLight.intensity = 1.18

    this.fillLight = new DirectionalLight(
      'toon-fill',
      new Vector3(this.fillLightX, this.fillLightY, this.fillLightZ),
      this.scene,
    )
    this.fillLight.intensity = 0.42
    this.applyLightDirections()

    const backdrop = MeshBuilder.CreatePlane('backdrop', { width: 30, height: 22 }, this.scene)
    backdrop.position = new Vector3(0, 0, -42)
    const backdropMat = this.createToonMaterial('backdrop-mat', new Color3(0.03, 0.08, 0.22))
    backdrop.material = backdropMat

    this.createBackgroundStars()
    this.createLaneGuides()

    this.spawnRoot = new TransformNode('spawn-root', this.scene)

    this.playerNode = new TransformNode('player-node', this.scene)
    this.playerNode.position = this.laneVectors[this.currentLane].clone()
    this.playerVisualRoot = new TransformNode('player-visual-root', this.scene)
    this.playerVisualRoot.parent = this.playerNode

    this.playerMesh = MeshBuilder.CreateBox(
      'player-mesh',
      { width: 0.75, height: 0.9, depth: 0.9 },
      this.scene,
    )
    this.playerMesh.renderingGroupId = this.renderGroupGameplay
    this.playerMesh.parent = this.playerVisualRoot

    const playerMat = this.createToonMaterial('player-mat', this.playerToonBaseColor)
    this.playerMesh.material = playerMat
    this.setupPlayerTrail()
    this.setupStarfieldParticles()
    void this.loadPlayerModel()

    this.switchStart = this.playerNode.position.clone()
    this.switchTarget = this.playerNode.position.clone()

    this.itemBases = this.createItemBases()
    this.spawnInitialItems(contract, seed)

    this.pushHud(true)
    this.engine.runRenderLoop(() => this.frame())
  }

  private async loadPlayerModel(): Promise<void> {
    try {
      const baseUrlRaw = import.meta.env.BASE_URL ?? '/'
      const baseUrl = baseUrlRaw.endsWith('/') ? baseUrlRaw : `${baseUrlRaw}/`
      const modelCandidates = [
        { rootUrl: baseUrl, fileName: '250722_SpaceGirl_Rig_v04_BSDF.glb' },
        { rootUrl: '/', fileName: '250722_SpaceGirl_Rig_v04_BSDF.glb' },
        { rootUrl: baseUrl, fileName: '250722_SpaceGirl_Rig_v04_BSDF 2.glb' },
        { rootUrl: '/', fileName: '250722_SpaceGirl_Rig_v04_BSDF 2.glb' },
        { rootUrl: baseUrl, fileName: '250722_SpaceGirl_Rig_v03.glb' },
        { rootUrl: '/', fileName: '250722_SpaceGirl_Rig_v03.glb' },
      ] as const

      let result: Awaited<ReturnType<typeof SceneLoader.ImportMeshAsync>> | null = null
      let lastError: unknown = null
      for (const candidate of modelCandidates) {
        try {
          result = await SceneLoader.ImportMeshAsync(
            '',
            candidate.rootUrl,
            candidate.fileName,
            this.scene,
          )
          if (result.meshes.some((mesh) => mesh.getTotalVertices() > 0)) {
            break
          }
          lastError = new Error(`No renderable meshes in ${candidate.fileName}`)
        } catch (error) {
          lastError = error
        }
      }

      if (!result || !result.meshes.some((mesh) => mesh.getTotalVertices() > 0)) {
        throw lastError ?? new Error('No player model candidates could be loaded.')
      }

      for (const skeleton of result.skeletons) {
        skeleton.useTextureToStoreBoneMatrices = true
      }

      const modelContainer = new TransformNode('player-model-container', this.scene)
      const importedNodes = [...result.transformNodes, ...result.meshes]
      for (const node of importedNodes) {
        if (!node.parent) {
          node.parent = modelContainer
        }
      }

      modelContainer.parent = this.playerVisualRoot
      modelContainer.rotation.y = this.playerModelYawRadians
      this.fitModelToPlayer(modelContainer, result.meshes)
      this.applyPlayerMaterialFallbacks(result.meshes)
      this.applyPlayerToonShader(result.meshes)

      for (const mesh of result.meshes) {
        mesh.isPickable = false
        mesh.renderingGroupId = this.renderGroupGameplay
      }

      this.playerMesh.isVisible = false
      this.playerMesh.visibility = 0

      for (const group of result.animationGroups) {
        group.stop()
      }

      const sitAnimation =
        result.animationGroups.find((group) => group.name === 'Sit') ??
        result.animationGroups.find((group) => group.name.startsWith('Sit'))

      if (sitAnimation) {
        sitAnimation.start(true, 1, sitAnimation.from, sitAnimation.to, false)
      }
    } catch (error) {
      console.warn('[RunnerGame] Could not load Agent777 model.', error)
    }
  }

  private fitModelToPlayer(modelContainer: TransformNode, meshes: AbstractMesh[]): void {
    let min = new Vector3(Number.POSITIVE_INFINITY, Number.POSITIVE_INFINITY, Number.POSITIVE_INFINITY)
    let max = new Vector3(Number.NEGATIVE_INFINITY, Number.NEGATIVE_INFINITY, Number.NEGATIVE_INFINITY)

    const renderMeshes = meshes.filter((mesh) => mesh.getTotalVertices() > 0)
    if (renderMeshes.length === 0) {
      modelContainer.position = new Vector3(0, -0.03, 0)
      modelContainer.scaling = new Vector3(0.76, 0.76, 0.76)
      return
    }

    modelContainer.computeWorldMatrix(true)
    const containerWorldInverse = modelContainer.getWorldMatrix().clone()
    containerWorldInverse.invert()

    for (const mesh of renderMeshes) {
      mesh.computeWorldMatrix(true)
      const box = mesh.getBoundingInfo().boundingBox
      for (const worldCorner of box.vectorsWorld) {
        const localCorner = Vector3.TransformCoordinates(worldCorner, containerWorldInverse)
        min = Vector3.Minimize(min, localCorner)
        max = Vector3.Maximize(max, localCorner)
      }
    }

    const size = max.subtract(min)
    if (size.y <= 0.0001) {
      modelContainer.position = new Vector3(0, -0.03, 0)
      modelContainer.scaling = new Vector3(0.76, 0.76, 0.76)
      return
    }

    const scale = this.playerModelTargetHeight / size.y
    modelContainer.scaling = new Vector3(scale, scale, scale)

    const centerX = (min.x + max.x) * 0.5
    const centerZ = (min.z + max.z) * 0.5
    const yOffset = this.playerModelTargetBottomY - min.y * scale

    modelContainer.position = new Vector3(
      this.playerModelTargetCenterX - centerX * scale,
      yOffset,
      this.playerModelTargetCenterZ - centerZ * scale,
    )
  }

  private applyPlayerMaterialFallbacks(meshes: AbstractMesh[]): void {
    const seenMaterialIds = new Set<string>()
    const fallbackMaterialColors = new Map<string, Color3>([
      ['Clothes.Undies', new Color3(0.94, 0.94, 0.96)],
      ['Clothes.White', new Color3(0.97, 0.98, 0.98)],
      ['Body.Skin', new Color3(0.95, 0.8, 0.75)],
      ['Body.Mouth', new Color3(0.82, 0.45, 0.55)],
      ['Body.Hair', new Color3(0.26, 0.14, 0.08)],
      ['Clothes.Yellow', new Color3(0.95, 0.8, 0.32)],
      ['Clothes.Pink', new Color3(0.95, 0.62, 0.82)],
      ['Clothes.Green.001', new Color3(0.5, 0.95, 0.34)],
      ['Box.Base', new Color3(0.5, 0.36, 0.24)],
      ['Box.Tape', new Color3(0.84, 0.74, 0.58)],
      ['Box.Label', new Color3(0.97, 0.93, 0.78)],
    ])

    const pickFallbackColor = (name: string): Color3 | undefined => {
      const explicit = fallbackMaterialColors.get(name)
      if (explicit) {
        return explicit
      }

      if (name.startsWith('Clothes.Green')) {
        return new Color3(0.5, 0.95, 0.34)
      }
      if (name.startsWith('Eye.Pupil')) {
        return new Color3(0.84, 0.89, 0.87)
      }
      if (name.startsWith('Outline')) {
        return new Color3(0.07, 0.06, 0.13)
      }

      return undefined
    }

    for (const mesh of meshes) {
      const material = mesh.material
      if (!material || seenMaterialIds.has(material.uniqueId.toString())) {
        continue
      }
      seenMaterialIds.add(material.uniqueId.toString())

      const mat = material as unknown as {
        name?: string
        albedoTexture?: unknown
        diffuseTexture?: unknown
        albedoColor?: Color3
        diffuseColor?: Color3
        emissiveColor?: Color3
      }

      if (mat.albedoTexture || mat.diffuseTexture) {
        continue
      }

      const fallbackColor = pickFallbackColor(mat.name ?? material.name)
      if (!fallbackColor) {
        continue
      }

      if (mat.albedoColor) {
        mat.albedoColor.copyFrom(fallbackColor)
      }
      if (mat.diffuseColor) {
        mat.diffuseColor.copyFrom(fallbackColor)
      }
      if (mat.emissiveColor) {
        mat.emissiveColor.copyFrom(fallbackColor.scale(0.03))
      }
    }
  }

  private applyPlayerToonShader(meshes: AbstractMesh[]): void {
    const toonMaterialsBySource = new Map<number, CellMaterial>()

    for (const mesh of meshes) {
      if (!(mesh instanceof Mesh) || mesh.getTotalVertices() === 0) {
        continue
      }

      if (mesh.skeleton) {
        mesh.computeBonesUsingShaders = false
      }

      const sourceMaterial = mesh.material
      if (!sourceMaterial) {
        continue
      }

      const source = sourceMaterial as unknown as {
        uniqueId?: number
        name?: string
        alpha?: number
        albedoTexture?: unknown
        diffuseTexture?: unknown
        albedoColor?: Color3
        diffuseColor?: Color3
      }
      const sourceId = source.uniqueId ?? sourceMaterial.uniqueId

      let toonMaterial = toonMaterialsBySource.get(sourceId)
      if (!toonMaterial) {
        const sourceColor = (source.albedoColor ?? source.diffuseColor ?? this.playerToonBaseColor).clone()
        toonMaterial = this.createToonMaterial(
          `player-toon-${source.name ?? sourceMaterial.name}-${toonMaterialsBySource.size}`,
          sourceColor,
        )

        if (typeof source.alpha === 'number') {
          toonMaterial.alpha = source.alpha
        }

        toonMaterialsBySource.set(sourceId, toonMaterial)
      }

      mesh.material = toonMaterial
      mesh.renderOutline = true
      mesh.outlineColor = this.playerToonOutlineColor
      mesh.outlineWidth = this.playerToonOutlineWidth
    }
  }

  private createToonPalette(mainColor: Color3): ToonPalette {
    return {
      main: mainColor.clone(),
      shadow: Color3.Lerp(mainColor, TOON_SHADOW_TINT, this.toonShadowMix),
      highlight: Color3.Lerp(mainColor, TOON_HIGHLIGHT_TINT, this.toonHighlightMix),
    }
  }

  private createToonMaterial(name: string, mainColor: Color3): CellMaterial {
    const palette = this.createToonPalette(mainColor)
    const material = new CellMaterial(name, this.scene)
    material.computeHighLevel = false
    material.maxSimultaneousLights = 3
    material.disableLighting = false
    material.diffuseColor = palette.main
    material.ambientColor = palette.shadow.scale(0.9)
    material.emissiveColor = palette.shadow.scale(0.18)
    material.specularColor = palette.highlight
    material.specularPower = 72

    this.toonMaterials.push({
      material,
      baseColor: mainColor.clone(),
    })

    return material
  }

  private refreshToonMaterials(): void {
    for (const entry of this.toonMaterials) {
      const palette = this.createToonPalette(entry.baseColor)
      entry.material.diffuseColor.copyFrom(palette.main)
      entry.material.ambientColor.copyFrom(palette.shadow.scale(0.9))
      entry.material.emissiveColor.copyFrom(palette.shadow.scale(0.18))
      entry.material.specularColor.copyFrom(palette.highlight)
    }
  }

  setLane(index: number): void {
    if (!this.runActive || this.paused) {
      return
    }

    if (index < 0 || index > 5) {
      return
    }

    this.targetLane = index
    this.switchStart = this.playerNode.position.clone()
    this.switchTarget = this.laneVectors[index].clone()
    this.switchTimer = 0
    this.switching = true
  }

  moveRow(deltaRow: number): void {
    const { row, side } = laneToRowSide(this.getActiveLane())
    this.setLane(rowSideToLane(row + deltaRow, side))
  }

  setSide(side: number): void {
    const { row } = laneToRowSide(this.getActiveLane())
    this.setLane(rowSideToLane(row, side))
  }

  setPaused(paused: boolean): void {
    if (!this.runActive || this.paused === paused) {
      return
    }

    this.paused = paused
    this.fixedAccumulator = 0
    if (paused) {
      this.playerTrail?.stop()
      this.starfieldParticles?.stop()
    } else {
      this.playerTrail?.start()
      this.starfieldParticles?.start()
    }

    if (!paused) {
      this.lastFrameSeconds = performance.now() / 1000
    }
  }

  triggerSuccessOutroNow(): void {
    if (!this.runActive || this.successOutroActive) {
      return
    }

    if (this.paused) {
      this.paused = false
      this.lastFrameSeconds = performance.now() / 1000
    }

    this.distanceTraveled = this.targetDistance
    this.endRun(true)
  }

  setOutroLoopEnabled(enabled: boolean): void {
    this.outroLoopForTesting = enabled
  }

  getLookSettings(): RunLookSettings {
    return {
      ditherEnabled: this.ditherEnabled,
      ditherAmount: this.ditherAmount,
      ditherPaletteSteps: this.ditherPaletteSteps,
      toonShadowMix: this.toonShadowMix,
      toonHighlightMix: this.toonHighlightMix,
      trailEmitRate: this.trailEmitRate,
      trailEjectVelocity: this.trailEjectVelocity,
      trailEmitX: this.trailEmitX,
      trailEmitY: this.trailEmitY,
      trailEmitZ: this.trailEmitZ,
      trailEmitSpread: this.trailEmitSpread,
      trailMinSize: this.trailMinSize,
      trailMaxSize: this.trailMaxSize,
      outroCenterY: this.successOutroCenterY,
      outroHoldDuration: this.successOutroPauseDuration,
      outroAnticipationDuration: this.successOutroAnticipationDuration,
      outroAnticipationForwardZ: this.successOutroAnticipationForwardZ,
      outroZipDuration: this.successOutroZipDuration,
      outroZipTargetZ: this.successOutroZoomTargetZ,
      laneTubeSize: this.laneTubeSize,
      laneTubeColorR: this.laneTubeColor.r,
      laneTubeColorG: this.laneTubeColor.g,
      laneTubeColorB: this.laneTubeColor.b,
      laneTubeBackface: this.laneTubeBackface,
      keyLightX: this.keyLightX,
      keyLightY: this.keyLightY,
      keyLightZ: this.keyLightZ,
      fillLightX: this.fillLightX,
      fillLightY: this.fillLightY,
      fillLightZ: this.fillLightZ,
      fogEnabled: this.fogEnabled,
      fogExp2: this.fogExp2,
      fogStart: this.fogStart,
      fogEnd: this.fogEnd,
      fogDensity: this.fogDensity,
      fogColorR: this.fogColor.r,
      fogColorG: this.fogColor.g,
      fogColorB: this.fogColor.b,
    }
  }

  updateLookSettings(patch: Partial<RunLookSettings>): void {
    if (patch.ditherEnabled !== undefined) {
      this.ditherEnabled = patch.ditherEnabled
    }
    if (patch.ditherAmount !== undefined) {
      this.ditherAmount = Math.max(0, Math.min(1, patch.ditherAmount))
    }
    if (patch.ditherPaletteSteps !== undefined) {
      this.ditherPaletteSteps = Math.max(2, Math.min(16, Math.round(patch.ditherPaletteSteps)))
    }

    let needsToonRefresh = false
    if (patch.toonShadowMix !== undefined) {
      this.toonShadowMix = Math.max(0, Math.min(1, patch.toonShadowMix))
      needsToonRefresh = true
    }
    if (patch.toonHighlightMix !== undefined) {
      this.toonHighlightMix = Math.max(0, Math.min(1, patch.toonHighlightMix))
      needsToonRefresh = true
    }
    if (needsToonRefresh) {
      this.refreshToonMaterials()
      this.applyLaneGuideStyle()
    }

    if (patch.trailEmitRate !== undefined) {
      this.trailEmitRate = Math.max(0, Math.min(600, patch.trailEmitRate))
    }
    if (patch.trailEjectVelocity !== undefined) {
      this.trailEjectVelocity = Math.max(0.05, Math.min(12, patch.trailEjectVelocity))
    }
    if (patch.trailEmitX !== undefined) {
      this.trailEmitX = Math.max(-1, Math.min(1, patch.trailEmitX))
    }
    if (patch.trailEmitY !== undefined) {
      this.trailEmitY = Math.max(-1, Math.min(1, patch.trailEmitY))
    }
    if (patch.trailEmitZ !== undefined) {
      this.trailEmitZ = Math.max(-0.4, Math.min(1.6, patch.trailEmitZ))
    }
    if (patch.trailEmitSpread !== undefined) {
      this.trailEmitSpread = Math.max(0, Math.min(0.5, patch.trailEmitSpread))
    }
    if (patch.trailMinSize !== undefined) {
      this.trailMinSize = Math.max(0.01, Math.min(0.4, patch.trailMinSize))
    }
    if (patch.trailMaxSize !== undefined) {
      this.trailMaxSize = Math.max(0.02, Math.min(0.5, patch.trailMaxSize))
    }
    if (this.trailMinSize > this.trailMaxSize) {
      this.trailMaxSize = this.trailMinSize
    }
    if (patch.outroCenterY !== undefined) {
      this.successOutroCenterY = Math.max(-3, Math.min(0.2, patch.outroCenterY))
    }
    if (patch.outroHoldDuration !== undefined) {
      this.successOutroPauseDuration = Math.max(0, Math.min(2.5, patch.outroHoldDuration))
    }
    if (patch.outroAnticipationDuration !== undefined) {
      this.successOutroAnticipationDuration = Math.max(0.05, Math.min(0.7, patch.outroAnticipationDuration))
    }
    if (patch.outroAnticipationForwardZ !== undefined) {
      this.successOutroAnticipationForwardZ = Math.max(0, Math.min(10, patch.outroAnticipationForwardZ))
    }
    if (patch.outroZipDuration !== undefined) {
      this.successOutroZipDuration = Math.max(0.12, Math.min(1.2, patch.outroZipDuration))
    }
    if (patch.outroZipTargetZ !== undefined) {
      this.successOutroZoomTargetZ = Math.max(-180, Math.min(-20, patch.outroZipTargetZ))
    }

    let needsLaneGuideRefresh = false
    if (patch.laneTubeSize !== undefined) {
      this.laneTubeSize = Math.max(0.4, Math.min(4, patch.laneTubeSize))
      needsLaneGuideRefresh = true
    }
    if (patch.laneTubeColorR !== undefined) {
      this.laneTubeColor.r = Math.max(0, Math.min(1, patch.laneTubeColorR))
      needsLaneGuideRefresh = true
    }
    if (patch.laneTubeColorG !== undefined) {
      this.laneTubeColor.g = Math.max(0, Math.min(1, patch.laneTubeColorG))
      needsLaneGuideRefresh = true
    }
    if (patch.laneTubeColorB !== undefined) {
      this.laneTubeColor.b = Math.max(0, Math.min(1, patch.laneTubeColorB))
      needsLaneGuideRefresh = true
    }
    if (patch.laneTubeBackface !== undefined) {
      this.laneTubeBackface = patch.laneTubeBackface
      needsLaneGuideRefresh = true
    }

    let needsLightRefresh = false
    if (patch.keyLightX !== undefined) {
      this.keyLightX = Math.max(-2, Math.min(2, patch.keyLightX))
      needsLightRefresh = true
    }
    if (patch.keyLightY !== undefined) {
      this.keyLightY = Math.max(-2, Math.min(2, patch.keyLightY))
      needsLightRefresh = true
    }
    if (patch.keyLightZ !== undefined) {
      this.keyLightZ = Math.max(-2, Math.min(2, patch.keyLightZ))
      needsLightRefresh = true
    }
    if (patch.fillLightX !== undefined) {
      this.fillLightX = Math.max(-2, Math.min(2, patch.fillLightX))
      needsLightRefresh = true
    }
    if (patch.fillLightY !== undefined) {
      this.fillLightY = Math.max(-2, Math.min(2, patch.fillLightY))
      needsLightRefresh = true
    }
    if (patch.fillLightZ !== undefined) {
      this.fillLightZ = Math.max(-2, Math.min(2, patch.fillLightZ))
      needsLightRefresh = true
    }

    let needsFogRefresh = false
    if (patch.fogEnabled !== undefined) {
      this.fogEnabled = patch.fogEnabled
      needsFogRefresh = true
    }
    if (patch.fogExp2 !== undefined) {
      this.fogExp2 = patch.fogExp2
      needsFogRefresh = true
    }
    if (patch.fogStart !== undefined) {
      this.fogStart = Math.max(0, Math.min(500, patch.fogStart))
      needsFogRefresh = true
    }
    if (patch.fogEnd !== undefined) {
      this.fogEnd = Math.max(1, Math.min(800, patch.fogEnd))
      needsFogRefresh = true
    }
    if (this.fogEnd <= this.fogStart) {
      this.fogEnd = this.fogStart + 1
      needsFogRefresh = true
    }
    if (patch.fogDensity !== undefined) {
      this.fogDensity = Math.max(0.0001, Math.min(1, patch.fogDensity))
      needsFogRefresh = true
    }
    if (patch.fogColorR !== undefined) {
      this.fogColor.r = Math.max(0, Math.min(1, patch.fogColorR))
      needsFogRefresh = true
    }
    if (patch.fogColorG !== undefined) {
      this.fogColor.g = Math.max(0, Math.min(1, patch.fogColorG))
      needsFogRefresh = true
    }
    if (patch.fogColorB !== undefined) {
      this.fogColor.b = Math.max(0, Math.min(1, patch.fogColorB))
      needsFogRefresh = true
    }

    if (this.successOutroActive) {
      this.successOutroCenter.y = this.successOutroCenterY
    }
    if (needsLaneGuideRefresh) {
      this.applyLaneGuideStyle()
    }
    if (needsLightRefresh) {
      this.applyLightDirections()
    }
    if (needsFogRefresh) {
      this.applyFogSettings()
    }

    if (this.playerTrail) {
      this.updateTrailEmitPosition(this.playerTrail)
      this.playerTrail.emitRate = this.trailEmitRate
      const ejectVelocity = this.getTrailEjectVelocityForSpeed(this.playerStats.getEffectiveSpeed())
      this.playerTrail.minEmitPower = Math.max(0.05, ejectVelocity * 0.4)
      this.playerTrail.maxEmitPower = ejectVelocity
      this.playerTrail.minSize = this.trailMinSize
      this.playerTrail.maxSize = this.trailMaxSize
    }
  }

  resize(): void {
    this.engine.resize()
  }

  dispose(): void {
    this.playerTrail?.dispose()
    this.playerTrail = null
    this.playerTrailTexture?.dispose()
    this.playerTrailTexture = null
    this.starfieldParticles?.dispose()
    this.starfieldParticles = null
    this.starfieldTexture?.dispose()
    this.starfieldTexture = null
    this.ditherPostProcess?.dispose()
    this.ditherPostProcess = null
    this.engine.stopRenderLoop()
    this.scene.dispose()
    this.engine.dispose()
  }

  private setupDitherPostProcess(): void {
    const shaderName = 'starcrushDither'
    const shaderKey = `${shaderName}FragmentShader`
    if (!Effect.ShadersStore[shaderKey]) {
      Effect.ShadersStore[shaderKey] = `
        precision highp float;

        varying vec2 vUV;
        uniform sampler2D textureSampler;
        uniform vec2 resolution;
        uniform float ditherAmount;
        uniform float paletteSteps;

        float bayer4(vec2 pixel) {
          vec2 p = mod(pixel, 4.0);

          if (p.y < 1.0) {
            if (p.x < 1.0) return 0.0;
            if (p.x < 2.0) return 8.0;
            if (p.x < 3.0) return 2.0;
            return 10.0;
          }

          if (p.y < 2.0) {
            if (p.x < 1.0) return 12.0;
            if (p.x < 2.0) return 4.0;
            if (p.x < 3.0) return 14.0;
            return 6.0;
          }

          if (p.y < 3.0) {
            if (p.x < 1.0) return 3.0;
            if (p.x < 2.0) return 11.0;
            if (p.x < 3.0) return 1.0;
            return 9.0;
          }

          if (p.x < 1.0) return 15.0;
          if (p.x < 2.0) return 7.0;
          if (p.x < 3.0) return 13.0;
          return 5.0;
        }

        void main(void) {
          vec4 source = texture2D(textureSampler, vUV);
          float levels = max(2.0, paletteSteps);
          float scale = levels - 1.0;

          vec2 pixel = floor(vUV * resolution);
          float threshold = (bayer4(pixel) + 0.5) / 16.0 - 0.5;

          vec3 quantized = floor(source.rgb * scale + 0.5) / scale;
          vec3 dithered = clamp(quantized + (threshold / scale), 0.0, 1.0);

          vec3 finalColor = mix(source.rgb, dithered, clamp(ditherAmount, 0.0, 1.0));
          gl_FragColor = vec4(finalColor, source.a);
        }
      `
    }

    this.ditherPostProcess = new PostProcess(
      'dither-pass',
      shaderName,
      ['resolution', 'ditherAmount', 'paletteSteps'],
      [],
      1.0,
      this.camera,
      undefined,
      this.engine,
      false,
    )

    this.ditherPostProcess.onApply = (effect) => {
      effect.setFloat2('resolution', this.engine.getRenderWidth(), this.engine.getRenderHeight())
      effect.setFloat('ditherAmount', this.ditherEnabled ? this.ditherAmount : 0)
      effect.setFloat('paletteSteps', this.ditherPaletteSteps)
    }
  }

  private createTrailTexture(): DynamicTexture {
    const texture = new DynamicTexture('player-trail-texture', { width: 64, height: 64 }, this.scene, true)
    const context = texture.getContext()
    const size = 64
    const center = size * 0.5
    context.clearRect(0, 0, size, size)

    const glow = context.createRadialGradient(center, center, 0, center, center, 30)
    glow.addColorStop(0, 'rgba(255, 246, 173, 0.88)')
    glow.addColorStop(0.55, 'rgba(157, 255, 109, 0.28)')
    glow.addColorStop(1, 'rgba(157, 255, 109, 0)')
    context.fillStyle = glow
    context.fillRect(0, 0, size, size)

    const outerRadius = 24
    const innerRadius = 9
    context.beginPath()
    for (let i = 0; i < 8; i += 1) {
      const angle = -Math.PI / 2 + i * (Math.PI / 4)
      const radius = i % 2 === 0 ? outerRadius : innerRadius
      const x = center + Math.cos(angle) * radius
      const y = center + Math.sin(angle) * radius
      if (i === 0) {
        context.moveTo(x, y)
      } else {
        context.lineTo(x, y)
      }
    }
    context.closePath()

    const starGradient = context.createLinearGradient(center, center - outerRadius, center, center + outerRadius)
    starGradient.addColorStop(0, 'rgba(255, 255, 225, 1)')
    starGradient.addColorStop(0.5, 'rgba(250, 236, 137, 1)')
    starGradient.addColorStop(1, 'rgba(150, 255, 116, 1)')
    context.fillStyle = starGradient
    context.fill()

    context.lineWidth = 1.8
    context.strokeStyle = 'rgba(52, 23, 98, 0.72)'
    context.stroke()

    texture.hasAlpha = true
    texture.update()
    return texture
  }

  private updateTrailEmitPosition(trail: ParticleSystem): void {
    const center = new Vector3(this.trailEmitX, this.trailEmitY, this.trailEmitZ)
    const spread = this.trailEmitSpread
    trail.minEmitBox.copyFrom(center.add(new Vector3(-spread, -spread, -spread)))
    trail.maxEmitBox.copyFrom(center.add(new Vector3(spread, spread, spread)))
  }

  private getTrailEjectVelocityForSpeed(speed: number): number {
    const speedMultiplier = Math.max(0.15, speed / this.trailVelocityReferenceSpeed)
    const scaledVelocity = this.trailEjectVelocity * speedMultiplier
    return Math.max(0.05, Math.min(24, scaledVelocity))
  }

  private setupPlayerTrail(): void {
    this.playerTrailTexture = this.createTrailTexture()
    const trail = new ParticleSystem('player-trail', 900, this.scene)
    trail.renderingGroupId = this.renderGroupGameplay
    trail.particleTexture = this.playerTrailTexture
    trail.emitter = this.playerNode
    trail.minEmitBox = new Vector3()
    trail.maxEmitBox = new Vector3()
    this.updateTrailEmitPosition(trail)
    trail.color1 = new Color4(1, 0.96, 0.62, 0.82)
    trail.color2 = new Color4(0.66, 0.98, 0.54, 0.74)
    trail.colorDead = new Color4(0.4, 0.25, 0.7, 0)
    trail.minSize = this.trailMinSize
    trail.maxSize = this.trailMaxSize
    trail.minLifeTime = 0.18
    trail.maxLifeTime = 0.46
    trail.emitRate = this.trailEmitRate
    trail.blendMode = ParticleSystem.BLENDMODE_ADD
    trail.direction1 = new Vector3(-0.12, -0.02, 1.25)
    trail.direction2 = new Vector3(0.12, 0.18, 1.85)
    const ejectVelocity = this.getTrailEjectVelocityForSpeed(this.playerStats.getEffectiveSpeed())
    trail.minEmitPower = Math.max(0.05, ejectVelocity * 0.4)
    trail.maxEmitPower = ejectVelocity
    trail.updateSpeed = 1 / 60
    trail.gravity = new Vector3(0, 0.12, 0)
    trail.start()

    this.playerTrail = trail
  }

  private createStarfieldTexture(): DynamicTexture {
    const texture = new DynamicTexture('starfield-texture', { width: 32, height: 32 }, this.scene, true)
    const context = texture.getContext()
    const size = 32
    const center = size * 0.5

    context.clearRect(0, 0, size, size)
    const glow = context.createRadialGradient(center, center, 0, center, center, 13)
    glow.addColorStop(0, 'rgba(255, 255, 255, 1)')
    glow.addColorStop(0.36, 'rgba(212, 238, 255, 0.86)')
    glow.addColorStop(1, 'rgba(212, 238, 255, 0)')
    context.fillStyle = glow
    context.fillRect(0, 0, size, size)

    const outerRadius = 11
    const innerRadius = 3
    context.beginPath()
    for (let i = 0; i < 8; i += 1) {
      const angle = -Math.PI / 2 + i * (Math.PI / 4)
      const radius = i % 2 === 0 ? outerRadius : innerRadius
      const x = center + Math.cos(angle) * radius
      const y = center + Math.sin(angle) * radius
      if (i === 0) {
        context.moveTo(x, y)
      } else {
        context.lineTo(x, y)
      }
    }
    context.closePath()

    const starGradient = context.createLinearGradient(center, center - outerRadius, center, center + outerRadius)
    starGradient.addColorStop(0, 'rgba(255, 255, 255, 1)')
    starGradient.addColorStop(0.5, 'rgba(220, 244, 255, 0.98)')
    starGradient.addColorStop(1, 'rgba(165, 220, 255, 0.96)')
    context.fillStyle = starGradient
    context.fill()

    context.lineWidth = 1
    context.strokeStyle = 'rgba(72, 104, 166, 0.62)'
    context.stroke()

    texture.hasAlpha = true
    texture.update()
    return texture
  }

  private setupStarfieldParticles(): void {
    this.starfieldTexture = this.createStarfieldTexture()
    const starfield = new ParticleSystem('starfield-pass', 3200, this.scene)
    starfield.renderingGroupId = this.renderGroupGameplay
    starfield.particleTexture = this.starfieldTexture
    starfield.emitter = Vector3.Zero()
    starfield.minEmitBox = new Vector3(-16, -9, -46)
    starfield.maxEmitBox = new Vector3(16, 9, -8)
    starfield.color1 = new Color4(0.93, 0.97, 1, 0.95)
    starfield.color2 = new Color4(0.8, 0.9, 1, 0.74)
    starfield.colorDead = new Color4(0.42, 0.56, 0.92, 0)
    starfield.minSize = 0.018
    starfield.maxSize = 0.09
    starfield.minLifeTime = 0.8
    starfield.maxLifeTime = 1.8
    starfield.emitRate = this.starfieldBaseEmitRate
    starfield.blendMode = ParticleSystem.BLENDMODE_ADD
    starfield.direction1 = new Vector3(-0.08, -0.08, 1)
    starfield.direction2 = new Vector3(0.08, 0.08, 1)
    starfield.updateSpeed = 1 / 60
    starfield.gravity = Vector3.Zero()
    this.starfieldParticles = starfield
    this.updateStarfieldForSpeed(this.playerStats.getEffectiveSpeed())
    starfield.start()
  }

  private updateStarfieldForSpeed(speed: number): void {
    if (!this.starfieldParticles) {
      return
    }

    const speedScale = Math.max(0.25, speed / this.starfieldVelocityReferenceSpeed)
    const minPower = Math.min(14, Math.max(0.1, this.starfieldBaseMinPower * speed))
    const maxPower = Math.min(20, Math.max(minPower + 0.02, this.starfieldBaseMaxPower * speed))

    this.starfieldParticles.minEmitPower = minPower
    this.starfieldParticles.maxEmitPower = maxPower
    this.starfieldParticles.emitRate = Math.max(140, Math.min(1300, this.starfieldBaseEmitRate * speedScale))
  }

  private frame(): void {
    const nowSeconds = performance.now() / 1000
    let delta = nowSeconds - this.lastFrameSeconds
    this.lastFrameSeconds = nowSeconds

    if (delta > 0.1) {
      delta = 0.1
    }

    this.updateAdaptivePerformance(delta)

    if ((this.runActive || this.successOutroActive) && !this.paused) {
      this.fixedAccumulator += delta
      while (this.fixedAccumulator >= this.fixedStepSeconds) {
        this.simulate(this.fixedStepSeconds)
        this.fixedAccumulator -= this.fixedStepSeconds
        if ((!this.runActive && !this.successOutroActive) || this.paused) {
          break
        }
      }
    }

    this.scene.render()
  }

  private updateAdaptivePerformance(delta: number): void {
    this.performanceSampleSeconds += delta
    this.performanceSampleFrames += 1

    if (this.performanceSampleSeconds < this.adaptiveScaleCheckSeconds) {
      return
    }

    const averageFps = this.performanceSampleFrames / this.performanceSampleSeconds
    this.performanceSampleSeconds = 0
    this.performanceSampleFrames = 0

    let nextScale = this.hardwareScalingLevel
    if (averageFps < this.adaptiveScaleLowFps) {
      nextScale = Math.min(this.adaptiveScaleMax, this.hardwareScalingLevel + this.adaptiveScaleStep)
    } else if (averageFps > this.adaptiveScaleHighFps) {
      nextScale = Math.max(this.adaptiveScaleMin, this.hardwareScalingLevel - this.adaptiveScaleStep)
    }

    if (Math.abs(nextScale - this.hardwareScalingLevel) > 0.0001) {
      this.hardwareScalingLevel = nextScale
      this.engine.setHardwareScalingLevel(this.hardwareScalingLevel)
    }
  }

  private simulate(delta: number): void {
    if (this.successOutroActive) {
      this.cameraShakeTime += delta
      this.updateBackgroundStars()
      this.updateCameraShake()
      this.updateSuccessOutro(delta)
      return
    }

    this.timeElapsed += delta
    this.cameraShakeTime += delta
    this.playerStats.tick(delta)

    if (this.invulnTimer > 0) {
      this.invulnTimer = Math.max(0, this.invulnTimer - delta)
    }

    if (this.cameraShakeStrength > 0) {
      this.cameraShakeStrength = Math.max(0, this.cameraShakeStrength - this.hitShakeDecay * delta)
    }
    this.cameraHitKickX = this.moveToward(this.cameraHitKickX, 0, this.hitKickDecay * delta)
    this.cameraHitKickY = this.moveToward(this.cameraHitKickY, 0, this.hitKickDecay * delta)
    this.cameraHitRoll = this.moveToward(this.cameraHitRoll, 0, this.hitRollDecay * delta)

    this.updateLaneSwitch(delta)
    this.updateBackgroundStars()
    this.updateCameraShake()

    const speed = this.playerStats.getEffectiveSpeed()
    this.updateStarfieldForSpeed(speed)
    if (this.playerTrail) {
      const ejectVelocity = this.getTrailEjectVelocityForSpeed(speed)
      this.playerTrail.minEmitPower = Math.max(0.05, ejectVelocity * 0.4)
      this.playerTrail.maxEmitPower = ejectVelocity
    }
    this.distanceTraveled += speed * delta

    this.updateItems(speed, delta)
    if (!this.runActive) {
      return
    }

    this.updateRepairSpawns(delta)

    if (this.distanceTraveled >= this.targetDistance) {
      this.endRun(true)
      return
    }

    this.hudTimer += delta
    if (this.hudTimer >= 0.1) {
      this.hudTimer = 0
      this.pushHud(false)
    }
  }

  private updateLaneSwitch(delta: number): void {
    if (!this.switching) {
      return
    }

    this.switchTimer += delta
    const t = Math.min(1, this.switchTimer / this.laneSwitchDuration)
    const easedT = this.easeOutBack(t, this.laneSwitchBackOvershoot)
    this.playerNode.position = Vector3.Lerp(this.switchStart, this.switchTarget, easedT)

    // Visual-only bob to make lane switches feel less linear.
    const bounceOffset = Math.sin(t * Math.PI) * (1 - 0.35 * t) * this.laneSwitchBounceHeight
    this.playerVisualRoot.position.y = bounceOffset

    const directionX = this.switchTarget.x - this.switchStart.x
    this.playerVisualRoot.rotation.z = Math.sign(directionX) * this.leanAngleRadians * (1 - 0.6 * t)

    if (t >= 1) {
      this.switching = false
      this.currentLane = this.targetLane
      this.playerVisualRoot.rotation.z = 0
      this.playerVisualRoot.position.y = 0
    }
  }

  private easeOutBack(t: number, overshoot: number): number {
    const x = t - 1
    const c3 = overshoot + 1
    return 1 + c3 * x * x * x + overshoot * x * x
  }

  private easeInOutCubic(t: number): number {
    if (t < 0.5) {
      return 4 * t * t * t
    }
    const p = -2 * t + 2
    return 1 - (p * p * p) / 2
  }

  private easeOutQuint(t: number): number {
    const p = 1 - t
    return 1 - p * p * p * p * p
  }

  private updateItems(speed: number, delta: number): void {
    const playerPos = this.playerNode.position

    for (const item of this.items) {
      if (!item.active) {
        continue
      }

      item.mesh.position.z += speed * delta

      if (item.mesh.position.z > 2) {
        this.deactivateItem(item)
        continue
      }

      if (Math.abs(item.mesh.position.z) > 0.7) {
        continue
      }

      const dx = item.mesh.position.x - playerPos.x
      const dy = item.mesh.position.y - playerPos.y
      const laneDistanceSquared = dx * dx + dy * dy
      if (laneDistanceSquared > 0.55 * 0.55) {
        continue
      }

      this.handleCollision(item)
      if (!this.runActive) {
        return
      }
    }
  }

  private handleCollision(item: RunnerItem): void {
    if (this.isPickup(item.type)) {
      if (item.type === 'starling') {
        this.playerStats.addStarlings(this.starlingPickupAmount)
      } else if (item.type === 'health') {
        this.playerStats.applyHealthPickup(this.healthPickupAmount)
      } else if (item.type === 'repair') {
        this.playerStats.applyRepair(this.repairPickupAmount)
      }

      this.deactivateItem(item)
      return
    }

    if (this.invulnTimer > 0) {
      // Keep impact feedback visible even while damage is gated by invulnerability.
      this.applyCollisionShake(0.42)
      this.deactivateItem(item)
      return
    }

    if (item.type === 'enemy') {
      this.playerStats.applyHealthDamage(this.enemyDamage)
    } else if (item.type === 'obstacle') {
      this.playerStats.applyDurabilityDamage(this.obstacleDurabilityDamage)
      this.playerStats.removeStarlings(this.obstacleStarlingLoss)
    }

    this.invulnTimer = this.invulnDuration
    this.applyCollisionShake(1)
    this.deactivateItem(item)

    if (this.playerStats.health <= 0) {
      this.endRun(false)
    }
  }

  private updateRepairSpawns(delta: number): void {
    const maxDurability = this.playerStats.maxDurability
    const ratio = maxDurability > 0 ? this.playerStats.durability / maxDurability : 0

    if (ratio >= this.repairSpawnThreshold) {
      this.repairSpawnTimer = 0
      return
    }

    this.repairSpawnTimer += delta

    const t = Math.max(0, Math.min(1, (this.repairSpawnThreshold - ratio) / this.repairSpawnThreshold))
    const interval =
      this.repairSpawnIntervalHigh +
      (this.repairSpawnIntervalLow - this.repairSpawnIntervalHigh) * t

    if (this.repairSpawnTimer >= interval) {
      this.repairSpawnTimer = 0
      const lane = this.rng.rangeInt(0, 5)
      const spawnDistance = Math.max(40, this.distanceTraveled + this.repairSpawnDistanceAhead)
      this.spawnItem('repair', lane, spawnDistance)
    }
  }

  private endRun(success: boolean): void {
    if (!this.runActive && !this.successOutroActive) {
      return
    }

    const result: RunResult = {
      time: this.timeElapsed,
      starlings: this.playerStats.starlings,
      grade: computeGrade(this.timeElapsed, this.playerStats.starlings, success),
      success,
    }

    this.runActive = false
    this.successOutroActive = false
    this.pendingRunResult = null

    if (success) {
      this.distanceTraveled = this.targetDistance
      this.startSuccessOutro(result)
      this.pushHud(true)
      return
    }

    this.playerTrail?.stop()
    this.starfieldParticles?.stop()
    this.pushHud(true)
    this.callbacks.onRunEnd(result)
  }

  private startSuccessOutro(result: RunResult): void {
    this.pendingRunResult = result
    this.successOutroActive = true
    this.successOutroTime = 0
    this.fixedAccumulator = 0
    this.switching = false
    this.playerVisualRoot.rotation.z = 0
    this.playerVisualRoot.position.y = 0
    this.starfieldParticles?.stop()
    this.successOutroStart.copyFrom(this.playerNode.position)
    this.successOutroCenter.copyFromFloats(0, this.successOutroCenterY, this.playerNode.position.z)
    this.successOutroStartZ = this.successOutroCenter.z
    this.playerTrail?.start()
  }

  private updateSuccessOutro(delta: number): void {
    this.successOutroTime += delta

    const moveEnd = this.successOutroCenterDuration
    const holdEnd = moveEnd + this.successOutroPauseDuration
    const anticipationEnd = holdEnd + this.successOutroAnticipationDuration
    const zoomEnd = anticipationEnd + this.successOutroZipDuration

    if (this.successOutroTime <= moveEnd) {
      const t = this.successOutroTime / moveEnd
      const eased = this.easeInOutCubic(t)
      Vector3.LerpToRef(this.successOutroStart, this.successOutroCenter, eased, this.playerNode.position)
      return
    }

    if (this.successOutroTime <= holdEnd) {
      this.playerNode.position.copyFrom(this.successOutroCenter)
      return
    }

    if (this.successOutroTime <= anticipationEnd) {
      const t = (this.successOutroTime - holdEnd) / this.successOutroAnticipationDuration
      const eased = this.easeInOutCubic(t)
      this.playerNode.position.x = 0
      this.playerNode.position.z = this.successOutroStartZ + this.successOutroAnticipationForwardZ * eased
      this.playerNode.position.y = this.successOutroCenterY - this.successOutroAnticipationDipY * eased
      return
    }

    if (this.successOutroTime <= zoomEnd) {
      const t = (this.successOutroTime - anticipationEnd) / this.successOutroZipDuration
      const eased = this.easeOutQuint(t)
      this.playerNode.position.x = 0
      this.playerNode.position.y = this.successOutroCenterY
      this.playerNode.position.z =
        this.successOutroStartZ +
        this.successOutroAnticipationForwardZ +
        (this.successOutroZoomTargetZ - this.successOutroStartZ - this.successOutroAnticipationForwardZ) * eased
      return
    }

    this.successOutroActive = false
    this.playerTrail?.stop()
    if (this.pendingRunResult) {
      if (this.outroLoopForTesting) {
        this.playerNode.position.copyFrom(this.successOutroStart)
        this.startSuccessOutro(this.pendingRunResult)
        return
      }
      const finishedResult = this.pendingRunResult
      this.pendingRunResult = null
      this.callbacks.onRunEnd(finishedResult)
    }
  }

  private pushHud(force: boolean): void {
    if (!force && !this.runActive) {
      return
    }

    const distanceRemaining = Math.max(0, this.targetDistance - this.distanceTraveled)
    this.callbacks.onHudUpdate({
      health: this.playerStats.health,
      maxHealth: this.playerStats.maxHealth,
      durability: this.playerStats.durability,
      maxDurability: this.playerStats.maxDurability,
      starlings: this.playerStats.starlings,
      timeElapsed: this.timeElapsed,
      distanceRemaining,
      currentLane: this.getActiveLane(),
      speed: this.playerStats.getEffectiveSpeed(),
    })
  }

  private createBackgroundStars(): void {
    for (let i = 0; i < 84; i += 1) {
      const size = 0.045 + this.rng.nextFloat() * 0.11
      const star = MeshBuilder.CreatePlane(`bg-star-${i}`, { size }, this.scene)
      star.position = new Vector3(
        (this.rng.nextFloat() - 0.5) * 24,
        (this.rng.nextFloat() - 0.5) * 18,
        -20 - this.rng.nextFloat() * 55,
      )
      star.rotation.z = this.rng.nextFloat() * Math.PI * 2

      const baseColor = new Color3(0.95, 0.9, 0.46)
      const starMat = this.createToonMaterial(`bg-star-mat-${i}`, baseColor)
      star.material = starMat

      this.backgroundStars.push({
        mesh: star,
        material: starMat,
        baseColor,
        phase: this.rng.nextFloat() * Math.PI * 2,
        speed: 1.2 + this.rng.nextFloat() * 2.6,
        minBrightness: 0.32 + this.rng.nextFloat() * 0.32,
      })
    }
  }

  private createLaneGuides(): void {
    const laneMat = this.createToonMaterial('lane-guide-mat', this.laneTubeColor)
    this.laneGuideMaterial = laneMat
    this.applyLaneGuideStyle()
  }

  private createLaneGuidePath(lane: Vector3): Vector3[] {
    return [
      new Vector3(lane.x, lane.y, this.laneGuideNearZ),
      new Vector3(lane.x, lane.y, this.laneGuideFarZ),
    ]
  }

  private applyLaneGuideStyle(): void {
    if (!this.laneGuideMaterial) {
      return
    }

    const palette = this.createToonPalette(this.laneTubeColor)
    this.laneGuideMaterial.diffuseColor.copyFrom(palette.main)
    this.laneGuideMaterial.ambientColor.copyFrom(palette.shadow.scale(0.9))
    this.laneGuideMaterial.emissiveColor.copyFrom(palette.shadow.scale(0.18))
    this.laneGuideMaterial.specularColor.copyFrom(palette.highlight)
    this.laneGuideMaterial.backFaceCulling = this.laneTubeBackface

    const radius = Math.max(0.02, this.laneTubeSize * 0.5)
    const sideOrientation = this.laneTubeBackface ? Mesh.BACKSIDE : Mesh.FRONTSIDE
    for (let i = 0; i < this.laneVectors.length; i += 1) {
      const existing = this.laneGuideTubes[i]
      const lane = this.laneVectors[i]
      if (existing) {
        existing.dispose(false, false)
      }
      const tube = MeshBuilder.CreateTube(
        `lane-guide-${i}`,
        {
          path: this.createLaneGuidePath(lane),
          radius,
          tessellation: this.laneGuideTessellation,
          sideOrientation,
        },
        this.scene,
      )
      tube.material = this.laneGuideMaterial
      tube.isPickable = false
      tube.renderingGroupId = this.renderGroupBackground
      this.laneGuideTubes[i] = tube
    }

    if (this.laneGuideTubes.length > this.laneVectors.length) {
      for (let i = this.laneVectors.length; i < this.laneGuideTubes.length; i += 1) {
        this.laneGuideTubes[i].dispose(false, false)
      }
      this.laneGuideTubes.length = this.laneVectors.length
    }
  }

  private applyLightDirections(): void {
    this.applyDirectionalLightDirection(this.keyLight, this.keyLightX, this.keyLightY, this.keyLightZ)
    this.applyDirectionalLightDirection(this.fillLight, this.fillLightX, this.fillLightY, this.fillLightZ)
  }

  private applyDirectionalLightDirection(light: DirectionalLight, x: number, y: number, z: number): void {
    const direction = new Vector3(x, y, z)
    if (direction.lengthSquared() < 0.0001) {
      direction.set(0, -1, 0)
    }
    direction.normalize()
    light.direction.copyFrom(direction)
  }

  private applyFogSettings(): void {
    this.scene.fogColor.copyFrom(this.fogColor)
    this.scene.fogStart = this.fogStart
    this.scene.fogEnd = this.fogEnd
    this.scene.fogDensity = this.fogDensity

    if (!this.fogEnabled) {
      this.scene.fogMode = Scene.FOGMODE_NONE
      return
    }

    this.scene.fogMode = this.fogExp2 ? Scene.FOGMODE_EXP2 : Scene.FOGMODE_LINEAR
  }

  private updateBackgroundStars(): void {
    const t = this.cameraShakeTime
    for (const star of this.backgroundStars) {
      const pulse = (Math.sin(t * star.speed + star.phase) + 1) * 0.5
      const brightness = star.minBrightness + pulse * (1 - star.minBrightness)
      star.material.diffuseColor.r = star.baseColor.r * brightness
      star.material.diffuseColor.g = star.baseColor.g * brightness
      star.material.diffuseColor.b = star.baseColor.b * brightness
      const scale = 0.88 + pulse * 0.3
      star.mesh.scaling.set(scale, scale, scale)
    }
  }

  private createItemBases(): Record<SpawnType, Mesh> {
    const starlingBase = MeshBuilder.CreateSphere('item-starling-base', { diameter: 0.56 }, this.scene)
    const obstacleBase = MeshBuilder.CreateBox('item-obstacle-base', { size: 0.6 }, this.scene)
    const enemyBase = MeshBuilder.CreateBox('item-enemy-base', { size: 0.62 }, this.scene)
    const healthBase = MeshBuilder.CreateSphere('item-health-base', { diameter: 0.56 }, this.scene)
    const repairBase = MeshBuilder.CreateSphere('item-repair-base', { diameter: 0.58 }, this.scene)

    const bases: Record<SpawnType, Mesh> = {
      starling: starlingBase,
      obstacle: obstacleBase,
      enemy: enemyBase,
      health: healthBase,
      repair: repairBase,
    }

    for (const [type, base] of Object.entries(bases) as Array<[SpawnType, Mesh]>) {
      const mat = this.createToonMaterial(`item-mat-${type}`, ITEM_COLORS[type])
      base.material = mat
      base.isVisible = false
      base.renderingGroupId = this.renderGroupGameplay
    }

    return bases
  }

  private spawnInitialItems(contract: Contract, seed: number): void {
    const schedule = generateSpawnSchedule(contract, seed)
    for (const entry of schedule) {
      this.spawnItem(entry.type, entry.lane, entry.distance)
    }
  }

  private spawnItem(type: SpawnType, lane: number, distance: number): void {
    const laneIndex = Math.max(0, Math.min(5, lane))
    const base = this.itemBases[type]
    const instance = base.createInstance(`item-${type}-${this.items.length}`)
    instance.parent = this.spawnRoot
    instance.renderingGroupId = this.renderGroupGameplay
    instance.position = new Vector3(
      this.laneVectors[laneIndex].x,
      this.laneVectors[laneIndex].y,
      -distance,
    )

    this.items.push({
      type,
      mesh: instance,
      active: true,
    })
  }

  private deactivateItem(item: RunnerItem): void {
    item.active = false
    item.mesh.setEnabled(false)
  }

  private isPickup(type: SpawnType): boolean {
    return type === 'starling' || type === 'health' || type === 'repair'
  }

  private getActiveLane(): number {
    return this.switching ? this.targetLane : this.currentLane
  }

  private updateCameraShake(): void {
    const t = this.cameraShakeTime
    const ambientX = Math.sin(t * 9.2) * this.ambientShakeAmplitude
    const ambientY = Math.cos(t * 11.3) * this.ambientShakeAmplitude * 0.7

    const hitX = Math.sin(t * 43.1) * this.cameraShakeStrength
    const hitY = Math.cos(t * 39.7) * this.cameraShakeStrength * 0.75
    const hitRoll = Math.sin(t * 52.7) * this.cameraShakeStrength * 0.14

    this.camera.position.x = this.cameraBasePosition.x + ambientX + hitX + this.cameraHitKickX
    this.camera.position.y = this.cameraBasePosition.y + ambientY + hitY + this.cameraHitKickY
    this.camera.rotation.z = this.cameraBaseRotation.z + this.cameraHitRoll + hitRoll
  }

  private applyCollisionShake(scale: number): void {
    const intensity = Math.max(0, scale)
    this.cameraShakeStrength = Math.min(
      this.hitShakeMaxStrength,
      this.cameraShakeStrength + this.hitShakeImpulse * intensity,
    )

    const side = this.rng.nextFloat() < 0.5 ? -1 : 1
    const vertical = this.rng.nextFloat() * 2 - 1

    this.cameraHitKickX = Math.max(
      -this.hitKickMaxX,
      Math.min(this.hitKickMaxX, this.cameraHitKickX + side * this.hitKickMaxX * intensity),
    )
    this.cameraHitKickY = Math.max(
      -this.hitKickMaxY,
      Math.min(this.hitKickMaxY, this.cameraHitKickY + vertical * this.hitKickMaxY * intensity),
    )
    this.cameraHitRoll = Math.max(
      -this.hitRollMax,
      Math.min(this.hitRollMax, this.cameraHitRoll - side * this.hitRollMax * 0.9 * intensity),
    )
  }

  private moveToward(value: number, target: number, delta: number): number {
    if (value < target) {
      return Math.min(value + delta, target)
    }
    if (value > target) {
      return Math.max(value - delta, target)
    }
    return target
  }
}
