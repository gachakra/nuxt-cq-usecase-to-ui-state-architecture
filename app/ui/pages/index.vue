<script setup lang="ts">
import { useHead, useRouter } from '#imports'
import { computed } from 'vue'
import { RouterLink } from 'vue-router'

import type { RegionId } from '~/contexts/TravelPlanner/kernel/Place/domain/ids/RegionId'
import { useTravelPlanListUseCase } from '~/contexts/TravelPlanner/kernel/TravelPlan/usecases/useTravelPlanListUseCase'
import { createQueryExecution } from '~/framework/cq-execution/query/createQueryExecution'
import RegionSearch from '~/ui/components/RegionSearch.vue'
import TravelPlanListCard from '~/ui/components/TravelPlanListCard.vue'
import Button from '~/ui/parts/Button.vue'
import { ButtonVariant } from '~/ui/parts/ButtonVariant'
import { Toast } from '~/ui/support/feedback/Toast'
import { useTodayYmd } from '~/ui/support/date/useTodayYmd'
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


/* ===== Configuration ===== */

// Home の表示上限。取得するプラン数は制限しない。
const HOME_PREVIEW_PLAN_LIMIT = 3


/* ===== Dependencies ===== */

const toast = Toast.use()
const router = useRouter()


/* ===== Inputs ===== */

// 初回表示は SSR と hydration で同じ暦日を使う。SPA で再訪したときは取り直す。
const today = useTodayYmd()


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

  const eligiblePlans = plans.value
      .filter(plan => plan.endDate >= today)

  // 旅行中は終了日が近い順。同じ終了日と開始前の順序は取得結果から引き継ぐ。
  const ongoingPlans = eligiblePlans
      .filter(plan => plan.startDate <= today)
      .sort((left, right) => left.endDate.localeCompare(right.endDate))

  const upcomingPlans = eligiblePlans
      .filter(plan => plan.startDate > today)

  return [...ongoingPlans, ...upcomingPlans].slice(0, HOME_PREVIEW_PLAN_LIMIT)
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

// 遷移が解決する前に別の候補を確定しても、Create への履歴は一つだけ作る。
let isOpeningCreate = false

async function openCreateForRegion(regionId: RegionId): Promise<void> {

  if (isOpeningCreate || router.currentRoute.value.name !== RouteName.Home) {
    return
  }

  isOpeningCreate = true
  try {
    await router.push({
      name:  RouteName.TravelPlanCreate,
      query: { region: regionId },
    })
  }
  finally {
    isOpeningCreate = false
  }
}

async function retryPlans(): Promise<void> {
  if (!canRetryPlans.value) {
    return
  }
  await previewQuery.refresh()
}

</script>

<template>
  <div class="page">
    <section class="hero" aria-labelledby="home-title">
      <div class="hero__copy">
        <h1 id="home-title">次の旅は<em>どこへ？</em></h1>
        <RegionSearch
            id="home-destination"
            class="hero__destination"
            label="次の旅先を検索"
            empty-message="一致する旅先がありません。"
            @select="openCreateForRegion"
        />
      </div>
      <div class="hero__visual" aria-hidden="true">
        <div class="sun-disc"/>
        <div class="mountain mountain--back"/>
        <div class="mountain mountain--front"/>
      </div>
    </section>

    <section class="workspace home-journey" aria-labelledby="continue-journey-title">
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
          class="ui-nav-link home-journey__link--all"
          :to="{ name: RouteName.TravelPlanList }"
      >
        すべてのプランを見る
      </RouterLink>
    </section>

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
  display: block;
  font-style: normal;
}

.hero__destination {
  margin-top: clamp(18px, 3vw, 32px);
  max-width: 520px;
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

.home-journey .section-heading {
  border-left: 3px solid var(--coral);
  margin-bottom: 18px;
  padding-left: 14px;
}

.home-journey h2 { font-size: clamp(1.5rem, 3.7vw, 2.5rem); }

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

.home-journey__link--all {
  display: flex;
  margin: 18px auto 0;
  width: fit-content;
}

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
