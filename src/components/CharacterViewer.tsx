import { useEffect, useRef, useState } from 'react'
import {
  ArcRotateCamera,
  Mesh,
  Color3,
  Color4,
  DirectionalLight,
  Engine,
  HemisphericLight,
  Scene,
  TransformNode,
  Vector3,
  type AbstractMesh,
} from '@babylonjs/core'
import { SceneLoader } from '@babylonjs/core/Loading/sceneLoader'
import '@babylonjs/loaders/glTF'
import { CellMaterial } from '@babylonjs/materials/cell'

const MODEL_FILE = '250722_SpaceGirl_Rig_v04_BSDF.glb'
const TOON_BASE_COLOR = new Color3(1, 1, 1)
const TOON_SHADOW_TINT = new Color3(0.2, 0.15, 0.3)
const TOON_HIGHLIGHT_TINT = new Color3(1, 0.96, 0.88)
const TOON_OUTLINE_COLOR = new Color3(0.06, 0.03, 0.12)
const TOON_OUTLINE_WIDTH = 0.022

interface ToonPalette {
  main: Color3
  shadow: Color3
  highlight: Color3
}

function createToonPalette(mainColor: Color3): ToonPalette {
  return {
    main: mainColor.clone(),
    shadow: Color3.Lerp(mainColor, TOON_SHADOW_TINT, 0.58),
    highlight: Color3.Lerp(mainColor, TOON_HIGHLIGHT_TINT, 0.42),
  }
}

function createToonMaterial(scene: Scene, name: string, mainColor: Color3): CellMaterial {
  const palette = createToonPalette(mainColor)
  const material = new CellMaterial(name, scene)
  material.computeHighLevel = false
  material.maxSimultaneousLights = 2
  material.disableLighting = false
  material.diffuseColor = palette.main
  material.ambientColor = palette.shadow.scale(0.9)
  material.emissiveColor = palette.shadow.scale(0.18)
  material.specularColor = palette.highlight
  material.specularPower = 72
  return material
}

function applyMaterialFallbacks(meshes: AbstractMesh[]) {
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

function applyToonShader(scene: Scene, meshes: AbstractMesh[]) {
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
      const sourceColor = (source.albedoColor ?? source.diffuseColor ?? TOON_BASE_COLOR).clone()
      toonMaterial = createToonMaterial(
        scene,
        `viewer-toon-${source.name ?? sourceMaterial.name}-${toonMaterialsBySource.size}`,
        sourceColor,
      )

      if (typeof source.alpha === 'number') {
        toonMaterial.alpha = source.alpha
      }

      toonMaterialsBySource.set(sourceId, toonMaterial)
    }

    mesh.material = toonMaterial
    mesh.renderOutline = true
    mesh.outlineColor = TOON_OUTLINE_COLOR
    mesh.outlineWidth = TOON_OUTLINE_WIDTH
  }
}

function fitModel(container: TransformNode, meshes: AbstractMesh[]) {
  const renderMeshes = meshes.filter((mesh) => mesh.getTotalVertices() > 0)
  if (renderMeshes.length === 0) {
    container.scaling = new Vector3(1, 1, 1)
    container.position = Vector3.Zero()
    return
  }

  let min = new Vector3(Number.POSITIVE_INFINITY, Number.POSITIVE_INFINITY, Number.POSITIVE_INFINITY)
  let max = new Vector3(Number.NEGATIVE_INFINITY, Number.NEGATIVE_INFINITY, Number.NEGATIVE_INFINITY)

  container.computeWorldMatrix(true)
  const inverse = container.getWorldMatrix().clone()
  inverse.invert()

  for (const mesh of renderMeshes) {
    mesh.computeWorldMatrix(true)
    const box = mesh.getBoundingInfo().boundingBox
    for (const corner of box.vectorsWorld) {
      const local = Vector3.TransformCoordinates(corner, inverse)
      min = Vector3.Minimize(min, local)
      max = Vector3.Maximize(max, local)
    }
  }

  const size = max.subtract(min)
  if (size.y <= 0.0001) {
    return
  }

  const targetHeight = 2.1
  const scale = targetHeight / size.y
  container.scaling = new Vector3(scale, scale, scale)

  const centerX = (min.x + max.x) * 0.5
  const centerZ = (min.z + max.z) * 0.5
  const baseY = -0.9

  container.position = new Vector3(-centerX * scale, baseY - min.y * scale, -centerZ * scale)
}

