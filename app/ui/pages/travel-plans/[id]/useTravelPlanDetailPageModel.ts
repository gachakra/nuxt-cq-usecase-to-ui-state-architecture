import { computed } from 'vue'

import type { PlaceId } from '~/contexts/TravelPlanner/kernel/Place/domain/ids/PlaceId'
import { usePlaceListUseCase } from '~/contexts/TravelPlanner/kernel/Place/usecases/usePlaceListUseCase'
import type { TravelPlanId } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/ids/TravelPlanId'
import { useTravelPlanFindUseCase } from '~/contexts/TravelPlanner/kernel/TravelPlan/usecases/useTravelPlanFindUseCase'
import { useTravelPlanVisitAddUseCase } from '~/contexts/TravelPlanner/kernel/TravelPlan/usecases/useTravelPlanVisitAddUseCase'
import { useTravelPlanVisitRemoveUseCase } from '~/contexts/TravelPlanner/kernel/TravelPlan/usecases/useTravelPlanVisitRemoveUseCase'
import { createCommandExecution } from '~/framework/cq-execution/command/createCommandExecution'
import { createQueryExecution } from '~/framework/cq-execution/query/createQueryExecution'
import { Toast } from '~/ui/feedback/Toast'

/**
 * Detail Page instance 内の2 Query / 2 Command と領域間同期を所有する。
 * Plan と Place は互いの data や Component mount を待たず同じ setup で構築する。
 * 既存の Detail 専用 key を保ち、他 Page の cache / Form / lifecycle と共有しない。
 * Component-local selection と純粋な表示変換はそれぞれ Component / Context ViewModel に残す。
 */
export function useTravelPlanDetailPageModel(planId: TravelPlanId) {

  /* ===== Dependencies ===== */

  const toast = Toast.use()


  /* ===== Command / Query Executions ===== */

  const planQuery = createQueryExecution(
    `travel-plan:detail:${planId}`,
    useTravelPlanFindUseCase(),
    () => planId,
    { initial: 'server' },
  )
  const placeQuery = createQueryExecution(
    `travel-plan:detail:places:${planId}`,
    usePlaceListUseCase(),
    () => undefined,
    { initial: 'server' },
  )
  const addVisitCommand = createCommandExecution(useTravelPlanVisitAddUseCase())
  const removeVisitCommand = createCommandExecution(useTravelPlanVisitRemoveUseCase())


  /* ===== View / Derived State ===== */

  const visits = computed(() => planQuery.data.value?.visits ?? [])
  const placesById = computed(() => new Map(placeQuery.data.value
    ?.map(place => [place.id, place])))
  const hasUnknownPlace = computed(() => (
    planQuery.hasData.value
    && placeQuery.hasData.value
    && visits.value.some(visit => !placesById.value.has(visit.placeId))
  ))
  const hasPlaceError = computed(() => placeQuery.isError.value)
  const canDisplayVisits = computed(() => (
    planQuery.hasData.value
    && placeQuery.hasData.value
    && !hasPlaceError.value
    && !hasUnknownPlace.value
  ))
  const visitPlaces = computed(() => visits.value
    .map(visit => placesById.value.get(visit.placeId))
    .filter(place => place !== undefined))
  const availablePlaces = computed(() => canDisplayVisits.value
    ? placeQuery.data.value!
      .filter(place => !visits.value.some(visit => visit.placeId === place.id))
    : [])

  const isPlanPending = computed(() => planQuery.isPending.value)
  const isPlanReady = computed(() => planQuery.isSuccess.value)
  const isAdding = computed(() => addVisitCommand.isPending.value)
  const isVisitsPending = computed(() => (
    placeQuery.isPending.value
    || isAdding.value
    || removeVisitCommand.isPending.value
  ))
  const isVisitsLoading = computed(() => (
    (isPlanPending.value || placeQuery.isPending.value)
    && (!planQuery.hasData.value || !placeQuery.hasData.value)
  ))

  const canRefreshPlan = computed(() => !isPlanPending.value)
  const canEditVisits = computed(() => (
    isPlanReady.value
    && placeQuery.isSuccess.value
    && !isVisitsPending.value
    && !hasUnknownPlace.value
  ))
  // Place の局所回復は Plan の成功を前提にせず、Plan Retry と独立して利用できる。
  const canRetryPlaces = computed(() => (
    !isVisitsPending.value
    && (hasPlaceError.value || hasUnknownPlace.value)
  ))

  function canAddVisit(placeId: PlaceId | undefined): boolean {
    return canEditVisits.value && availablePlaces.value.some(place => place.id === placeId)
  }

  function canRemoveVisit(placeId: PlaceId): boolean {
    return canEditVisits.value && visits.value.some(visit => visit.placeId === placeId)
  }


  /* ===== Synchronization / Reactions ===== */

  planQuery.watch({
    onFailure(error) {
      if (import.meta.client) {
        toast.error(error)
      }
    },
  })
  placeQuery.watch({
    onFailure(error) {
      if (import.meta.client) {
        toast.error(error)
      }
    },
  })
  addVisitCommand.watch({
    onSuccess() {
      if (import.meta.client) {
        toast.success('訪問予定に追加しました。')
      }
      // 各 completion の必須同期。手動 refresh の pending guard で捨てない。
      void planQuery.refresh()
    },
    onFailure(error) {
      if (import.meta.client) {
        toast.error(error)
      }
    },
  })
  removeVisitCommand.watch({
    onSuccess() {
      if (import.meta.client) {
        toast.success('訪問予定から削除しました。')
      }
      void planQuery.refresh()
    },
    onFailure(error) {
      if (import.meta.client) {
        toast.error(error)
      }
    },
  })


  /* ===== Actions ===== */

  async function refreshPlan(): Promise<void> {
    if (!canRefreshPlan.value) {
      return
    }
    await planQuery.refresh()
  }

  async function retryPlaces(): Promise<void> {
    if (!canRetryPlaces.value) {
      return
    }
    await placeQuery.refresh()
  }

  /**
   * 選択解除に必要な、この Action 自身の結果だけを Component へ返す。
   * この UseCase の成功 Output は Visit なので undefined は failure / 未実行と区別できる。
   * Toast / 必須 refresh は戻り値を利用する UI と独立して completion watcher が実行する。
   */
  async function addVisit(placeId: PlaceId): Promise<boolean> {
    if (!canAddVisit(placeId)) {
      return false
    }
    return await addVisitCommand.execute(planId, placeId) !== undefined
  }

  async function removeVisit(placeId: PlaceId): Promise<void> {
    if (!canRemoveVisit(placeId)) {
      return
    }
    await removeVisitCommand.execute(planId, placeId)
  }

  return {
    planQuery,
    placeQuery,
    visitPlaces,
    availablePlaces,
    hasPlaceError,
    hasUnknownPlace,
    canDisplayVisits,
    isPlanPending,
    isPlanReady,
    isVisitsPending,
    isVisitsLoading,
    isAdding,
    canRefreshPlan,
    canEditVisits,
    canRetryPlaces,
    canAddVisit,
    canRemoveVisit,
    refreshPlan,
    retryPlaces,
    addVisit,
    removeVisit,
  }
}
