<script setup lang="ts">
import { useHead } from '#imports'
import { RouterLink } from 'vue-router'

import { RouteName } from '~/ui/support/navigation/RouteName'

useHead({
    title: 'Michi — Travel plan prototype',
    meta:  [
      {
          name:    'description',
          content: 'Nuxt 4 CQ-separated travel planner architecture prototype.',
      },
    ],
})
</script>

<template>
  <div class="page">
    <section class="hero">
      <div class="hero__copy">
        <p class="kicker">PLAN LESS. FEEL MORE.</p>
        <h1>旅の輪郭を、<br><em>ゆっくり描く。</em></h1>
        <p class="hero__lead">
          まだ名前のない旅を、ひとつずつ形にするための小さなプロトタイプ。
          いまは旅行プランを題材に、CQ と UI state の境界を検証しています。
        </p>
        <RouterLink
            class="ui-button ui-button--primary home-create-link"
            :to="{ name: RouteName.TravelPlanCreate }"
        >
          新しいプランを作成
        </RouterLink>
      </div>

      <aside class="architecture-note">
        <span>01</span>
        <p>UseCase は命令的<br>Execution は reactive<br>UI は宣言的</p>
      </aside>
    </section>

    <section class="workspace" aria-labelledby="continue-journey-title">
      <div class="home-journey">
        <div class="home-journey__content">
          <div class="section-heading">
            <div>
              <p class="kicker">CONTINUE YOUR JOURNEY</p>
              <h2 id="continue-journey-title">旅のつづき</h2>
            </div>
          </div>

          <p class="home-journey__description">旅行プランの一覧から、計画中の旅を開けます。</p>
          <RouterLink
              class="text-button home-journey__link"
              :to="{ name: RouteName.TravelPlanList }"
          >
            すべての旅行プランを見る <span aria-hidden="true">↗</span>
          </RouterLink>
        </div>

        <div class="home-journey__visual" aria-hidden="true">
          <div class="sun-disc"/>
          <div class="mountain mountain--back"/>
          <div class="mountain mountain--front"/>
        </div>
      </div>
    </section>

    <section class="flow-strip" aria-label="Architecture flow">
      <span>Query UseCase</span>
      <i aria-hidden="true">→</i>
      <span>AsyncData</span>
      <i aria-hidden="true">→</i>
      <span>Reactive State</span>
      <i aria-hidden="true">→</i>
      <span>Declarative UI</span>
    </section>
  </div>
</template>
