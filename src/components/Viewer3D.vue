<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import type { Configuration, MaterialId, Part } from '../domain/types'

const props = defineProps<{
  config: Configuration
  parts: Part[]
  active: boolean
}>()

const host = ref<HTMLDivElement | null>(null)
const loading = ref(true)
const error = ref(false)

const BOARD_COLOURS: Record<MaterialId, string> = {
  'natural-oak': '#c89d6c',
  walnut: '#70482f',
  'matte-white': '#eae9e5',
  graphite: '#45484a',
}

const BACK_COLOUR = '#b5a992'
const METAL_COLOUR = '#777d82'

let scene: THREE.Scene | null = null
let camera: THREE.PerspectiveCamera | null = null
let renderer: THREE.WebGLRenderer | null = null
let controls: OrbitControls | null = null
let modelGroup: THREE.Group | null = null
let resizeObserver: ResizeObserver | null = null
let animationFrame = 0
let loadingTimer = 0
let lastDimensions = ''
let fitted = false

interface MaterialSet {
  board: THREE.MeshStandardMaterial
  back: THREE.MeshStandardMaterial
  metal: THREE.MeshStandardMaterial
  woodLeg: THREE.MeshStandardMaterial
}

const materialCache = new Map<MaterialId, MaterialSet>()

function seededRandom(seed: number): () => number {
  let value = seed
  return () => {
    value |= 0
    value = (value + 0x6d2b79f5) | 0
    let t = Math.imul(value ^ (value >>> 15), 1 | value)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function makeWoodTexture(colour: string, seed: number, anisotropic: number): THREE.CanvasTexture {
  const size = 512
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const context = canvas.getContext('2d')
  if (!context) return new THREE.CanvasTexture(canvas)
  context.fillStyle = colour
  context.fillRect(0, 0, size, size)

  const random = seededRandom(seed)
  // Fine vertical grain.
  for (let index = 0; index < 130; index += 1) {
    const x = random() * size
    const alpha = 0.025 + random() * 0.055
    context.strokeStyle = `rgba(58, 36, 19, ${alpha})`
    context.lineWidth = 0.5 + random() * 1.8
    context.beginPath()
    context.moveTo(x, -10)
    for (let y = 0; y <= size + 20; y += 26) {
      const bend = Math.sin((y + index * 23) / 74) * (2 + random() * 6) + (random() - 0.5) * 4
      context.lineTo(x + bend, y)
    }
    context.stroke()
  }
  // A few soft knots.
  for (let index = 0; index < 4; index += 1) {
    const x = random() * size
    const y = random() * size
    const radius = 2 + random() * 5
    const gradient = context.createRadialGradient(x, y, 0, x, y, radius * 2.4)
    gradient.addColorStop(0, 'rgba(58, 36, 19, 0.16)')
    gradient.addColorStop(1, 'rgba(58, 36, 19, 0)')
    context.fillStyle = gradient
    context.beginPath()
    context.ellipse(x, y, radius * 2.2, radius * 5.2, 0, 0, Math.PI * 2)
    context.fill()
  }
  // Subtle sheen variation.
  const wash = context.createLinearGradient(0, 0, size, 0)
  wash.addColorStop(0, 'rgba(255,255,255,0.045)')
  wash.addColorStop(0.5, 'rgba(0,0,0,0.03)')
  wash.addColorStop(1, 'rgba(255,255,255,0.035)')
  context.fillStyle = wash
  context.fillRect(0, 0, size, size)

  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.wrapS = THREE.RepeatWrapping
  texture.wrapT = THREE.RepeatWrapping
  texture.repeat.set(2, 2)
  texture.anisotropy = anisotropic
  return texture
}

function materialsFor(id: MaterialId): MaterialSet {
  const cached = materialCache.get(id)
  if (cached) return cached
  const anisotropic = renderer ? Math.min(8, renderer.capabilities.getMaxAnisotropy()) : 4
  const wood = id === 'natural-oak' || id === 'walnut'
  const map = wood ? makeWoodTexture(BOARD_COLOURS[id], id === 'walnut' ? 91 : 17, anisotropic) : null
  const board = new THREE.MeshStandardMaterial({
    color: map ? '#ffffff' : BOARD_COLOURS[id],
    map,
    roughness: wood ? 0.7 : 0.82,
    metalness: id === 'graphite' ? 0.16 : 0.02,
  })
  const back = new THREE.MeshStandardMaterial({
    color: BACK_COLOUR,
    roughness: 0.86,
    metalness: 0,
  })
  const metal = new THREE.MeshStandardMaterial({
    color: METAL_COLOUR,
    roughness: 0.34,
    metalness: 0.72,
  })
  const woodLeg = new THREE.MeshStandardMaterial({
    color: map ? '#ffffff' : BOARD_COLOURS[id],
    map,
    roughness: 0.62,
    metalness: 0.02,
  })
  const set = { board, back, metal, woodLeg }
  materialCache.set(id, set)
  return set
}

function makeMesh(part: Part, set: MaterialSet): THREE.Object3D {
  if (part.type === 'leg' && props.config.legs === 'metal') {
    const geometry = new THREE.CylinderGeometry(part.width / 2 - 1.5, part.width / 2, part.height, 18)
    const mesh = new THREE.Mesh(geometry, set.metal)
    mesh.position.set(part.x, part.y, part.z)
    mesh.castShadow = true
    mesh.receiveShadow = true
    return mesh
  }

  const geometry = new THREE.BoxGeometry(part.width, part.height, part.depth)
  const material =
    part.type === 'leg' ? set.woodLeg : part.type === 'back' ? set.back : set.board
  const mesh = new THREE.Mesh(geometry, material)
  mesh.position.set(part.x, part.y, part.z)
  mesh.castShadow = true
  mesh.receiveShadow = true

  if (part.type !== 'leg') {
    const edges = new THREE.LineSegments(
      new THREE.EdgesGeometry(geometry, 24),
      new THREE.LineBasicMaterial({
        color: part.type === 'back' ? 0x8e846f : 0x67553e,
        transparent: true,
        opacity: part.type === 'back' ? 0.12 : 0.19,
      }),
    )
    mesh.add(edges)
  }
  return mesh
}

function disposeGroup(group: THREE.Group): void {
  for (const child of [...group.children]) {
    group.remove(child)
    child.traverse((object) => {
      if (object instanceof THREE.Mesh || object instanceof THREE.LineSegments) {
        object.geometry.dispose()
        if (object instanceof THREE.LineSegments && Array.isArray(object.material)) {
          object.material.forEach((material) => material.dispose())
        } else if (object instanceof THREE.LineSegments) {
          ;(object.material as THREE.Material).dispose()
        }
      }
    })
  }
}

function rebuildModel(): void {
  if (!modelGroup || !scene) return
  disposeGroup(modelGroup)
  const set = materialsFor(props.config.material)
  for (const part of props.parts) modelGroup.add(makeMesh(part, set))

  const dimensions = `${props.config.width}|${props.config.height}|${props.config.depth}`
  if (dimensions !== lastDimensions) {
    lastDimensions = dimensions
    fitCamera()
  }
}

function fitCamera(): void {
  if (!camera || !controls || !renderer) return
  const { width, height, depth } = props.config
  const target = new THREE.Vector3(0, height / 2, 0)
  const radius = Math.hypot(width / 2, height / 2, depth / 2)
  const verticalFov = THREE.MathUtils.degToRad(camera.fov)
  const horizontalFov = 2 * Math.atan(Math.tan(verticalFov / 2) * Math.max(0.35, camera.aspect))
  const distance = (radius / Math.sin(Math.min(verticalFov, horizontalFov) / 2)) * 1.06
  const direction = new THREE.Vector3(1.25, 0.82, 1.7).normalize()
  camera.position.copy(target).addScaledVector(direction, distance)
  camera.near = Math.max(8, distance / 120)
  camera.far = distance * 12
  camera.updateProjectionMatrix()
  controls.target.copy(target)
  controls.minDistance = distance * 0.32
  controls.maxDistance = distance * 2.3
  controls.update()
  renderer.render(scene as THREE.Scene, camera)
  fitted = true
}

function resize(): void {
  if (!host.value || !renderer || !camera) return
  const { clientWidth, clientHeight } = host.value
  if (clientWidth < 2 || clientHeight < 2) return
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
  renderer.setSize(clientWidth, clientHeight, false)
  camera.aspect = clientWidth / clientHeight
  camera.updateProjectionMatrix()
  if (!fitted) fitCamera()
  else renderer.render(scene as THREE.Scene, camera)
}

function init(): void {
  const element = host.value
  if (!element) return
  try {
    scene = new THREE.Scene()
    camera = new THREE.PerspectiveCamera(34, 1, 10, 50000)
    renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      preserveDrawingBuffer: true,
      powerPreference: 'high-performance',
    })
    renderer.setClearColor(0x000000, 0)
    renderer.outputColorSpace = THREE.SRGBColorSpace
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    renderer.toneMappingExposure = 1.18
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = THREE.PCFSoftShadowMap
    renderer.domElement.style.width = '100%'
    renderer.domElement.style.height = '100%'
    renderer.domElement.style.display = 'block'
    element.appendChild(renderer.domElement)

    controls = new OrbitControls(camera, renderer.domElement)
    controls.enableDamping = true
    controls.dampingFactor = 0.07
    controls.enablePan = false
    controls.minPolarAngle = 0.25
    controls.maxPolarAngle = Math.PI / 2 - 0.04
    controls.rotateSpeed = 0.65
    controls.zoomSpeed = 0.75

    const hemisphere = new THREE.HemisphereLight(0xfff8ee, 0x706b62, 1.25)
    scene.add(hemisphere)

    const key = new THREE.DirectionalLight(0xfff1df, 2.5)
    key.position.set(2400, 4200, 3200)
    key.castShadow = true
    key.shadow.mapSize.set(2048, 2048)
    key.shadow.camera.near = 200
    key.shadow.camera.far = 12000
    key.shadow.camera.left = -2600
    key.shadow.camera.right = 2600
    key.shadow.camera.top = 3200
    key.shadow.camera.bottom = -1200
    key.shadow.bias = -0.0004
    key.shadow.normalBias = 1.5
    scene.add(key)

    const fill = new THREE.DirectionalLight(0xdfe7ef, 1.15)
    fill.position.set(-3000, 1800, 1600)
    scene.add(fill)

    const rim = new THREE.DirectionalLight(0xffe6ce, 0.8)
    rim.position.set(-800, 2200, -3400)
    scene.add(rim)

    const floorGeometry = new THREE.PlaneGeometry(9000, 9000)
    const floorMaterial = new THREE.ShadowMaterial({ color: 0x3b342c, opacity: 0.17 })
    const floor = new THREE.Mesh(floorGeometry, floorMaterial)
    floor.rotation.x = -Math.PI / 2
    floor.position.y = 0.2
    floor.receiveShadow = true
    scene.add(floor)

    modelGroup = new THREE.Group()
    scene.add(modelGroup)
    rebuildModel()

    resizeObserver = new ResizeObserver(resize)
    resizeObserver.observe(element)
    resize()
    fitCamera()

    const animate = () => {
      animationFrame = requestAnimationFrame(animate)
      controls?.update()
      if (renderer && scene && camera) renderer.render(scene, camera)
    }
    animate()

    loadingTimer = window.setTimeout(() => {
      loading.value = false
    }, 520)
  } catch {
    error.value = true
    loading.value = false
  }
}

