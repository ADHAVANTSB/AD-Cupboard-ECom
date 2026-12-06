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

const saveLabel = computed(() => (props.savedId ? 'Save changes' : 'Save project'))
const busy = computed(() => props.exporting !== null)
const baseUrl = import.meta.env.BASE_URL
</script>

<template>
  <div class="summary-card">
    <section class="summary-project">
      <label class="summary-eyebrow" for="project-name">Project name</label>
      <input
        id="project-name"
        class="project-name-input"
        type="text"
        :value="projectName"
        maxlength="80"
        placeholder="e.g. Living Room Shelving"
        :disabled="readOnly"
        @input="$emit('update:projectName', ($event.target as HTMLInputElement).value)"
      />

      <button v-if="!readOnly" type="button" class="project-save-button" @click="$emit('save')">
        {{ saveLabel }}
      </button>

      <div v-if="savedId" class="project-share-info">
        <span class="summary-eyebrow">Project ID</span>
        <strong>{{ savedId }}</strong>
        <a :href="`${baseUrl}project/${savedId}`" @click.prevent="$emit('copy')">/project/{{ savedId }}</a>
        <button type="button" class="copy-link" @click="$emit('copy')">Copy link</button>
      </div>
    </section>

    <div class="summary-top">
      <div>
        <span class="summary-eyebrow">Estimated total</span>
        <div class="price-value" aria-live="polite">{{ formatEUR(price.total) }}</div>
      </div>
      <span
        class="info-dot"
        title="Preliminary estimate based on materials and hardware. Final pricing is confirmed at order."
        aria-label="Preliminary estimate based on materials and hardware"
        role="img"
      >
        i
      </span>
    </div>
    <div class="summary-meta">
      <span>Made to order</span>
      <span class="footer-dot" aria-hidden="true">·</span>
      <span>Ships in 3–4 weeks</span>
    </div>

    <section class="summary-files">
      <div class="export-heading">
        <span class="summary-eyebrow">Project files</span>
        <h2>Export</h2>
      </div>
      <div class="export-actions">
        <button
          type="button"
          class="export-btn"
          :disabled="busy"
          @click="$emit('export-pdf')"
        >
          <span class="file-badge">PDF</span>
          {{ exporting === 'pdf' ? 'Preparing…' : 'Download PDF' }}
        </button>

        <button
          type="button"
          class="export-btn"
          :disabled="busy"
          @click="$emit('export-dxf')"
        >
          <span class="file-badge">DXF</span>
          {{ exporting === 'dxf' ? 'Preparing…' : 'Export DXF' }}
        </button>
      </div>
      <p v-if="exportError" class="export-error" role="alert">{{ exportError }}</p>
    </section>
  </div>
</template>
