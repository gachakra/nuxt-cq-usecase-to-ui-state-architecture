<script setup lang="ts">
import { navigateTo } from '#imports'

// 旧デモ URL は既存のリンクを壊さず、新しい ID-based Route へ移す。
await navigateTo('/travel-plans/demo/edit', { replace: true })
</script>

<template>
  <p>旅行プランの編集画面へ移動しています…</p>
</template>
