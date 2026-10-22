<script setup lang="ts">
import { computed } from 'vue'

import type { TravelPlan } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/entities/TravelPlan'
import { TravelPlanStatus } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/enums/TravelPlanStatus'
import { TravelPlanRenameForm } from '~/contexts/TravelPlanner/kernel/TravelPlan/presentation/view-models/TravelPlanRenameForm'
import Button from '~/ui/components/Button.vue'

const props = defineProps<{
  form: TravelPlanRenameForm
  isSaving: boolean
  plan: TravelPlan
}>()

const emit = defineEmits<{
  save: []
  'update:form': [form: TravelPlanRenameForm]
}>()

const millisecondsPerDay = 86_400_000
const dateFormatter = new Intl.DateTimeFormat('ja-JP', {
  day: 'numeric',
  month: 'short',
  timeZone: 'UTC',
})

const schedule = computed(() => {

  const start = new Date(`${props.plan.startDate}T00:00:00Z`)
  const end = new Date(`${props.plan.endDate}T00:00:00Z`)
  const days = Math.round(
    (end.getTime() - start.getTime()) / millisecondsPerDay,
  ) + 1

  return {
    dateRange: `${dateFormatter.format(start)} — ${dateFormatter.format(end)}`,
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
    TravelPlanRenameForm.copy(props.form, { title }),
  )
}

function submit(): void {
  if (!props.isSaving) {
    emit('save')
  }
}
</script>

<template>
  <article class="plan-card">
    <div class="plan-card__visual" aria-hidden="true">
      <div class="sun-disc" />
      <div class="mountain mountain--back" />
      <div class="mountain mountain--front" />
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
        <li v-for="highlight in plan.highlights" :key="highlight">
          {{ highlight }}
        </li>
      </ul>

      <form class="rename-form" @submit.prevent="submit">
        <label for="plan-title">プラン名を整える</label>
        <div class="rename-form__controls">
          <input
            id="plan-title"
            :value="form.title"
            maxlength="80"
            autocomplete="off"
            @input="updateTitle"
          >
          <Button
            type="submit"
            :busy="isSaving"
            :disabled="form.title.trim().length === 0"
          >
            {{ isSaving ? '保存中' : '保存する' }}
          </Button>
        </div>
      </form>
    </div>
  </article>
</template>
