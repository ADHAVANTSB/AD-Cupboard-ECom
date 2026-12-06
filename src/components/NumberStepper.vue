<script setup lang="ts">
const props = defineProps<{
  label: string
  modelValue: number
  min: number
  max: number
}>()

const emit = defineEmits<{
  (event: 'update:modelValue', value: number): void
}>()

function step(direction: number): void {
  const next = Math.min(props.max, Math.max(props.min, props.modelValue + direction))
  if (next !== props.modelValue) emit('update:modelValue', next)
}
</script>

<template>
  <div class="stepper">
    <span class="stepper-label">{{ label }}</span>
    <div class="stepper-control">
      <button
        type="button"
        aria-label="Decrease"
        :disabled="modelValue <= min"
        @click="step(-1)"
      >
        <svg viewBox="0 0 12 12" aria-hidden="true"><path d="M2.5 6h7" /></svg>
      </button>
      <span class="stepper-value" aria-live="polite">{{ modelValue }}</span>
      <button
        type="button"
        aria-label="Increase"
        :disabled="modelValue >= max"
        @click="step(1)"
      >
        <svg viewBox="0 0 12 12" aria-hidden="true"><path d="M2.5 6h7M6 2.5v7" /></svg>
      </button>
    </div>
  </div>
</template>
