<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import TopBar from './components/TopBar.vue'
import ConfigPanel from './components/ConfigPanel.vue'
import SharedPanel from './components/SharedPanel.vue'
import PreviewPanel from './components/PreviewPanel.vue'
import SummaryPanel from './components/SummaryPanel.vue'
import { DEFAULT_CONFIG, validateConfiguration } from './domain/config'
import { buildParts, buildBom } from './domain/parts'
import { calculatePrice } from './domain/pricing'
import { buildPdf, pdfFileName } from './domain/pdf'
import { buildDxf } from './domain/dxf'
import {
  buildShareUrl,
  createProjectId,
  loadLocalProject,
  parseShareRoute,
  sanitizeName,
  saveLocalProject,
  type SharePayload,
} from './domain/share'
import type { Configuration } from './domain/types'

type Exporting = 'pdf' | 'dxf' | null

const config = ref<Configuration>({ ...DEFAULT_CONFIG })
const projectName = ref('')
const savedId = ref<string | null>(null)
const mode = ref<'edit' | 'shared'>('edit')
const validationError = ref<string | null>(null)
const exportError = ref('')
const exporting = ref<Exporting>(null)
const toast = ref('')
const preview = ref<InstanceType<typeof PreviewPanel> | null>(null)
let toastTimer = 0

const parts = computed(() => buildParts(config.value))
const bom = computed(() => buildBom(parts.value))
const price = computed(() => calculatePrice(config.value, parts.value))
const readOnly = computed(() => mode.value === 'shared')

function showToast(message: string): void {
  toast.value = message
  window.clearTimeout(toastTimer)
  toastTimer = window.setTimeout(() => {
    toast.value = ''
  }, 3200)
}

function applyConfiguration(next: Configuration): void {
  const error = validateConfiguration(next)
  if (error) {
    validationError.value = error
    return
  }
  validationError.value = null
  config.value = next
}

function updateName(value: string): void {
  projectName.value = value
}

function sharePayload(): SharePayload {
  return { name: sanitizeName(projectName.value), config: { ...config.value } }
}

function saveProject(): void {
  const id = savedId.value ?? createProjectId()
  const record = {
    id,
    name: sanitizeName(projectName.value),
    config: { ...config.value },
    savedAt: new Date().toISOString(),
  }
  if (!saveLocalProject(record)) {
    showToast('Could not save in this browser. Check that local storage is enabled.')
    return
  }
  savedId.value = id
  showToast(record.name ? `“${record.name}” saved` : 'Project saved')
}

async function copyShareLink(): Promise<void> {
  if (!savedId.value) return
  const url = buildShareUrl(savedId.value, sharePayload())
  try {
    await navigator.clipboard.writeText(url)
    showToast('Share link copied to clipboard')
  } catch {
    const temporary = document.createElement('textarea')
    temporary.value = url
    temporary.setAttribute('readonly', '')
    temporary.style.position = 'fixed'
    temporary.style.opacity = '0'
    document.body.appendChild(temporary)
    temporary.select()
    const copied = document.execCommand('copy')
    temporary.remove()
    showToast(copied ? 'Share link copied to clipboard' : 'Copy this link from the project card')
    if (!copied) exportError.value = 'Your browser blocked clipboard access. Use Copy link in the project card.'
  }
}

function continueEditing(): void {
  mode.value = 'edit'
  savedId.value = null
  exportError.value = ''
  window.history.replaceState({}, '', import.meta.env.BASE_URL)
  showToast('Design copied to your workspace')
}

function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

async function exportPdf(): Promise<void> {
  if (exporting.value) return
  exporting.value = 'pdf'
  exportError.value = ''
  try {
    const snapshot = preview.value?.snapshot() ?? null
    const blob = await buildPdf({
      projectName: projectName.value.trim() || 'Untitled shelving',
      projectId: savedId.value,
      config: config.value,
      parts: parts.value,
      bom: bom.value,
      price: price.value,
      snapshot,
    })
    downloadBlob(blob, pdfFileName(projectName.value, config.value))
    showToast('PDF downloaded')
  } catch {
    exportError.value = 'The PDF could not be generated. Please try again.'
  } finally {
    exporting.value = null
  }
}

function exportDxf(): void {
  if (exporting.value) return
  exporting.value = 'dxf'
  exportError.value = ''
  try {
    const content = buildDxf(config.value, parts.value)
    downloadBlob(
      new Blob([content], { type: 'application/dxf' }),
      `adhavan-${config.value.width}x${config.value.height}-${config.value.material}.dxf`,
    )
    showToast('DXF exported')
  } catch {
    exportError.value = 'The DXF could not be generated. Please try again.'
  } finally {
    exporting.value = null
  }
}

function restoreRoute(): void {
  const route = parseShareRoute(window.location.pathname, window.location.search, import.meta.env.BASE_URL)
  if (!route) return
  const project = route.payload ?? loadLocalProject(route.id)
  if (!project) {
    window.history.replaceState({}, '', import.meta.env.BASE_URL)
    showToast('That shared project link is incomplete. Starting a new draft.')
    return
  }
  config.value = project.config
  projectName.value = project.name
  savedId.value = route.id
  mode.value = 'shared'
}

onMounted(restoreRoute)

onBeforeUnmount(() => window.clearTimeout(toastTimer))
</script>

<template>
  <div class="app-shell">
    <TopBar :saved-id="savedId" :shared="readOnly" @share="copyShareLink" />

    <main class="workspace">
      <div class="config-column">
        <SharedPanel
          v-if="readOnly"
          :name="projectName"
          :config="config"
          :project-id="savedId ?? ''"
          @continue="continueEditing"
        />
        <ConfigPanel
          v-else
          :config="config"
          :validation-error="validationError"
          @change="applyConfiguration"
        />
      </div>

      <div class="preview-column">
        <PreviewPanel ref="preview" :config="config" :parts="parts" :bom="bom" />
      </div>

      <aside class="summary-column">
        <SummaryPanel
          :project-name="projectName"
          :saved-id="savedId"
          :read-only="readOnly"
          :price="price"
          :export-error="exportError"
          :exporting="exporting"
          @update:project-name="updateName"
          @save="saveProject"
          @copy="copyShareLink"
          @export-pdf="exportPdf"
          @export-dxf="exportDxf"
        />
      </aside>
    </main>

    <Transition name="toast">
      <div v-if="toast" class="toast" role="status" aria-live="polite">{{ toast }}</div>
    </Transition>
  </div>
</template>
