<script setup lang="ts">
import { computed } from 'vue'

import type { TravelPlan } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/entities/TravelPlan'
import { TravelPlanStatus } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/enums/TravelPlanStatus'

/**
 * TravelPlan 基本情報の読み取り専用の詳細表示。
 * この Widget は Domain data の表示を担当し、関連するプラン内容は named slot で組み込める。
 * Query / Route / Command を取得する責務は caller 側に保つ。
 * 編集用 Form と Domain Entity の参照を共有・変更しない。
 */
const props = defineProps<{
  plan: TravelPlan
}>()

const statusLabel = computed(() => (
  props.plan.status === TravelPlanStatus.Ready ? '準備完了' : '下書き'
))
</script>

<template>
  <article class="travel-plan-details" aria-labelledby="travel-plan-title">
    <div class="travel-plan-details__heading">
      <span class="eyebrow">CURRENT JOURNEY</span>
      <span class="status-pill">{{ statusLabel }}</span>
    </div>

    <h2 id="travel-plan-title">{{ plan.title }}</h2>
    <p class="travel-plan-details__destination">{{ plan.destination }}</p>

    <dl class="travel-plan-details__dates">
      <div>
        <dt>出発日</dt>
        <dd>{{ plan.startDate }}</dd>
      </div>
      <div>
        <dt>帰着日</dt>
        <dd>{{ plan.endDate }}</dd>
      </div>
    </dl>

    <section class="travel-plan-details__section" aria-labelledby="travel-plan-description-title">
      <h3 id="travel-plan-description-title">旅程の補足説明</h3>
      <p v-if="plan.description" class="travel-plan-details__description">{{ plan.description }}</p>
      <p v-else class="travel-plan-details__empty">まだ説明はありません。</p>
    </section>

    <section class="travel-plan-details__section" aria-labelledby="travel-plan-highlights-title">
      <h3 id="travel-plan-highlights-title">旅のハイライト</h3>
      <ul v-if="plan.highlights.length > 0" class="travel-plan-details__highlights">
        <li v-for="(highlight, index) in plan.highlights" :key="index">{{ highlight }}</li>
      </ul>
      <p v-else class="travel-plan-details__empty">ハイライトはまだありません。</p>
    </section>
    <slot name="visits" />
  </article>
</template>

<style scoped>
.travel-plan-details {
  background: var(--paper);
  border: 1px solid var(--line);
  border-radius: 20px;
  padding: clamp(24px, 5vw, 48px);
}

.travel-plan-details__heading {
  align-items: center;
  display: flex;
  justify-content: space-between;
  gap: 16px;
}

.travel-plan-details h2 {
  font-family: 'Noto Serif JP', serif;
  font-size: clamp(2rem, 5vw, 3.3rem);
  font-weight: 500;
  line-height: 1.3;
  margin: 24px 0 10px;
  overflow-wrap: anywhere;
}

.travel-plan-details__destination {
  color: var(--moss-dark);
  font-size: 1.2rem;
  margin: 0 0 32px;
}

.travel-plan-details__dates {
  border-bottom: 1px solid var(--line);
  border-top: 1px solid var(--line);
  display: grid;
  gap: 24px;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  margin: 0;
  padding: 24px 0;
}

.travel-plan-details dt,
.travel-plan-details h3 {
  color: var(--ink-soft);
  font-size: 0.82rem;
  font-weight: 600;
}

.travel-plan-details dd {
  font-size: 1.05rem;
  margin: 8px 0 0;
}

.travel-plan-details__section {
  margin-top: 32px;
}

.travel-plan-details h3 {
  margin: 0 0 12px;
}

.travel-plan-details__description {
  line-height: 1.9;
  margin: 0;
  white-space: pre-wrap;
}

.travel-plan-details__empty {
  color: var(--ink-soft);
  margin: 0;
}

.travel-plan-details__highlights {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  list-style: none;
  margin: 0;
  padding: 0;
}

.travel-plan-details__highlights li {
  background: var(--cream);
  border: 1px solid var(--line);
  border-radius: 999px;
  padding: 9px 14px;
}

@media (max-width: 560px) {
  .travel-plan-details__dates {
    gap: 20px;
    grid-template-columns: 1fr;
  }
}
</style>
