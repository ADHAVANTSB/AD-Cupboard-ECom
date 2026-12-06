<script setup lang="ts">
import { computed } from 'vue'
import { formatEUR } from '../domain/config'
import type { PriceBreakdown } from '../domain/pricing'

const props = defineProps<{
  projectName: string
  savedId: string | null
  readOnly: boolean
  price: PriceBreakdown
  exportError: string
  exporting: 'pdf' | 'dxf' | null
}>()

defineEmits<{
  (event: 'update:projectName', value: string): void
  (event: 'save'): void
  (event: 'copy'): void
  (event: 'export-pdf'): void
  (event: 'export-dxf'): void
}>()

const saveLabel = computed(() => (props.savedId ? 'Update project' : 'Save project'))
const busy = computed(() => props.exporting !== null)
</script>

<template>
  <div class="summary-card">
    <section class="summary-project">
      <div class="summary-block">
        <label class="field-label" for="project-name">Project name</label>
        <input
          id="project-name"
          class="text-input"
          type="text"
          :value="projectName"
          maxlength="80"
          placeholder="e.g. Living Room Shelving"
          :disabled="readOnly"
          @input="$emit('update:projectName', ($event.target as HTMLInputElement).value)"
        />
      </div>

      <button v-if="!readOnly" type="button" class="save-btn" @click="$emit('save')">
        <svg viewBox="0 0 16 16" aria-hidden="true">
          <path d="M3 2.5h7l3 3v8H3zM5.5 2.5v4h5v-4M5.5 10.5h5" />
        </svg>
        {{ saveLabel }}
      </button>

      <div v-if="savedId" class="saved-block">
        <span class="mini-label">{{ readOnly ? 'Shared project' : 'Project link' }}</span>
        <strong class="saved-id">{{ savedId }}</strong>
        <div class="saved-link-row">
          <code>/project/{{ savedId }}</code>
          <button type="button" class="copy-link" @click="$emit('copy')">Copy link</button>
        </div>
      </div>
      <p v-if="readOnly" class="read-only-note">
        This is a read-only view. Use “Continue editing” to start your own version.
      </p>

      <p v-if="!readOnly" class="local-note">
        <svg viewBox="0 0 12 12" aria-hidden="true"><path d="M6 1.8 10 3.5v3c0 2-1.7 3.4-4 4.2-2.3-.8-4-2.2-4-4.2v-3z" /></svg>
        Saved privately in this browser
      </p>
    </section>

    <section class="summary-price">
      <div class="price-heading">
        <span class="summary-eyebrow">Estimated total</span>
        <span
          class="info-dot"
          title="Preliminary estimate based on materials and hardware. Final pricing is confirmed at order."
          aria-label="Preliminary estimate based on materials and hardware"
          role="img"
        >
          i
        </span>
      </div>
      <div class="price-value" aria-live="polite">{{ formatEUR(price.total) }}</div>
      <p class="price-caption">Preliminary estimate based on materials and hardware.</p>
      <div class="lead-time">
        <svg viewBox="0 0 18 18" aria-hidden="true">
          <circle cx="9" cy="9" r="6.8" />
          <path d="M9 5.2V9l2.6 1.7" />
        </svg>
        <span>Made to order · Ships in 3–4 weeks</span>
      </div>
    </section>

    <section class="summary-files">
      <span class="summary-eyebrow">Project files</span>
      <div class="export-list">
        <button
          type="button"
          class="export-btn"
          :disabled="busy"
          @click="$emit('export-pdf')"
        >
          <span class="file-badge">PDF</span>
          <span class="export-copy">
            <strong>{{ exporting === 'pdf' ? 'Preparing PDF…' : 'Download PDF' }}</strong>
            <small>Plans, elevations &amp; cut list</small>
          </span>
          <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 2.5v8M4.8 7.5 8 10.7l3.2-3.2M3 13.5h10" /></svg>
        </button>

        <button
          type="button"
          class="export-btn"
          :disabled="busy"
          @click="$emit('export-dxf')"
        >
          <span class="file-badge">DXF</span>
          <span class="export-copy">
            <strong>{{ exporting === 'dxf' ? 'Preparing DXF…' : 'Export DXF' }}</strong>
            <small>1:1 CAD elevations</small>
          </span>
          <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 2.5v8M4.8 7.5 8 10.7l3.2-3.2M3 13.5h10" /></svg>
        </button>
      </div>
      <p v-if="exportError" class="export-error" role="alert">{{ exportError }}</p>
      <p class="file-note">Files are generated on your device. Nothing is uploaded.</p>
    </section>
  </div>
</template>
