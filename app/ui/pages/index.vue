<script setup lang="ts">
import { useHead, useNuxtApp, useState } from '#imports'
import { computed } from 'vue'
import { RouterLink } from 'vue-router'

import { useTravelPlanListUseCase } from '~/contexts/TravelPlanner/kernel/TravelPlan/usecases/useTravelPlanListUseCase'
import { createQueryExecution } from '~/framework/cq-execution/query/createQueryExecution'
import TravelPlanListCard from '~/ui/components/TravelPlanListCard.vue'
import Button from '~/ui/parts/Button.vue'
import { ButtonVariant } from '~/ui/parts/ButtonVariant'
import { Toast } from '~/ui/support/feedback/Toast'
import { RouteName } from '~/ui/support/navigation/RouteName'


/* ===== Meta ===== */

useHead({
    title: 'Michi — Travel plan prototype',
    meta:  [
      {
          name:    'description',
          content: 'Nuxt 4 CQ-separated travel planner architecture prototype.',
      },
    ],
})


/* ===== Dependencies ===== */

const toast = Toast.use()


/* ===== Inputs ===== */

// 初回表示は SSR と hydration で同じ暦日を使う。SPA で再訪したときは取り直す。
const today = import.meta.server || useNuxtApp().isHydrating
    ? useState('travel-plan:home-preview:today', getTodayInTokyo).value
    : getTodayInTokyo()


/* ===== Query Execution ===== */

// 一覧と同じ取得契約を使い、Home の読み込み・失敗・再試行は一覧と独立させる。
const previewQuery = createQueryExecution(
    'travel-plan:home-preview',
    useTravelPlanListUseCase(),
    () => undefined,
    { initial: 'server', lazy: true },
)


/* ===== View / Derived State ===== */

const plans = computed(() => previewQuery.data.value ?? [])

const previewPlans = computed(() => {

  const eligiblePlans = plans.value.filter(plan => plan.endDate >= today)

  // 旅行中は終了日が近い順。同じ終了日と開始前の順序は取得結果から引き継ぐ。
  const ongoingPlans = eligiblePlans
      .filter(plan => plan.startDate <= today)
      .sort((left, right) => left.endDate.localeCompare(right.endDate))
  const upcomingPlans = eligiblePlans.filter(plan => plan.startDate > today)

  return [...ongoingPlans, ...upcomingPlans].slice(0, 2)
})

const isLoadingPlans = computed(() => previewQuery.isIdle.value || previewQuery.isPending.value)

const hasPlanLoadError = computed(() => previewQuery.isError.value)

const isPlanListEmpty = computed(() => previewQuery.isSuccess.value && plans.value.length === 0)

const hasNoEligiblePlans = computed(() => previewQuery.isSuccess.value
    && plans.value.length > 0
    && previewPlans.value.length === 0)

const canRetryPlans = computed(() => hasPlanLoadError.value && !isLoadingPlans.value)


/* ===== Synchronization / Reactions ===== */

previewQuery.watch({
    onFailure(error) {
      if (import.meta.client) {
        toast.error(error)
      }
    },
})


/* ===== Actions ===== */

async function retryPlans(): Promise<void> {
  if (!canRetryPlans.value) {
    return
  }
  await previewQuery.refresh()
}


/* ===== Calendar Date Formatting ===== */

function getTodayInTokyo(): string {

  const parts = new Intl.DateTimeFormat('en-US', {
      timeZone:        'Asia/Tokyo',
      calendar:        'gregory',
      numberingSystem: 'latn',
      year:            'numeric',
      month:           '2-digit',
      day:             '2-digit',
  }).formatToParts(new Date())
  const year = parts.find(part => part.type === 'year')!.value.padStart(4, '0')
  const month = parts.find(part => part.type === 'month')!.value
  const day = parts.find(part => part.type === 'day')!.value

  return `${year}-${month}-${day}`
}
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
      </div>
      <div class="hero__visual" aria-hidden="true">
        <div class="sun-disc"/>
        <div class="mountain mountain--back"/>
        <div class="mountain mountain--front"/>
      </div>
    </section>

    <div class="workspace home-workspace">
      <section aria-labelledby="new-journey-title">
        <header class="section-heading">
          <h2 id="new-journey-title">新しい旅をはじめる</h2>
        </header>
        <RouterLink
            class="ui-button ui-button--primary home-create-link"
            :to="{ name: RouteName.TravelPlanCreate }"
            aria-labelledby="create-journey-link"
            aria-describedby="create-journey-description"
        >
          <span class="home-create-link__badge" aria-hidden="true">+</span>
          <span class="home-create-link__copy">
            <strong id="create-journey-link">新しいプランを作成</strong>
            <span id="create-journey-description">行き先や日程を決めて、次の旅を計画しましょう。</span>
          </span>
          <span class="home-link-chevron" aria-hidden="true">›</span>
        </RouterLink>
      </section>

      <section class="home-journey" aria-labelledby="continue-journey-title">
        <header class="section-heading">
          <h2 id="continue-journey-title">旅のつづき</h2>
        </header>

        <div role="status">
          <p v-if="isLoadingPlans" class="home-journey__status">旅行プランを読み込み中…</p>
          <p v-else-if="isPlanListEmpty" class="home-journey__status">旅行プランはまだありません。</p>
          <p v-else-if="hasNoEligiblePlans" class="home-journey__status">旅行中またはこれから出発する旅行プランはありません。</p>
        </div>
        <div v-if="hasPlanLoadError" class="message message--error home-journey__error">
          <p role="alert">旅行プランの読み込みに失敗しました。</p>
          <Button :variant="ButtonVariant.Secondary" :disabled="!canRetryPlans" @click="retryPlans">
            再試行
          </Button>
        </div>
        <RouterLink
            v-if="isPlanListEmpty"
            class="text-button home-journey__link"
            :to="{ name: RouteName.TravelPlanCreate }"
        >最初のプランを作成 <span aria-hidden="true">↗</span></RouterLink>

        <div :aria-busy="isLoadingPlans">
          <ul v-if="previewPlans.length"
              class="home-plan-list"
              aria-label="旅行プランのプレビュー"
              role="list"
          >
            <TravelPlanListCard v-for="plan in previewPlans"
                                :key="plan.id"
                                :plan="plan"
                                heading-level="h3"
            />
          </ul>
        </div>
        <RouterLink
            class="text-button home-journey__link home-journey__link--all"
            :to="{ name: RouteName.TravelPlanList }"
        >
          すべてのプランを見る <span class="home-link-chevron" aria-hidden="true">›</span>
        </RouterLink>
      </section>
    </div>

    <aside class="architecture-note">
      <span>01</span>
      <p>UseCase は命令的、Execution は reactive、UI は宣言的</p>
    </aside>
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

