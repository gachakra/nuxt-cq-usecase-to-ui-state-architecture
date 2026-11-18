<script setup lang="ts">
import { computed } from 'vue'

import type { CostEstimateForm } from '~/contexts/TravelPlanner/kernel/CostEstimate/presentation/view-models/CostEstimateForm'
import type { TravelPlanVisitWithPlace } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/TravelPlanVisitWithPlace'
import Button from '~/ui/parts/Button.vue'
import { ButtonVariant } from '~/ui/parts/ButtonVariant'

/**
 * Budget の見積入力欄。Page が所有する Form を新規追加・行内編集・復旧のどれか一箇所で使う。
 * 通信、保存可否、編集対象、編集後の Focus は親が所有する。
 */
const form = defineModel<CostEstimateForm>({ required: true })

const props = defineProps<{
    headingId:              string
    descriptionId?:         string
    editing?:               boolean
    visits:                 readonly TravelPlanVisitWithPlace[]
    hasVisitSnapshot:       boolean
    hasHistoricalSelection: boolean
    canEdit:                boolean
    canSave:                boolean
    hasInput:               boolean
    canCancel:              boolean
}>()

const emit = defineEmits<{
    submit: [event: SubmitEvent]
    cancel: [event: MouseEvent]
}>()

// 取得失敗や候補から消えた選択は、一覧を取り直すまで Form に残す。
const showHistoricalOption = computed(() => props.hasVisitSnapshot && props.hasHistoricalSelection)
const selectedVisitUnavailable = computed(() => (
    form.value.visitId !== ''
    && !props.visits.some(visit => visit.id === form.value.visitId)
    && !(showHistoricalOption.value && form.value.visitId === form.value.originalVisitId)
))
</script>

<template>
  <form class="budget-page__estimate-form"
        :aria-labelledby="headingId"
        :aria-describedby="descriptionId"
        @submit.prevent="emit('submit', $event)">
    <label class="budget-page__field budget-page__field--wide" for="estimate-name">
      見積名（必須）
      <input id="estimate-name"
             v-model="form.name"
             type="text"
             maxlength="120"
             required
             placeholder="例：往復の交通費"
             :disabled="!canEdit">
    </label>
    <label class="budget-page__field" for="estimate-amount">
      金額（円・必須）
      <input id="estimate-amount"
             v-model="form.amount"
             type="text"
             inputmode="numeric"
             pattern="[0-9]+"
             required
             aria-describedby="estimate-amount-help"
             :disabled="!canEdit">
      <span id="estimate-amount-help" class="budget-page__help">0以上の整数で入力</span>
    </label>
    <label class="budget-page__field" for="estimate-visit">
      関連する訪問予定
      <select id="estimate-visit"
              v-model="form.visitId"
              :disabled="!canEdit">
        <option value="">旅行全体</option>
        <option v-if="showHistoricalOption" :value="form.originalVisitId">
          現在の関連を保持（訪問予定は削除済み）
        </option>
        <option v-if="selectedVisitUnavailable" :value="form.visitId" disabled>
          選択した訪問予定を確認できません
        </option>
        <option v-for="visit in visits" :key="visit.id" :value="visit.id">
          {{ visit.place.name }}への訪問予定
        </option>
      </select>
    </label>
    <div class="budget-page__form-actions budget-page__field--wide">
      <Button type="submit" :disabled="!canSave">
        {{ editing ? '変更を保存' : '見積を追加' }}
      </Button>
      <Button v-if="hasInput"
              :disabled="!canCancel"
              :variant="ButtonVariant.Secondary"
              @click="emit('cancel', $event)">
        {{ editing ? '取り消す' : '入力を取り消す' }}
      </Button>
    </div>
  </form>
</template>
