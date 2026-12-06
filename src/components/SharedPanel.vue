<script setup lang="ts">
import { computed } from 'vue'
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
</script>

<template>
  <div class="shared-panel">
    <span class="eyebrow">Shared project</span>
    <h2>{{ displayName }}</h2>
    <p>{{ config.width }} × {{ config.height }} × {{ config.depth }} mm</p>
    <button type="button" class="shared-continue" @click="$emit('continue')">
      Continue editing
    </button>
    <span class="shared-note">Saved design · {{ projectId }}</span>

    <div class="panel-note">
      <span class="note-line" aria-hidden="true"></span>
      <span>Made to order · Designed by Adhavan</span>
    </div>
  </div>
</template>
