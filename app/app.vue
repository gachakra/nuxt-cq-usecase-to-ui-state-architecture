<script setup lang="ts">
import { ClientOnly, NuxtLayout, NuxtPage } from '#components'
import { ToastContainer } from 'vue-toastflow'
</script>

<template>
  <NuxtLayout>
    <NuxtPage />
  </NuxtLayout>
  <ClientOnly>
    <ToastContainer />
  </ClientOnly>
</template>
