<script setup lang="ts">
import { NuxtLink } from '#components'
import { useRoute } from '#imports'
import { computed, onBeforeUnmount, onMounted, useTemplateRef } from 'vue'

import { HeaderNavigationDestination } from '~/contexts/Analytics/kernel/Tracking/HeaderNavigationDestination'
import { useTracking } from '~/contexts/Analytics/kernel/Tracking/useTracking'
import { RouteName } from '~/ui/support/navigation/RouteName'

const route = useRoute()
const tracking = useTracking()

const travelPlanChildRoutes = [RouteName.TravelPlanCreate, RouteName.TravelPlanDetail, RouteName.TravelPlanEdit, RouteName.TravelPlanBudget]
const travelPlanCurrentLocation = computed(() => {
  if (route.name === RouteName.TravelPlanList) {
    return 'page'
  }
  if (travelPlanChildRoutes.some(name => name === route.name)) {
    return 'location'
  }
  return undefined
})

const siteHeader = useTemplateRef<HTMLElement>('siteHeader')
let headerObserver: ResizeObserver | undefined

onMounted(() => {

  const header = siteHeader.value
  if (!header) {
    return
  }

  // 折り返しやフォントの変化後も、固定 Loading と文書のスクロール余白を Header の実寸に揃える。
  const updateHeaderHeight = () => {

    const height = header.getBoundingClientRect().height
    if (height > 0) {
      document.documentElement.style.setProperty('--app-header-height', `${height}px`)
    }
  }

  updateHeaderHeight()
  headerObserver = new ResizeObserver(updateHeaderHeight)
  headerObserver.observe(header)
})

onBeforeUnmount(() => {
  headerObserver?.disconnect()
  document.documentElement.style.removeProperty('--app-header-height')
})
</script>

<template>
  <div class="app-shell">
    <header ref="siteHeader" class="site-header">
      <div class="site-header__inner">
        <NuxtLink
            class="brand"
            :to="{ name: RouteName.Home }"
            aria-label="Michi #nuxt ホーム"
        >
          <span class="brand-mark" aria-hidden="true">路</span>
          <span>
            <strong class="brand-wordmark">Michi <span class="brand-tag">#nuxt</span></strong>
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
              :aria-current="travelPlanCurrentLocation"
              @click="tracking.headerNavigationClicked(HeaderNavigationDestination.TravelPlanList)"
          >旅行プラン一覧</NuxtLink>
          <NuxtLink
              :to="{ name: RouteName.PlaceList }"
              @click="tracking.headerNavigationClicked(HeaderNavigationDestination.PlaceList)"
          >場所の一覧</NuxtLink>
        </nav>
        <span class="prototype-label">Architecture prototype</span>
      </div>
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
/* SSR では Nav の通常の行数を基準にし、mount 後は Layout が実寸を設定する。 */
:global(html:has(.app-shell)) {
  --app-header-height: 79px;
  scroll-padding-block-start: calc(var(--app-header-height) + 0.5rem);
}

.site-header {
  background: var(--paper);
  inset-block-start: 0;
  position: sticky;
  z-index: 30;
}

.site-header__inner { gap: 8px 16px; }

.brand { min-height: 44px; }

.brand .brand-wordmark {
  align-items: baseline;
  display: flex;
  gap: 0.32em;
  white-space: nowrap;
}

.brand-tag {
  color: #007a57;
  font-family: 'DM Sans', 'Hiragino Kaku Gothic ProN', sans-serif;
  font-size: 0.82em;
  font-weight: 500;
  letter-spacing: normal;
}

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
.site-nav a[aria-current] {
  background: var(--paper-deep);
  color: var(--moss-dark);
}

.site-nav a[aria-current] {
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
  :global(html:has(.app-shell)) { --app-header-height: 119px; }

  .site-header__inner {
    flex-wrap: wrap;
    padding-block: 12px 10px;
  }

  .site-nav { flex-basis: 100%; }
}

@media (max-height: 400px) {
  :global(html:has(.app-shell)) { --app-header-height: 61px; }

  .site-header__inner { padding-block: 8px; }
}

@media (max-width: 560px) and (max-height: 400px) {
  :global(html:has(.app-shell)) { --app-header-height: 113px; }
}
</style>