export function CharacterViewer() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading')

  useEffect(() => {
    if (!canvasRef.current) {
      return
    }

    let disposed = false

    const engine = new Engine(canvasRef.current, true, { preserveDrawingBuffer: false, stencil: true }, true)
    const scene = new Scene(engine)
    scene.clearColor = new Color4(0, 0, 0, 0)

    const camera = new ArcRotateCamera(
      'character-viewer-camera',
      -Math.PI / 2,
      Math.PI / 2.4,
      3.2,
      new Vector3(0, 0.35, 0),
      scene,
    )
    camera.lowerRadiusLimit = 2
    camera.upperRadiusLimit = 4.2
    camera.upperBetaLimit = Math.PI / 2.05
    camera.lowerBetaLimit = Math.PI / 3.6
    camera.panningSensibility = 0
    camera.wheelDeltaPercentage = 0.01
    camera.attachControl(canvasRef.current, true)

    const hemi = new HemisphericLight('character-viewer-hemi', new Vector3(0.15, 1, 0.25), scene)
    hemi.intensity = 1.1
    hemi.groundColor = new Color3(0.24, 0.24, 0.3)

    const key = new DirectionalLight('character-viewer-key', new Vector3(-0.45, -1, -0.25), scene)
    key.intensity = 1.15

    const fill = new DirectionalLight('character-viewer-fill', new Vector3(0.35, -0.68, 0.55), scene)
    fill.intensity = 0.52

    const modelRoot = new TransformNode('character-viewer-root', scene)

    void SceneLoader.ImportMeshAsync('', '/', MODEL_FILE, scene)
      .then((result) => {
        if (disposed) {
          return
        }

        for (const skeleton of result.skeletons) {
          skeleton.useTextureToStoreBoneMatrices = true
        }

        const nodes = [...result.transformNodes, ...result.meshes]
        for (const node of nodes) {
          if (!node.parent) {
            node.parent = modelRoot
          }
        }

        modelRoot.rotation.y = Math.PI
        fitModel(modelRoot, result.meshes)
        applyMaterialFallbacks(result.meshes)
        applyToonShader(scene, result.meshes)

        for (const group of result.animationGroups) {
          group.stop()
        }

        const defaultAnimation =
          result.animationGroups.find((group) => group.name === 'Sit') ??
          result.animationGroups.find((group) => /idle|sit/i.test(group.name)) ??
          result.animationGroups[0]

        defaultAnimation?.start(true, 1, defaultAnimation.from, defaultAnimation.to, false)
        setStatus('ready')
      })
      .catch((error: unknown) => {
        console.warn('[CharacterViewer] Could not load character model.', error)
        if (!disposed) {
          setStatus('error')
        }
      })

    engine.runRenderLoop(() => scene.render())

    const onResize = () => engine.resize()
    window.addEventListener('resize', onResize)

    return () => {
      disposed = true
      window.removeEventListener('resize', onResize)
      camera.detachControl()
      scene.dispose()
      engine.dispose()
    }
  }, [])

  return (
    <div className="character-viewer" aria-label="3D character viewer">
      <canvas ref={canvasRef} className="character-viewer-canvas" />
      {status === 'loading' && <p className="character-viewer-status">Loading Agent 777...</p>}
      {status === 'error' && (
        <p className="character-viewer-status">Model unavailable. Check file in public/.</p>
      )}
      <p className="character-viewer-hint">Drag to orbit. Scroll to zoom.</p>
    </div>
  )
}
