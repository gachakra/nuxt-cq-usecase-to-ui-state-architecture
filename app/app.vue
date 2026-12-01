<script setup lang="ts">
import { NuxtLayout, NuxtPage } from '#components'
import { useHead } from '#imports'

useHead({
  htmlAttrs:     { lang: 'ja' },
  titleTemplate: title => title ? `${title} — Michi #nuxt` : 'Michi #nuxt — Travel plan prototype',
  meta:          [{
    name:    'description',
    content: 'Michi #nuxt is a Nuxt 4 CQ-separated travel planner architecture prototype.',
  }],
})
</script>

<template>
  <NuxtLayout>
    <NuxtPage/>
  </NuxtLayout>
</template>
