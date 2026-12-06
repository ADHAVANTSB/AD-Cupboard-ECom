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

function materialsFor(id: MaterialId): MaterialSet {
  const cached = materialCache.get(id)
  if (cached) return cached
  const board = new THREE.MeshStandardMaterial({
    color: BOARD_COLOURS[id],
    roughness: 0.72,
    metalness: 0,
  })
  const back = new THREE.MeshStandardMaterial({
    color: BACK_COLOUR,
    roughness: 0.72,
    metalness: 0,
  })
  const metal = new THREE.MeshStandardMaterial({
    color: METAL_COLOUR,
    roughness: 0.34,
    metalness: 0.72,
  })
  const set = { board, back, metal, woodLeg: board }
  materialCache.set(id, set)
  return set
}

function makeMesh(part: Part, set: MaterialSet): THREE.Object3D {
  if (part.type === 'leg' && props.config.legs === 'metal') {
    const geometry = new THREE.CylinderGeometry(part.width * 0.42, part.width * 0.5, part.height, 20)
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
  const maxSize = Math.max(width, height, depth)
  const verticalFov = THREE.MathUtils.degToRad(camera.fov)
  const horizontalFov = 2 * Math.atan(Math.tan(verticalFov / 2) * Math.max(0.35, camera.aspect))
  const distance = (maxSize / 2 / Math.sin(Math.min(verticalFov, horizontalFov) / 2)) * 1.18
  const direction = new THREE.Vector3(1.25, 0.82, 1.7).normalize()
  camera.position.copy(target).addScaledVector(direction, distance)
  camera.near = Math.max(1, distance / 100)
  camera.far = distance * 100
  camera.updateProjectionMatrix()
  controls.target.copy(target)
  controls.minDistance = Math.max(300, maxSize * 0.55)
  controls.maxDistance = maxSize * 7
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
    scene.background = new THREE.Color(0xf1f0ec)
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

    const hemisphere = new THREE.HemisphereLight(0xffffff, 0xb8b1a7, 2.1)
    scene.add(hemisphere)

    const key = new THREE.DirectionalLight(0xfff6e8, 3.1)
    key.position.set(3000, 5900, 4000)
    key.target.position.set(0, 900, 0)
    key.castShadow = true
    key.shadow.mapSize.set(2048, 2048)
    key.shadow.camera.near = 1
    key.shadow.camera.far = 20000
    key.shadow.camera.left = -4000
    key.shadow.camera.right = 4000
    key.shadow.camera.top = 4000
    key.shadow.camera.bottom = -4000
    key.shadow.bias = -0.0002
    key.shadow.normalBias = 0.02
    scene.add(key, key.target)

    const fill = new THREE.DirectionalLight(0xe3eaf5, 1.2)
    fill.position.set(-4000, 2900, -3000)
    scene.add(fill)

    const floorGeometry = new THREE.PlaneGeometry(200000, 200000)
    const floorMaterial = new THREE.MeshStandardMaterial({
      color: 0xf1f0ec,
      roughness: 0.95,
      metalness: 0,
    })
    const floor = new THREE.Mesh(floorGeometry, floorMaterial)
    floor.rotation.x = -Math.PI / 2
    floor.position.y = -12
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
    const maxSize = Math.max(props.config.width, props.config.height, props.config.depth)
    const verticalFov = THREE.MathUtils.degToRad(camera.fov)
    const horizontalFov = 2 * Math.atan(Math.tan(verticalFov / 2) * (width / height))
    const distance = (maxSize / 2 / Math.sin(Math.min(verticalFov, horizontalFov) / 2)) * 1.18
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
    <button
      v-if="!loading && !error"
      type="button"
      class="reset-camera"
      aria-label="Reset camera"
      @click="resetCamera"
    >
      <svg viewBox="0 0 20 20" aria-hidden="true">
        <path d="M3.5 9.8a6.5 6.5 0 1 0 1.7-4.4L3.5 7m0-3.8V7h3.8" />
      </svg>
      Reset view
    </button>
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