<style scoped>
.hero {
  align-items: center;
  display: grid;
  gap: clamp(24px, 4vw, 56px);
  grid-template-columns: minmax(0, 1.35fr) minmax(0, 1fr);
  padding: clamp(32px, 4.25vw, 66px) 0 clamp(30px, 3.5vw, 54px);
}

.hero h1 {
  font-family: 'Noto Serif JP', serif;
  font-size: clamp(2.35rem, 6.7vw, 6.2rem);
  font-weight: 500;
  letter-spacing: -0.055em;
  line-height: 1.07;
  margin: 0;
}

.hero h1 em {
  color: var(--moss);
  font-style: normal;
}

.hero__lead {
  color: var(--ink-soft);
  font-family: 'Noto Serif JP', serif;
  line-height: 2;
  margin: clamp(16px, 3vw, 32px) 0 0;
  max-width: 630px;
}

.hero__visual {
  aspect-ratio: 4 / 3;
  background: #aebfaf;
  border-radius: 20px;
  overflow: hidden;
  position: relative;
}

.hero__visual::after {
  background: linear-gradient(180deg, transparent 55%, rgba(36, 57, 47, 0.24));
  content: '';
  inset: 0;
  position: absolute;
}

.sun-disc {
  aspect-ratio: 1;
  background: #eed7a6;
  border-radius: 50%;
  position: absolute;
  right: 13%;
  top: 12%;
  width: min(34%, 170px);
}

.mountain {
  border-radius: 48% 52% 0 0;
  bottom: -25%;
  position: absolute;
  transform: rotate(-7deg);
}

.mountain--back {
  background: #789283;
  height: 75%;
  left: -22%;
  width: 105%;
}

.mountain--front {
  background: #425f50;
  bottom: -34%;
  height: 76%;
  right: -26%;
  transform: rotate(12deg);
  width: 105%;
}

.home-workspace { padding-top: clamp(18px, 4vw, 48px); }

.home-workspace .section-heading {
  border-left: 3px solid var(--coral);
  margin-bottom: 18px;
  padding-left: 14px;
}

.home-workspace h2 { font-size: clamp(1.5rem, 3.7vw, 2.5rem); }

.home-create-link {
  display: grid;
  gap: clamp(10px, 2vw, 20px);
  grid-template-columns: auto minmax(0, 1fr) auto;
  min-height: 72px;
  padding: clamp(12px, 2.2vw, 24px);
  white-space: normal;
}

.home-create-link:hover { background: var(--moss-dark); }

.home-create-link__badge {
  aspect-ratio: 1;
  background: rgba(255, 255, 255, 0.14);
  border-radius: 50%;
  display: grid;
  font-size: 1.5rem;
  font-weight: 400;
  place-items: center;
  width: clamp(32px, 4.8vw, 50px);
}

.home-create-link__copy {
  display: grid;
  font-weight: 400;
  gap: 4px;
  line-height: 1.5;
  overflow-wrap: anywhere;
}

.home-create-link__copy strong { font-size: clamp(1rem, 2.2vw, 1.3rem); }

.home-link-chevron {
  font-size: 1.55rem;
  line-height: 1;
}

.home-journey {
  border-top: 1px solid var(--line);
  margin-top: clamp(26px, 4vw, 48px);
  padding-top: clamp(26px, 4vw, 48px);
}

.home-journey__status {
  color: var(--ink-soft);
  margin: 0 0 8px;
}

.home-journey__error { margin: 0 0 12px; }

.home-journey__error p { margin: 0; }

.home-journey__error button { min-height: 44px; }

.home-plan-list {
  display: grid;
  gap: 14px;
  list-style: none;
  margin: 0;
  padding: 0;
}

.home-journey__link {
  align-items: center;
  display: flex;
  gap: 6px;
  min-height: 44px;
  text-decoration: underline;
  text-underline-offset: 0.2em;
  width: fit-content;
}

.home-journey__link--all { margin: 18px auto 0; }

.home-create-link:focus-visible,
.home-journey__link:focus-visible,
.home-journey__error button:focus-visible {
  outline: 2px solid var(--moss-dark);
  outline-offset: 3px;
}

.architecture-note { margin-top: 48px; }

@media (max-width: 700px) {
  .hero { grid-template-columns: minmax(0, 1fr); }

  .hero h1 { font-size: clamp(2.35rem, 8vw, 3.5rem); }

  .hero__visual { aspect-ratio: 2 / 1; }
}
</style>