function resetCamera(): void {
  fitCamera()
}

function snapshot(): string | null {
  if (!renderer || !camera || !controls || !scene) return null
  const previousSize = renderer.getSize(new THREE.Vector2())
  const previousPixelRatio = renderer.getPixelRatio()
  const previousAspect = camera.aspect
  const previousPosition = camera.position.clone()
  const previousQuaternion = camera.quaternion.clone()
  const previousTarget = controls.target.clone()
  const width = 1600
  const height = 2000
  try {
    camera.aspect = width / height
    const target = previousTarget.clone()
    const radius = Math.hypot(props.config.width / 2, props.config.height / 2, props.config.depth / 2)
    const verticalFov = THREE.MathUtils.degToRad(camera.fov)
    const horizontalFov = 2 * Math.atan(Math.tan(verticalFov / 2) * (width / height))
    const distance = (radius / Math.sin(Math.min(verticalFov, horizontalFov) / 2)) * 1.08
    const direction = previousPosition.clone().sub(target).normalize()
    camera.position.copy(target).addScaledVector(direction, distance)
    camera.lookAt(target)
    camera.updateProjectionMatrix()
    renderer.setPixelRatio(1)
    renderer.setSize(width, height, false)
    renderer.render(scene, camera)
    return renderer.domElement.toDataURL('image/png')
  } catch {
    return null
  } finally {
    renderer.setPixelRatio(previousPixelRatio)
    renderer.setSize(previousSize.x, previousSize.y, false)
    camera.position.copy(previousPosition)
    camera.quaternion.copy(previousQuaternion)
    controls.target.copy(previousTarget)
    camera.aspect = previousAspect
    camera.updateProjectionMatrix()
    controls.update()
    if (renderer && scene && camera) renderer.render(scene, camera)
  }
}

