<script setup lang="ts">
import { definePageMeta, navigateTo } from '#imports'
import { TravelPlanDemoIds } from '#shared/demo/TravelPlanDemoIds'

// 旧デモ URL は既存のリンクを壊さず、新しい ID-based Route へ移す。
// 自動生成名 travel-plan-edit は新 Edit の名前と衝突するため、旧 Route を明示的に分ける。
definePageMeta({ name: 'travel-plan-legacy-edit' })

await navigateTo(
  { name: 'travel-plan-edit', params: { id: TravelPlanDemoIds.Naoshima } },
  { replace: true },
)
</script>

<template>
  <p>旅行プランの編集画面へ移動しています…</p>
</template>
