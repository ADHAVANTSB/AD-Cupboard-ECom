<script setup lang="ts">
import { computed, nextTick, ref } from 'vue'
import { MATERIAL_BY_ID, formatDimension } from '../domain/config'
import type { BomRow, Configuration, Part } from '../domain/types'
import Viewer3D from './Viewer3D.vue'
import DrawingView from './DrawingView.vue'

const props = defineProps<{
  config: Configuration
  parts: Part[]
  bom: BomRow[]
}>()

const view = ref<'3d' | 'drawing'>('3d')
const showBom = ref(false)
const viewer = ref<InstanceType<typeof Viewer3D> | null>(null)

const dimensionsLabel = computed(
  () => `${props.config.width} × ${props.config.height} × ${props.config.depth} mm`,
)
const material = computed(() => MATERIAL_BY_ID[props.config.material])
const totalParts = computed(() => props.bom.reduce((sum, row) => sum + row.quantity, 0))

function resetCamera(): void {
  viewer.value?.resetCamera()
}

function onViewKeydown(event: KeyboardEvent): void {
  if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return
  event.preventDefault()
  view.value = event.key === 'Home' ? '3d' : event.key === 'End' ? 'drawing' : view.value === '3d' ? 'drawing' : '3d'
  nextTick(() => document.getElementById(`preview-tab-${view.value}`)?.focus())
}

function snapshot(): string | null {
  return viewer.value?.snapshot() ?? null
}

defineExpose({ snapshot })
</script>

<template>
  <div class="preview-panel">
    <div class="preview-toolbar">
      <div class="preview-title">
        <span class="live-label">
          <span class="live-dot" aria-hidden="true"></span>
          <span>Live preview</span>
        </span>
        <span class="toolbar-divider" aria-hidden="true"></span>
        <div class="view-switch" role="tablist" aria-label="Preview mode" @keydown="onViewKeydown">
          <button
            id="preview-tab-3d"
            type="button"
            role="tab"
            aria-controls="preview-panel-3d"
            :tabindex="view === '3d' ? 0 : -1"
            :aria-selected="view === '3d'"
            :class="{ 'is-active': view === '3d' }"
            @click="view = '3d'"
          >
            3D
          </button>
          <button
            id="preview-tab-drawing"
            type="button"
            role="tab"
            aria-controls="preview-panel-drawing"
            :tabindex="view === 'drawing' ? 0 : -1"
            :aria-selected="view === 'drawing'"
            :class="{ 'is-active': view === 'drawing' }"
            @click="view = 'drawing'"
          >
            Drawing
          </button>
        </div>
      </div>
      <div class="preview-tools">
        <span class="dimension-pill">
          <svg viewBox="0 0 20 20" aria-hidden="true">
            <path d="M3 5.5h14M3 14.5h14M5 3v5m10-5v5m-10 3v5m10-5v5" />
          </svg>
          {{ dimensionsLabel }}
        </span>
        <button
          v-if="view === '3d'"
          type="button"
          class="reset-btn"
          title="Reset camera"
          aria-label="Reset camera"
          @click="resetCamera"
        >
          <svg viewBox="0 0 20 20" aria-hidden="true">
            <path d="M10 4.5a5.5 5.5 0 1 1-5.2 3.7" />
            <path d="M4.2 4.2v4h4" />
          </svg>
        </button>
      </div>
    </div>

    <div class="preview-body">
      <div
        v-show="view === '3d'"
        id="preview-panel-3d"
        class="model-stage"
        role="tabpanel"
        aria-labelledby="preview-tab-3d"
      >
        <Viewer3D
          ref="viewer"
          :config="config"
          :parts="parts"
          :active="view === '3d'"
        />
        <span class="stage-corner stage-corner--left" aria-hidden="true"></span>
        <span class="stage-corner stage-corner--right" aria-hidden="true"></span>
        <div class="model-caption">
          <span class="caption-line" aria-hidden="true"></span>
          <span>ADHAVAN / SERIES 01</span>
        </div>
        <div class="stage-hint">
          <span class="mouse-icon" aria-hidden="true"></span>
          Drag to rotate <span class="hint-separator">·</span> Scroll to zoom
        </div>
      </div>

      <div
        v-show="view === 'drawing'"
        id="preview-panel-drawing"
        class="drawing-stage"
        role="tabpanel"
        aria-labelledby="preview-tab-drawing"
      >
        <DrawingView :config="config" :parts="parts" />
      </div>
    </div>

    <div class="preview-footer">
      <div class="footer-material">
        <span class="footer-swatch" :style="{ background: material.swatch }" aria-hidden="true"></span>
        <span>{{ material.name }}</span>
        <span class="footer-dot" aria-hidden="true">·</span>
        <span>{{ config.materialThickness }} mm board</span>
      </div>
      <button
        type="button"
        class="bom-toggle"
        :aria-expanded="showBom"
        aria-controls="parts-list"
        @click="showBom = !showBom"
      >
        {{ showBom ? 'Hide' : 'View' }} parts list
        <svg viewBox="0 0 16 16" aria-hidden="true" :class="{ 'chevron-open': showBom }">
          <path d="m4 6 4 4 4-4" />
        </svg>
      </button>
    </div>

    <div v-if="showBom" id="parts-list" class="bom-panel">
      <div class="bom-panel__heading">
        <div>
          <span class="eyebrow">Production preview</span>
          <h3>Parts list</h3>
        </div>
        <span>{{ totalParts }} parts · {{ bom.length }} unique</span>
      </div>
      <div class="bom-table-wrap">
        <table class="bom-table">
          <thead>
            <tr>
              <th scope="col">Part</th>
              <th scope="col" class="num">Qty</th>
              <th scope="col" class="num">Width</th>
              <th scope="col" class="num">Height</th>
              <th scope="col" class="num">Depth / thickness</th>
              <th scope="col">Material</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in bom" :key="row.key">
              <td>{{ row.label }}</td>
              <td class="num">{{ row.quantity }}</td>
              <td class="num">{{ formatDimension(row.width) }}</td>
              <td class="num">{{ formatDimension(row.height) }}</td>
              <td class="num">{{ formatDimension(row.depth) }}</td>
              <td class="muted">{{ row.materialLabel }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  </div>
</template>
