import { computed, ref } from 'vue'

import { BudgetEstimateItem } from '~/contexts/TravelPlanner/capabilities/Budgeting/presentation/view-models/BudgetEstimateItem'
import { BudgetLimitForm } from '~/contexts/TravelPlanner/capabilities/Budgeting/presentation/view-models/BudgetLimitForm'
import { useBudgetLimitSetUseCase } from '~/contexts/TravelPlanner/capabilities/Budgeting/usecases/useBudgetLimitSetUseCase'
import { useBudgetOverviewFindUseCase } from '~/contexts/TravelPlanner/capabilities/Budgeting/usecases/useBudgetOverviewFindUseCase'
import type { CostEstimateId } from '~/contexts/TravelPlanner/kernel/CostEstimate/domain/ids/CostEstimateId'
import { CostEstimateForm } from '~/contexts/TravelPlanner/kernel/CostEstimate/presentation/view-models/CostEstimateForm'
import { useCostEstimateCreateUseCase } from '~/contexts/TravelPlanner/kernel/CostEstimate/usecases/useCostEstimateCreateUseCase'
import { useCostEstimateRemoveUseCase } from '~/contexts/TravelPlanner/kernel/CostEstimate/usecases/useCostEstimateRemoveUseCase'
import { useCostEstimateUpdateUseCase } from '~/contexts/TravelPlanner/kernel/CostEstimate/usecases/useCostEstimateUpdateUseCase'
import type { TravelPlanId } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/ids/TravelPlanId'
import { createCommandExecution } from '~/framework/cq-execution/command/createCommandExecution'
import { createQueryExecution } from '~/framework/cq-execution/query/createQueryExecution'
import { Toast } from '~/ui/support/feedback/Toast'

/**
 * Budget Page instance の複合 Query、4 Command、未保存入力と保存後同期を所有する。
 * Query は Plan ID / 画面用途ごとに分離する。上限 Form は未編集なら再取得へ追従し、
 * 見積・上限の編集中の値は他の操作・再取得・取得失敗によって暗黙に破棄しない。
 */
