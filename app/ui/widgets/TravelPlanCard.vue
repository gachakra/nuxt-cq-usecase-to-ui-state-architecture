<script setup lang="ts">
import type { UiError } from '~/framework/error/UiError'
import type { TravelPlanOverview } from '~/contexts/Travel/kernel/TravelPlan/presentation/view-models/TravelPlanOverview'
import { TravelPlanRenameForm } from '~/contexts/Travel/kernel/TravelPlan/presentation/view-models/TravelPlanRenameForm'
import AppButton from '~/ui/components/AppButton.vue'

const props = defineProps<{
  commandError?: UiError
  form: TravelPlanRenameForm
  isSaving: boolean
  plan: TravelPlanOverview
}>()

const emit = defineEmits<{
  save: []
  'update:form': [form: TravelPlanRenameForm]
}>()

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
        <span class="status-pill">{{ plan.statusLabel }}</span>
      </div>

      <h2>{{ plan.title }}</h2>
      <p class="date-range">{{ plan.dateRange }} · {{ plan.durationLabel }}</p>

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
          <AppButton
            type="submit"
            :busy="isSaving"
            :disabled="form.title.trim().length === 0"
          >
            {{ isSaving ? '保存中' : '保存する' }}
          </AppButton>
        </div>
      </form>

      <p
        v-if="commandError"
        class="alert alert--error"
        data-command-error
        role="alert"
        tabindex="-1"
      >
        {{ commandError.message }}
      </p>
    </div>
  </article>
</template>
