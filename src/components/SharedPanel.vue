<script setup lang="ts">
import { computed } from 'vue'
import { LEG_LABELS, materialName, PRODUCT_CODE } from '../domain/config'
import type { Configuration } from '../domain/types'

const props = defineProps<{
  name: string
  config: Configuration
  projectId: string
}>()

defineEmits<{
  (event: 'continue'): void
}>()

const displayName = computed(() => props.name.trim() || 'Untitled shelving')

const rows = computed(() => [
  ['Overall', `${props.config.width} × ${props.config.height} × ${props.config.depth} mm`],
  ['Layout', `${props.config.sections} sections · ${props.config.shelves} shelves each`],
  ['Finish', materialName(props.config.material)],
  ['Board', `${props.config.materialThickness} mm · ${props.config.backPanel ? 'back panel' : 'open back'}`],
  ['Legs', LEG_LABELS[props.config.legs]],
])
</script>

<template>
  <div class="shared-panel">
    <div class="panel-intro">
      <div class="eyebrow-row">
        <span class="eyebrow">Shared project</span>
        <span class="product-chip">{{ PRODUCT_CODE }}</span>
      </div>
      <h1>{{ displayName }}</h1>
      <p class="intro-copy">A saved ADHAVAN configuration, ready to explore.</p>
    </div>

    <div class="shared-id">{{ projectId }}</div>

    <dl class="shared-spec">
      <div v-for="[label, value] in rows" :key="label" class="shared-spec-row">
        <dt>{{ label }}</dt>
        <dd>{{ value }}</dd>
      </div>
    </dl>

    <div class="shared-note">
      <svg viewBox="0 0 16 16" aria-hidden="true">
        <circle cx="8" cy="8" r="6.4" />
        <path d="M8 7.3v4M8 4.7v.1" />
      </svg>
      <span>Read-only link · Configuration cannot be changed here.</span>
    </div>

    <button type="button" class="primary-btn" @click="$emit('continue')">
      Continue editing
      <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8h9M8.5 4.5 12 8l-3.5 3.5" /></svg>
    </button>

    <div class="panel-note">
      <span class="note-line" aria-hidden="true"></span>
      <span>Made to order · Designed by Adhavan</span>
    </div>
  </div>
</template>