watch(
  () => props.parts,
  () => rebuildModel(),
  { deep: false },
)

watch(
  () => props.active,
  async (active) => {
    if (!active) return
    await nextTick()
    resize()
  },
)

onMounted(() => {
  init()
})

onBeforeUnmount(() => {
  cancelAnimationFrame(animationFrame)
  window.clearTimeout(loadingTimer)
  resizeObserver?.disconnect()
  controls?.dispose()
  if (modelGroup) disposeGroup(modelGroup)
  for (const set of materialCache.values()) {
    set.board.map?.dispose()
    set.board.dispose()
    set.back.dispose()
    set.metal.dispose()
    set.woodLeg.dispose()
  }
  materialCache.clear()
  scene?.traverse((object) => {
    if (object instanceof THREE.Mesh) object.geometry.dispose()
  })
  renderer?.dispose()
  renderer?.domElement.remove()
})

defineExpose({ resetCamera, snapshot })
</script>

<template>
  <div ref="host" class="viewer-host">
    <div v-if="loading" class="viewer-loading" aria-live="polite">
      <span class="loading-spinner" aria-hidden="true"></span>
      <span>Preparing your model</span>
    </div>
    <div v-if="error" class="viewer-error">
      <span>3D preview is unavailable in this browser.</span>
      <span>The drawing and exports still work.</span>
    </div>
  </div>
</template>
