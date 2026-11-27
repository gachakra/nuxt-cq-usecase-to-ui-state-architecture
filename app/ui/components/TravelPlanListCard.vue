<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink } from 'vue-router'

import type { TravelPlan } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/entities/TravelPlan'
import { TravelPlanStatus } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/statuses/TravelPlanStatus'
import { formatDestinationRegions } from '~/contexts/TravelPlanner/kernel/TravelPlan/presentation/converters/formatDestinationRegions'
import { formatTravelPlanTemporalStatus } from '~/contexts/TravelPlanner/kernel/TravelPlan/presentation/converters/formatTravelPlanTemporalStatus'
import { PlaceIllustration } from '~/ui/assets/illustrations/PlaceIllustration'
import { RouteName } from '~/ui/support/navigation/RouteName'

/**
 * 取得済みプランの概要と詳細へのリンクを描画する。見出し階層は親のセクションに合わせる。
 * 取得済みの Visit を登録順に読み、最初の割当 Illustration を表紙に使う。
 */
const props = withDefaults(defineProps<{
  plan: TravelPlan
  today: string
  headingLevel?: 'h2' | 'h3'
}>(), { headingLevel: 'h2' })

const statusLabel = computed(() => formatTravelPlanTemporalStatus(
    TravelPlanStatus.Temporal.from(props.plan, props.today),
))

const coverImage = computed(() => {

  for (const visit of props.plan.visits) {
    const illustration = PlaceIllustration.findForPlaceId(visit.placeId)

    if (illustration) {
      return illustration
    }
  }

  return PlaceIllustration.fallback
})
</script>

<template>
  <li class="plan-card">
    <img class="plan-card__image"
         :src="coverImage"
         width="480"
         height="288"
         alt=""
    />
    <div class="plan-card__content">
      <div class="plan-card__heading">
        <component :is="headingLevel" class="plan-card__title">
          <RouterLink
              class="plan-card__link"
              :to="{ name: RouteName.TravelPlanDetail, params: { id: plan.id } }"
          >{{ plan.title }}</RouterLink>
        </component>
        <span class="status-pill">{{ statusLabel }}</span>
      </div>
      <p class="plan-card__dates">
        <time :datetime="plan.startDate">{{ plan.startDate }}</time>
        <span> — </span>
        <time v-if="plan.endDate !== undefined" :datetime="plan.endDate">{{ plan.endDate }}</time>
        <span v-else>未定</span>
      </p>
      <p class="plan-card__destination">{{ formatDestinationRegions(plan.destinationRegionIds) }}</p>
    </div>
    <span class="plan-card__cue" aria-hidden="true">プランを開く <span>›</span></span>
  </li>
</template>

<style scoped>
.plan-card {
  align-items: center;
  background: var(--cream);
  border: 1px solid var(--line);
  border-radius: 16px;
  display: grid;
  gap: clamp(12px, 3vw, 28px);
  grid-template-columns: minmax(0, 26%) minmax(0, 1fr) auto;
  padding: 12px;
  position: relative;
}

.plan-card__image {
  aspect-ratio: 5 / 3;
  border-radius: 10px;
  display: block;
  height: auto;
  object-fit: cover;
  width: 100%;
}

.plan-card__heading {
  align-items: center;
  display: flex;
  flex-wrap: wrap;
  gap: 4px 10px;
}

.plan-card__title {
  color: var(--moss-dark);
  font-family: 'Noto Serif JP', serif;
  font-size: clamp(1.05rem, 2.5vw, 1.4rem);
  font-weight: 600;
  line-height: 1.45;
  margin: 0;
  overflow-wrap: anywhere;
}

/* カード全体のクリック領域を、一つのタイトルリンクで提供する。 */
.plan-card__link::after {
  border-radius: 16px;
  content: '';
  inset: 0;
  position: absolute;
}

.plan-card__link:focus-visible { outline: none; }

.plan-card__link:focus-visible::after {
  outline: 2px solid var(--moss-dark);
  outline-offset: 3px;
}

.plan-card:hover,
.plan-card:focus-within {
  background: var(--paper);
  border-color: var(--moss);
}

.plan-card:hover .plan-card__link,
.plan-card:focus-within .plan-card__link {
  text-decoration: underline;
  text-underline-offset: 0.2em;
}

.plan-card__dates,
.plan-card__destination {
  color: var(--ink-soft);
  font-size: 0.86rem;
  margin: 6px 0 0;
  overflow-wrap: anywhere;
}

.plan-card__dates time { white-space: nowrap; }

.plan-card__cue {
  align-items: center;
  color: var(--moss-dark);
  display: inline-flex;
  font-size: 0.84rem;
  font-weight: 600;
  gap: 6px;
  justify-self: end;
  margin-right: 4px;
}

.plan-card__cue span {
  font-size: 1.4rem;
  line-height: 1;
}

@media (max-width: 620px) {
  .plan-card {
    gap: 8px 12px;
    grid-template-columns: minmax(0, 29%) minmax(0, 1fr);
  }

  .plan-card__image { align-self: start; }

  .plan-card__cue { grid-column: 2; }
}
</style>
