<script setup lang="ts">
import { computed } from 'vue'
import {
  DIMENSION_RANGES,
  MATERIALS,
  PRODUCT_CODE,
  SECTION_RANGE,
  SHELF_RANGE,
  type RangeSpec,
} from '../domain/config'
import type { Configuration, LegType, MaterialId, Thickness } from '../domain/types'
import NumberStepper from './NumberStepper.vue'
import RangeField from './RangeField.vue'

const props = defineProps<{
  config: Configuration
  validationError: string | null
}>()

const emit = defineEmits<{
  (event: 'change', config: Configuration): void
}>()

const dimensionFields: Array<{ key: 'width' | 'height' | 'depth'; label: string; range: RangeSpec }> = [
  { key: 'width', label: 'Width', range: DIMENSION_RANGES.width },
  { key: 'height', label: 'Height', range: DIMENSION_RANGES.height },
  { key: 'depth', label: 'Depth', range: DIMENSION_RANGES.depth },
]

const legs: Array<{ id: LegType; label: string }> = [
  { id: 'none', label: 'None' },
  { id: 'metal', label: 'Metal' },
  { id: 'wood', label: 'Wood' },
]

const thicknessOptions: Thickness[] = [18, 25]

const materialSwatchClass = computed(() => {
  return (id: MaterialId) => (id === 'natural-oak' || id === 'walnut' ? 'wood-swatch' : '')
})

function patch(change: Partial<Configuration>): void {
  emit('change', { ...props.config, ...change })
}

function setDimension(key: 'width' | 'height' | 'depth', value: number): void {
  patch({ [key]: value })
}
</script>

<template>
  <div class="config-panel">
    <div class="panel-intro">
      <div class="eyebrow-row">
        <span class="eyebrow">Your configuration</span>
        <span class="product-chip">{{ PRODUCT_CODE }}</span>
      </div>
      <h1>Modular shelving</h1>
      <p class="intro-copy">Make it yours, down to the millimetre.</p>
    </div>

    <section class="config-section" aria-labelledby="dimensions-heading">
      <div class="section-heading">
        <span class="section-number">01</span>
        <h2 id="dimensions-heading">Dimensions</h2>
        <span class="section-meta">MM</span>
      </div>
      <div class="range-list">
        <RangeField
          v-for="field in dimensionFields"
          :id="field.key"
          :key="field.key"
          :label="field.label"
          :model-value="config[field.key]"
          :range="field.range"
          unit="mm"
          @update:model-value="setDimension(field.key, $event)"
        />
      </div>
    </section>

    <section class="config-section" aria-labelledby="layout-heading">
      <div class="section-heading">
        <span class="section-number">02</span>
        <h2 id="layout-heading">Layout</h2>
      </div>
      <div class="stepper-grid">
        <NumberStepper
          label="Sections"
          :model-value="config.sections"
          :min="SECTION_RANGE.min"
          :max="SECTION_RANGE.max"
          @update:model-value="patch({ sections: $event })"
        />
        <NumberStepper
          label="Shelves per section"
          :model-value="config.shelves"
          :min="SHELF_RANGE.min"
          :max="SHELF_RANGE.max"
          @update:model-value="patch({ shelves: $event })"
        />
      </div>

      <div class="field-block">
        <span class="field-label">Board thickness</span>
        <div class="choice-grid" role="group" aria-label="Board thickness">
          <button
            v-for="thickness in thicknessOptions"
            :key="thickness"
            type="button"
            class="choice-btn"
            :class="{ 'is-active': config.materialThickness === thickness }"
            :aria-pressed="config.materialThickness === thickness"
            @click="patch({ materialThickness: thickness })"
          >
            <span>{{ thickness }} mm</span>
            <small v-if="thickness === 25">Heavy duty</small>
          </button>
        </div>
      </div>

      <p v-if="validationError" class="validation-message" role="alert">
        <svg viewBox="0 0 16 16" aria-hidden="true">
          <circle cx="8" cy="8" r="6.4" />
          <path d="M8 4.5v4M8 11.2v.1" />
        </svg>
        {{ validationError }}
      </p>
    </section>

    <section class="config-section" aria-labelledby="finish-heading">
      <div class="section-heading">
        <span class="section-number">03</span>
        <h2 id="finish-heading">Finish &amp; details</h2>
      </div>

      <div class="field-block">
        <span class="field-label">Material</span>
        <div class="material-grid" role="group" aria-label="Material">
          <button
            v-for="material in MATERIALS"
            :key="material.id"
            type="button"
            class="material-option"
            :class="{ 'is-active': config.material === material.id }"
            :aria-pressed="config.material === material.id"
            @click="patch({ material: material.id })"
          >
            <span
              class="material-swatch"
              :class="materialSwatchClass(material.id)"
              :style="{ '--swatch': material.swatch }"
              aria-hidden="true"
            >
              <svg v-if="config.material === material.id" viewBox="0 0 14 14"><path d="m3 7 2.6 2.6L11 4.4" /></svg>
            </span>
            <span class="material-name">{{ material.name }}</span>
          </button>
        </div>
      </div>

      <div class="switch-row">
        <span class="field-label">Back panel</span>
        <button
          type="button"
          class="switch"
          role="switch"
          :aria-checked="config.backPanel"
          aria-label="Back panel"
          @click="patch({ backPanel: !config.backPanel })"
        >
          <span class="switch-knob"></span>
        </button>
      </div>

      <div class="field-block">
        <span class="field-label">Leg style</span>
        <div class="leg-grid" role="group" aria-label="Leg style">
          <button
            v-for="leg in legs"
            :key="leg.id"
            type="button"
            class="leg-btn"
            :class="{ 'is-active': config.legs === leg.id }"
            :aria-pressed="config.legs === leg.id"
            @click="patch({ legs: leg.id })"
          >
            {{ leg.label }}
          </button>
        </div>
      </div>
    </section>

    <div class="panel-note">
      <span class="note-line" aria-hidden="true"></span>
      <span>Made to order · Designed by Adhavan</span>
    </div>
  </div>
</template>
