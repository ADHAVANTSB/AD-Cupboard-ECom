<script setup lang="ts">
defineProps<{
  savedId: string | null
  shared: boolean
}>()

defineEmits<{
  (event: 'share'): void
}>()

const baseUrl = import.meta.env.BASE_URL
</script>

<template>
  <header class="topbar">
    <a class="brand" :href="baseUrl" aria-label="ADHAVAN home">
      <svg class="brand-mark" viewBox="0 0 38 32" aria-hidden="true">
        <g fill="currentColor">
          <path d="M5 10h5.2v17H5z" opacity=".62" />
          <path d="M15 5h5.2v22H15z" />
          <path d="M25 13h5.2v14H25z" opacity=".82" />
        </g>
      </svg>
      <span class="brand-word">adhavan<span class="brand-dot">.</span></span>
    </a>

    <nav class="breadcrumb" aria-label="Breadcrumb">
      <span>Furniture</span>
      <svg viewBox="0 0 12 12" aria-hidden="true"><path d="m4.5 2.5 3.5 3.5-3.5 3.5" /></svg>
      <span>Modular shelving</span>
    </nav>

    <div class="top-actions">
      <div v-if="savedId" class="save-state" :title="shared ? 'You are viewing a shared design' : 'Saved in this browser'">
        <span class="save-dot" aria-hidden="true"></span>
        <span class="save-id">{{ savedId }}</span>
        <span class="save-label">{{ shared ? 'Shared' : 'Saved' }}</span>
      </div>
      <span v-else class="draft-state">Local draft</span>
      <button
        v-if="savedId"
        class="top-icon-btn"
        type="button"
        aria-label="Copy share link"
        title="Copy share link"
        @click="$emit('share')"
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <circle cx="18" cy="5" r="2.6" />
          <circle cx="6" cy="12" r="2.6" />
          <circle cx="18" cy="19" r="2.6" />
          <path d="m8.3 10.8 7.4-4.3M8.3 13.2l7.4 4.3" />
        </svg>
      </button>
    </div>
  </header>
</template>
