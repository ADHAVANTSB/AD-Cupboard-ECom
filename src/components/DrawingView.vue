<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { buildDrawingGeometry, VIEW_LABELS, type DrawingView } from '../domain/drawing'
import type { Configuration, Part } from '../domain/types'

const props = defineProps<{
  config: Configuration
  parts: Part[]
}>()

const view = ref<DrawingView>('front')
const zoom = ref(1)

const geometry = computed(() => buildDrawingGeometry(view.value, props.config, props.parts))

// The back panel is a background surface; keep it behind the carcass boards.
const orderedRects = computed(() =>
  [...geometry.value.rects].sort((a, b) => Number(b.type === 'back') - Number(a.type === 'back')),
)

const labelSize = computed(() => {
  const span = Math.max(props.config.width, props.config.height, props.config.depth)
  return Math.max(20, span * 0.019)
})

const padded = computed(() => {
  const { bounds } = geometry.value
  const padding = 44
  return {
    x: bounds.minX - padding,
    y: bounds.minY - padding,
    width: bounds.maxX - bounds.minX + padding * 2,
    height: bounds.maxY - bounds.minY + padding * 2,
  }
})

const viewBox = computed(() => {
  const base = padded.value
  const width = base.width / zoom.value
  const height = base.height / zoom.value
  return `${base.x + (base.width - width) / 2} ${base.y + (base.height - height) / 2} ${width} ${height}`
})

const rectStyle = computed(() => (type: Part['type']) => {
  if (type === 'back') return { fill: 'url(#ad-hatch)' }
  if (type === 'leg') return { fill: '#e7e2d9' }
  if (type === 'shelf') return { fill: '#f3f0e9' }
  return { fill: '#fbf9f4' }
})

function setView(next: DrawingView): void {
  view.value = next
  zoom.value = 1
}

function setZoom(value: number): void {
  zoom.value = Math.min(3, Math.max(0.5, Math.round(value * 20) / 20))
}

function fitDrawing(): void {
  zoom.value = 1
}

watch(
  () => [props.config.width, props.config.height, props.config.depth, props.config.sections, props.config.shelves],
  () => {
    zoom.value = 1
  },
)
</script>

<template>
  <div class="drawing-panel">
    <div class="drawing-toolbar">
      <div class="drawing-tabs" role="tablist" aria-label="Elevation">
        <button
          v-for="tab in (['front', 'side'] as DrawingView[])"
          :key="tab"
          type="button"
          role="tab"
          :aria-selected="view === tab"
          class="drawing-tab"
          :class="{ 'is-active': view === tab }"
          @click="setView(tab)"
        >
          {{ tab === 'front' ? 'Front' : 'Side' }}
        </button>
      </div>
      <div class="drawing-zoom">
        <button type="button" aria-label="Zoom out" @click="setZoom(zoom - 0.2)">
          <svg viewBox="0 0 12 12" aria-hidden="true"><path d="M2.5 6h7" /></svg>
        </button>
        <span>{{ Math.round(zoom * 100) }}%</span>
        <button type="button" aria-label="Zoom in" @click="setZoom(zoom + 0.2)">
          <svg viewBox="0 0 12 12" aria-hidden="true"><path d="M2.5 6h7M6 2.5v7" /></svg>
        </button>
        <button type="button" class="fit-btn" @click="fitDrawing">Fit drawing</button>
      </div>
    </div>

    <div class="drawing-paper">
      <svg class="drawing-svg" :viewBox="viewBox" preserveAspectRatio="xMidYMid meet" role="img" :aria-label="VIEW_LABELS[view]">
        <defs>
          <pattern id="ad-hatch" width="15" height="15" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <rect width="15" height="15" fill="#f4f1ea" />
            <line x1="0" y1="0" x2="0" y2="15" stroke="#cdc6b9" stroke-width="1" />
          </pattern>
          <marker id="ad-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
            <path d="M0 0 10 5 0 10z" fill="#8e8c86" />
          </marker>
        </defs>

        <g class="drawing-parts">
          <rect
            v-for="(rect, index) in orderedRects"
            :key="`${rect.type}-${index}`"
            :x="rect.x"
            :y="rect.y"
            :width="rect.width"
            :height="rect.height"
            :style="rectStyle(rect.type)"
            class="drawing-rect"
            :class="`is-${rect.type}`"
          />
        </g>

        <g class="drawing-dimensions">
          <g v-for="(dimension, index) in geometry.dimensions" :key="index">
            <line
              :x1="dimension.x1"
              :y1="dimension.y1"
              :x2="dimension.x2"
              :y2="dimension.y2"
              marker-start="url(#ad-arrow)"
              marker-end="url(#ad-arrow)"
            />
            <text
              :x="dimension.labelX"
              :y="dimension.labelY"
              :font-size="labelSize"
              text-anchor="middle"
              dominant-baseline="middle"
              :transform="dimension.rotate ? `rotate(-90 ${dimension.labelX} ${dimension.labelY})` : undefined"
            >
              {{ dimension.label }}
            </text>
          </g>
        </g>
      </svg>

      <div class="drawing-stamp">
        <strong>ADHAVAN</strong>
        <span>{{ view === 'front' ? 'FRONT ELEVATION' : 'SIDE ELEVATION' }}</span>
      </div>

      <div class="drawing-footnote">
        <span>ALL DIMENSIONS IN MM</span>
        <span>{{ config.width }} × {{ config.height }} × {{ config.depth }}</span>
      </div>
    </div>
  </div>
</template>
