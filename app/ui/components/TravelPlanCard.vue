<script setup lang="ts">
import { computed } from 'vue'

import type { TravelPlan } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/entities/TravelPlan'
import { TravelPlanStatus } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/enums/TravelPlanStatus'
import { TravelPlanRenameForm } from '~/contexts/TravelPlanner/kernel/TravelPlan/presentation/view-models/TravelPlanRenameForm'
import { DateTimes } from '~/support/DateTime/DateTimes'
import Button from '~/ui/parts/Button.vue'
import { UtcMonthDayFormatter } from '~/ui/support/formatters/UtcMonthDayFormatter'

const props = defineProps<{
    form: TravelPlanRenameForm
    isSaving: boolean
    canEditTitle: boolean
    canSaveTitle: boolean
    plan: TravelPlan
}>()

const emit = defineEmits<{
    save: []
    'update:form': [form: TravelPlanRenameForm]
}>()

const schedule = computed(() => {

  const start = DateTimes.parseYmdAsUtcDate(props.plan.startDate)
  const end = DateTimes.parseYmdAsUtcDate(props.plan.endDate)
  const days = DateTimes.differenceInUtcCalendarDays(start, end) + 1

  return {
      dateRange:     `${UtcMonthDayFormatter.format(start)} — ${UtcMonthDayFormatter.format(end)}`,
      durationLabel: `${days}日間`,
  }
})

const statusLabel = computed(() => (
    props.plan.status === TravelPlanStatus.Ready
        ? '準備完了'
        : '下書き'
))

function updateTitle(event: Event): void {
  const title = (event.target as HTMLInputElement).value

  emit(
      'update:form',
      TravelPlanRenameForm.copy(props.form, title),
  )
}

function submit(): void {
  if (!props.canSaveTitle) {
    return
  }
  emit('save')
}
</script>

<template>
  <article class="plan-card">
    <div class="plan-card__visual" aria-hidden="true">
      <div class="sun-disc"/>
      <div class="mountain mountain--back"/>
      <div class="mountain mountain--front"/>
      <span class="destination-stamp">{{ plan.destination }}</span>
    </div>

    <div class="plan-card__content">
      <div class="eyebrow-row">
        <span class="eyebrow">Current plan</span>
        <span class="status-pill">{{ statusLabel }}</span>
      </div>

      <h2>{{ plan.title }}</h2>
      <p class="date-range">{{ schedule.dateRange }} · {{ schedule.durationLabel }}</p>

      <ul class="highlight-list" aria-label="旅のハイライト">
        <li v-for="highlight in plan.highlights"
            :key="highlight"
        >
          {{ highlight }}
        </li>
      </ul>

      <form class="rename-form" @submit.prevent="submit">
        <label for="plan-title">プラン名を整える</label>
        <div class="rename-form__controls">
          <input id="plan-title"
                 :value="form.title"
                 :disabled="!canEditTitle"
                 maxlength="80"
                 autocomplete="off"
                 @input="updateTitle"
          >
          <Button
              type="submit"
              :busy="isSaving"
              :disabled="!canSaveTitle"
          >
            {{ isSaving ? '保存中' : '保存する' }}
          </Button>
        </div>
      </form>
    </div>
  </article>
</template>
