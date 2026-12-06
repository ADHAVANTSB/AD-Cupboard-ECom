<script setup lang="ts">
import { nextTick, ref, watch } from 'vue'
import { roundToStep, type RangeSpec } from '../domain/config'

const props = defineProps<{
  id: string
  label: string
  modelValue: number
  range: RangeSpec
  unit: string
}>()

const emit = defineEmits<{
  (event: 'update:modelValue', value: number): void
}>()

const input = ref<HTMLInputElement | null>(null)
const text = ref(String(props.modelValue))

watch(
  () => props.modelValue,
  (value) => {
    if (document.activeElement !== input.value) text.value = String(value)
  },
)

function commit(value: number): void {
  const next = roundToStep(value, props.range)
  emit('update:modelValue', next)
  text.value = String(next)
  // If the parent rejected the value, snap back to the applied setting.
  nextTick(() => {
    if (document.activeElement !== input.value) text.value = String(props.modelValue)
  })
}

function onTextCommit(): void {
  const value = Number.parseFloat(text.value)
  if (!Number.isFinite(value)) {
    text.value = String(props.modelValue)
    return
  }
  commit(value)
}

function onSlider(event: Event): void {
  commit(Number.parseFloat((event.target as HTMLInputElement).value))
}
</script>

<template>
  <div class="range-field">
    <div class="range-heading">
      <label :for="`${id}-number`">{{ label }}</label>
      <div class="range-number">
        <input
          :id="`${id}-number`"
          ref="input"
          :value="text"
          type="number"
          inputmode="numeric"
          :min="range.min"
          :max="range.max"
          :step="range.step"
          @input="text = ($event.target as HTMLInputElement).value"
          @change="onTextCommit"
          @blur="onTextCommit"
          @keydown.enter.prevent="onTextCommit"
        />
        <span>{{ unit }}</span>
      </div>
    </div>
    <input
      class="range-input"
      type="range"
      :aria-label="`${label} in ${unit}`"
      :min="range.min"
      :max="range.max"
      :step="range.step"
      :value="modelValue"
      :style="{ '--progress': `${((modelValue - range.min) / (range.max - range.min)) * 100}%` }"
      @input="onSlider"
    />
    <div class="range-scale">
      <span>{{ range.min.toLocaleString('en-GB') }}</span>
      <span>{{ range.max.toLocaleString('en-GB') }}</span>
    </div>
  </div>
</template>