export function useTravelPlanBudgetPageModel(planId: TravelPlanId) {

  /* ===== Dependencies ===== */

  const toast = Toast.use()


  /* ===== Query / Command Executions ===== */

  const budgetOverviewQuery = createQueryExecution(
      `travel-plan:budget:${planId}`,
      useBudgetOverviewFindUseCase(),
      () => planId,
      { initial: 'server' },
  )
  const estimateCreateCommand = createCommandExecution(useCostEstimateCreateUseCase())
  const estimateUpdateCommand = createCommandExecution(useCostEstimateUpdateUseCase())
  const estimateRemoveCommand = createCommandExecution(useCostEstimateRemoveUseCase())
  const budgetLimitSetCommand = createCommandExecution(useBudgetLimitSetUseCase())


  /* ===== Form / Derived State ===== */

  const estimateForm = ref(CostEstimateForm.new())
  const editingEstimateId = ref<CostEstimateId>()
  const removeTargetId = ref<CostEstimateId>()
  const limitForm = ref<BudgetLimitForm>()
  // 最後に Form へ実際に採用した raw 文字列。dirty 中に受信しただけの Query 値では進めない。
  let appliedLimitAmount: string | undefined

  const overview = computed(() => budgetOverviewQuery.data.value)
  const estimateItems = computed(() => {
    const data = overview.value
    return data === undefined
        ? []
        : data.estimates.map(estimate => BudgetEstimateItem.fromEstimate(estimate, data))
  })
  const visits = computed(() => overview.value?.plan.visits ?? [])
  const hasHistoricalSelection = computed(() => (
      estimateForm.value.originalVisitId !== undefined
      && !visits.value.some(visit => visit.id === estimateForm.value.originalVisitId)
  ))
  const editingEstimateOutsideList = computed(() => (
      editingEstimateId.value !== undefined
      && !estimateItems.value.some(estimate => estimate.id === editingEstimateId.value)
  ))
  const editingEstimateMissing = computed(() => (
      budgetOverviewQuery.isSuccess.value && editingEstimateOutsideList.value
  ))


  /* ===== Budget Activity ===== */

  // 同じ Query でも、変更後の必須同期だけは Header まで操作を止める。
  const isRefreshingAfterBudgetChange = ref(false)
  const isBudgetChangePending = computed(() => (
      estimateCreateCommand.isPending.value
      || estimateUpdateCommand.isPending.value
      || estimateRemoveCommand.isPending.value
      || budgetLimitSetCommand.isPending.value
      || isRefreshingAfterBudgetChange.value
  ))
  const isBudgetPending = computed(() => isBudgetChangePending.value || budgetOverviewQuery.isPending.value)
  const budgetLoadingLabel = computed(() => {
    if (estimateCreateCommand.isPending.value || estimateUpdateCommand.isPending.value) {
      return '見積を保存しています…'
    }
    if (estimateRemoveCommand.isPending.value) {
      return '見積を削除しています…'
    }
    if (budgetLimitSetCommand.isPending.value) {
      return '予算上限を保存しています…'
    }
    return '見積・予算を読み込んでいます…'
  })


  /* ===== Operation Availability ===== */

  const canRefresh = computed(() => !isBudgetPending.value)
  const canEdit = computed(() => budgetOverviewQuery.isSuccess.value && !isBudgetPending.value)
  const hasEstimateInput = computed(() => (
      editingEstimateId.value !== undefined
      || estimateForm.value.name !== ''
      || estimateForm.value.amount !== ''
      || estimateForm.value.visitId !== ''
  ))
  const canCancelEstimate = computed(() => !isBudgetPending.value && hasEstimateInput.value)
  const canSaveEstimate = computed(() => (
      canEdit.value
      && !editingEstimateMissing.value
      && CostEstimateForm.isValid(estimateForm.value)
      && (
          estimateForm.value.visitId === ''
          || estimateForm.value.visitId === estimateForm.value.originalVisitId
          || visits.value.some(visit => visit.id === estimateForm.value.visitId)
      )
  ))
  const canSaveLimit = computed(() => (
      canEdit.value && limitForm.value !== undefined && BudgetLimitForm.isValid(limitForm.value)
  ))

  function canStartEdit(id: CostEstimateId): boolean {
    return canEdit.value && !hasEstimateInput.value
        && overview.value!.estimates.some(estimate => estimate.id === id)
  }

  function canRemove(id: CostEstimateId): boolean {
    return canEdit.value && editingEstimateId.value !== id
        && overview.value!.estimates.some(estimate => estimate.id === id)
  }


  /* ===== Synchronization / Reactions ===== */

  function resetEstimate(): void {
    estimateForm.value = CostEstimateForm.new()
    editingEstimateId.value = undefined
  }

  function applyLimitForm(form: BudgetLimitForm): void {
    limitForm.value = form
    appliedLimitAmount = form.amount
  }


  async function refreshAfterBudgetChange(): Promise<void> {
    isRefreshingAfterBudgetChange.value = true
    try {
      // 各 invocation の必須同期。手動 refresh の pending guard を通さない。
      await budgetOverviewQuery.refresh()
    }
    finally {
      isRefreshingAfterBudgetChange.value = false
    }
  }

  budgetOverviewQuery.watch({
    onDataUpdated(data) {
      // SSR / hydration も同じ同期。採用値へ戻した入力は未編集とみなし、次の取得成功で追従する。
      if (limitForm.value === undefined || limitForm.value.amount === appliedLimitAmount) {
        applyLimitForm(BudgetLimitForm.fromSetting(data.setting))
      }
    },
    onFailure(error) {
      if (import.meta.client) {
        toast.error(error)
      }
    },
  })
  estimateCreateCommand.watch({
    onSuccess() {
      resetEstimate()
      if (import.meta.client) {
        toast.success('見積を追加しました。')
      }
      void refreshAfterBudgetChange()
    },
    onFailure(error) {
      if (import.meta.client) {
        toast.error(error)
      }
    },
  })
  estimateUpdateCommand.watch({
    onSuccess() {
      resetEstimate()
      if (import.meta.client) {
        toast.success('見積を更新しました。')
      }
      void refreshAfterBudgetChange()
    },
    onFailure(error) {
      if (import.meta.client) {
        toast.error(error)
      }
    },
  })
  estimateRemoveCommand.watch({
    onSuccess() {
      removeTargetId.value = undefined
      if (import.meta.client) {
        toast.success('見積を削除しました。')
      }
      void refreshAfterBudgetChange()
    },
    onFailure(error) {
      if (import.meta.client) {
        toast.error(error)
      }
    },
  })
  budgetLimitSetCommand.watch({
    onSuccess(setting) {
      applyLimitForm(BudgetLimitForm.fromSetting(setting))
      if (import.meta.client) {
        toast.success(setting.limit === undefined ? '予算上限を解除しました。' : '予算上限を保存しました。')
      }
      void refreshAfterBudgetChange()
    },
    onFailure(error) {
      if (import.meta.client) {
        toast.error(error)
      }
    },
  })


  /* ===== Actions ===== */

  async function refreshOverview(): Promise<void> {
    if (!canRefresh.value) {
      return
    }
    await budgetOverviewQuery.refresh()
  }

  function startEdit(id: CostEstimateId): void {
    if (!canStartEdit(id)) {
      return
    }
    const estimate = overview.value!.estimates.find(estimate => estimate.id === id)!
    estimateForm.value = CostEstimateForm.fromEstimate(estimate)
    editingEstimateId.value = id
    removeTargetId.value = undefined
  }

  function cancelEstimate(): void {
    if (!canCancelEstimate.value) {
      return
    }
    resetEstimate()
  }

  async function saveEstimate(): Promise<void> {
    if (!canSaveEstimate.value) {
      return
    }
    if (editingEstimateId.value === undefined) {
      await estimateCreateCommand.execute(CostEstimateForm.toInput(estimateForm.value, planId))
    }
    else {
      await estimateUpdateCommand.execute(editingEstimateId.value, CostEstimateForm.toChanges(estimateForm.value))
    }
  }

  function requestRemove(id: CostEstimateId): void {
    if (!canRemove(id)) {
      return
    }
    removeTargetId.value = id
  }

  function cancelRemove(): void {
    if (isBudgetPending.value) {
      return
    }
    removeTargetId.value = undefined
  }

  async function removeEstimate(id: CostEstimateId): Promise<void> {
    if (!canRemove(id) || removeTargetId.value !== id) {
      return
    }
    await estimateRemoveCommand.execute(id)
  }

  async function saveLimit(): Promise<void> {
    if (!canSaveLimit.value) {
      return
    }
    await budgetLimitSetCommand.execute(planId, BudgetLimitForm.toLimit(limitForm.value!))
  }

  return {
    budgetOverviewQuery,
    // DOM を所有する Page が、更新・削除 completion に対する focus reaction を登録する。
    estimateUpdateCommand,
    estimateRemoveCommand,
    overview,
    estimateItems,
    visits,
    estimateForm,
    editingEstimateId,
    editingEstimateOutsideList,
    editingEstimateMissing,
    hasHistoricalSelection,
    hasEstimateInput,
    removeTargetId,
    limitForm,
    isBudgetPending,
    isBudgetChangePending,
    budgetLoadingLabel,
    canRefresh,
    canEdit,
    canSaveEstimate,
    canCancelEstimate,
    canSaveLimit,
    canStartEdit,
    canRemove,
    refreshOverview,
    startEdit,
    cancelEstimate,
    saveEstimate,
    requestRemove,
    cancelRemove,
    removeEstimate,
    saveLimit,
  }
}
