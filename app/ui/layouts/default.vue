<script setup lang="ts">
import { NuxtLink } from '#components'

import { HeaderNavigationDestination } from '~/contexts/Analytics/kernel/Tracking/HeaderNavigationDestination'
import { useTracking } from '~/contexts/Analytics/kernel/Tracking/useTracking'
import { RouteName } from '~/ui/support/navigation/RouteName'

const tracking = useTracking()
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
      <nav class="site-nav" aria-label="メインナビゲーション">
        <NuxtLink
            :to="{ name: RouteName.Home }"
            @click="tracking.headerNavigationClicked(HeaderNavigationDestination.Home)"
        >ホーム</NuxtLink>
        <NuxtLink
            :to="{ name: RouteName.TravelPlanList }"
            @click="tracking.headerNavigationClicked(HeaderNavigationDestination.TravelPlanList)"
        >旅行プラン一覧</NuxtLink>
        <NuxtLink
            :to="{ name: RouteName.PlaceList }"
            @click="tracking.headerNavigationClicked(HeaderNavigationDestination.PlaceList)"
        >場所の一覧</NuxtLink>
      </nav>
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

<style scoped>
.site-header { gap: 8px 16px; }

.site-nav {
  display: flex;
  flex-wrap: wrap;
  gap: 2px 6px;
}

.site-nav a {
  align-items: center;
  border-radius: 8px;
  color: var(--ink-soft);
  display: inline-flex;
  font-size: 1rem;
  font-weight: 600;
  min-height: 44px;
  padding: 4px clamp(6px, 1.2vw, 14px);
}

.site-nav a:hover,
.site-nav a[aria-current="page"] {
  background: var(--paper-deep);
  color: var(--moss-dark);
}

.site-nav a[aria-current="page"] {
  text-decoration: underline;
  text-underline-offset: 0.22em;
}

.brand:focus-visible,
.site-nav a:focus-visible {
  outline: 2px solid var(--moss-dark);
  outline-offset: 3px;
}

@media (max-width: 820px) {
  .prototype-label { display: none; }
}

@media (max-width: 560px) {
  .site-header { flex-wrap: wrap; }
  .site-nav { flex-basis: 100%; }
}
</style>
