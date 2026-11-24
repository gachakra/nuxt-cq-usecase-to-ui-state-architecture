<script setup lang="ts">
import { useHead, useRoute, useRouter } from '#imports'
import { computed, ref, shallowRef } from 'vue'
import { RouterLink } from 'vue-router'

import type { RegionId } from '~/contexts/TravelPlanner/kernel/Place/domain/ids/RegionId'
import { useTravelPlanListUseCase } from '~/contexts/TravelPlanner/kernel/TravelPlan/usecases/useTravelPlanListUseCase'
import { createQueryExecution } from '~/framework/cq-execution/query/createQueryExecution'
import TravelPlanListCard from '~/ui/components/TravelPlanListCard.vue'
import Button from '~/ui/parts/Button.vue'
import { ButtonVariant } from '~/ui/parts/ButtonVariant'
import { Toast } from '~/ui/support/feedback/Toast'
import { useTodayYmd } from '~/ui/support/date/useTodayYmd'
import { readDestinationRegionQuery } from '~/ui/support/navigation/readDestinationRegionQuery'
import { RouteName } from '~/ui/support/navigation/RouteName'
import DestinationRegionPicker from '~/ui/widgets/DestinationRegionPicker/DestinationRegionPicker.vue'
import { RegionPickerLayout } from '~/ui/widgets/DestinationRegionPicker/RegionPickerLayout'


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
const route = useRoute()


/* ===== Query Execution ===== */

// 一覧と同じ取得契約を使い、Home の読み込み・失敗・再試行は一覧と独立させる。
const previewQuery = createQueryExecution(
    'travel-plan:home-preview',
    useTravelPlanListUseCase(),
    () => undefined,
    { initial: 'server', lazy: true },
)


/* ===== Destination Selection ===== */

// URL を復元元とし、replace が確定するまでだけ最新の選択を手元に持つ。
const pendingSelection = shallowRef<{
  readonly ids: readonly RegionId[]
  readonly completion: ReturnType<typeof router.replace>
}>()

const destinationRegionIds = computed(() => (
    pendingSelection.value?.ids ?? readDestinationRegionQuery(route.query.region)
))

// Create への遷移が URL 同期と重なっても、二重実行や待機中の選択変更を許さない。
const isStartingPlan = ref(false)

const canStartPlan = computed(() => destinationRegionIds.value.length > 0 && !isStartingPlan.value)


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

/**
 * Home の履歴を増やさず選択を更新する。連続操作時は最新の replace だけが一時表示を終了できる。
 */
async function changeDestinationRegions(ids: RegionId[]): Promise<void> {

  const current = router.currentRoute.value
  if (isStartingPlan.value || current.name !== RouteName.Home) {
    return
  }

  const completion = router.replace({
    name:  RouteName.Home,
    query: {
      ...current.query,
      region: ids.length > 0 ? ids : undefined,
    },
    hash:  current.hash,
  })
  const selection = { ids, completion }
  pendingSelection.value = selection

  try {
    await completion
  }
  finally {
    if (pendingSelection.value === selection) {
      pendingSelection.value = undefined
    }
  }
}

async function startPlan(): Promise<void> {

  if (!canStartPlan.value || router.currentRoute.value.name !== RouteName.Home) {
    return
  }

  const ids = destinationRegionIds.value
  isStartingPlan.value = true
  try {
    await pendingSelection.value?.completion

    // Back で同じ選択を復元できるよう、最新の順序で Home の履歴に確定したことを確認して進む。
    const current = router.currentRoute.value
    const savedIds = readDestinationRegionQuery(current.query.region)
    if (current.name !== RouteName.Home
        || savedIds.length !== ids.length
        || savedIds.some((id, index) => id !== ids[index])) {
      return
    }

    await router.push({
      name:  RouteName.TravelPlanCreate,
      query: { region: [...ids] },
    })
  }
  finally {
    isStartingPlan.value = false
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
        <DestinationRegionPicker
            id="home-destination"
            class="home-destination"
            label="次の旅はどこへ？"
            :layout="RegionPickerLayout.Inline"
            :model-value="destinationRegionIds"
            :disabled="isStartingPlan"
            @update:model-value="changeDestinationRegions"
        >
          <template #action>
            <button id="home-destination-start"
                    class="home-destination__start"
                    type="button"
                    :disabled="!canStartPlan"
                    @click="startPlan"
            >
              計画を始める <span aria-hidden="true">→</span>
            </button>
          </template>
        </DestinationRegionPicker>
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

.home-destination { margin-bottom: 18px; }

.home-destination__start {
  align-items: center;
  background: #171a18;
  background-clip: padding-box;
  border: 3px solid transparent;
  border-radius: 10px;
  color: var(--cream);
  cursor: pointer;
  display: inline-flex;
  flex: 0 0 auto;
  font-size: 0.875rem;
  font-weight: 600;
  gap: 4px;
  justify-content: center;
  min-height: 44px;
  padding: 0 8px;
  white-space: nowrap;
  width: clamp(124px, 48%, 248px);
}

.home-destination__start:disabled {
  background-color: #dddfdb;
  color: #535952;
  cursor: not-allowed;
}

.home-destination__start:focus-visible {
  outline: 2px solid var(--moss);
  outline-offset: -2px;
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
