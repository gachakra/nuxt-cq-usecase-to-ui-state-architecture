<script setup lang="ts">
import { NuxtLink } from '#components'

import { RouteName } from '~/ui/support/navigation/RouteName'
</script>

<template>
  <div class="app-shell">
    <header class="site-header">
      <NuxtLink
          class="brand"
          :to="{ name: RouteName.Home }"
          aria-label="Michi ホーム"
      >
        <span class="brand-mark" aria-hidden="true">路</span>
        <span>
          <strong>Michi</strong>
          <small>TRAVEL NOTES</small>
        </span>
      </NuxtLink>
      <span class="prototype-label">Architecture prototype</span>
    </header>

    <main>
      <slot/>
    </main>

    <footer class="site-footer">
      <span>Nuxt 4 CQ UseCase → UI State</span>
      <span>Travel domain is provisional</span>
    </footer>
  </div>
</template>
