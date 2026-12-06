<script setup lang="ts">
import { computed, ref } from 'vue'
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

function snapshot(): string | null {
  return viewer.value?.snapshot() ?? null
}

defineExpose({ snapshot })
</script>

<template>
  <div class="preview-panel">
    <div class="preview-toolbar">
      <div class="live-label">
        <span class="live-dot" aria-hidden="true"></span>
        <span>Live preview</span>
      </div>
      <span class="toolbar-divider" aria-hidden="true"></span>
      <div class="view-switch" role="tablist" aria-label="Preview mode">
        <button
          type="button"
          role="tab"
          :aria-selected="view === '3d'"
          :class="{ 'is-active': view === '3d' }"
          @click="view = '3d'"
        >
          3D
        </button>
        <button
          type="button"
          role="tab"
          :aria-selected="view === 'drawing'"
          :class="{ 'is-active': view === 'drawing' }"
          @click="view = 'drawing'"
        >
          Drawing
        </button>
      </div>
      <div class="toolbar-right">
        <span class="dimension-pill">{{ dimensionsLabel }}</span>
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
      <div class="model-stage" v-show="view === '3d'">
        <Viewer3D
          ref="viewer"
          :config="config"
          :parts="parts"
          :active="view === '3d'"
        />
        <span class="corner corner-tl" aria-hidden="true"></span>
        <span class="corner corner-tr" aria-hidden="true"></span>
        <span class="corner corner-bl" aria-hidden="true"></span>
        <span class="corner corner-br" aria-hidden="true"></span>
        <div class="model-caption">ADHAVAN <span>/ SERIES 01</span></div>
        <div class="stage-hint">Drag to rotate · Scroll to zoom</div>
      </div>

      <div class="drawing-stage" v-show="view === 'drawing'">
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
        class="parts-toggle"
        :aria-expanded="showBom"
        aria-controls="parts-list"
        @click="showBom = !showBom"
      >
        View parts list
        <svg viewBox="0 0 14 14" aria-hidden="true" :class="{ 'is-open': showBom }">
          <path d="m3 5 4 4 4-4" />
        </svg>
      </button>
    </div>

    <div id="parts-list" class="bom-panel" :class="{ 'is-open': showBom }" :aria-hidden="!showBom">
      <div class="bom-inner">
        <div class="bom-head">
          <span class="eyebrow">Production preview</span>
          <span class="bom-count">{{ totalParts }} parts · millimetres</span>
        </div>
        <div class="bom-scroll">
          <table class="bom-table">
            <thead>
              <tr>
                <th scope="col">Part</th>
                <th scope="col" class="num">Qty</th>
                <th scope="col" class="num">Width</th>
                <th scope="col" class="num">Height</th>
                <th scope="col" class="num">Depth</th>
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
  </div>
</template>
