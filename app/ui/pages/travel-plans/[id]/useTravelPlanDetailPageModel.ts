import { computed, ref } from 'vue'

import type { TravelPlanVisitId } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/ids/TravelPlanVisitId'
import type { PlaceId } from '~/contexts/TravelPlanner/kernel/Place/domain/ids/PlaceId'
import { usePlaceListUseCase } from '~/contexts/TravelPlanner/kernel/Place/usecases/usePlaceListUseCase'
import type { TravelPlanId } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/ids/TravelPlanId'
import { useTravelPlanFindUseCase } from '~/contexts/TravelPlanner/kernel/TravelPlan/usecases/useTravelPlanFindUseCase'
import { useTravelPlanVisitAddUseCase } from '~/contexts/TravelPlanner/kernel/TravelPlan/usecases/useTravelPlanVisitAddUseCase'
import { useTravelPlanVisitRemoveUseCase } from '~/contexts/TravelPlanner/kernel/TravelPlan/usecases/useTravelPlanVisitRemoveUseCase'
import { createCommandExecution } from '~/framework/cq-execution/command/createCommandExecution'
import { createQueryExecution } from '~/framework/cq-execution/query/createQueryExecution'
import { useLoadingLabel } from '~/ui/support/feedback/useLoadingLabel'
import { Toast } from '~/ui/support/feedback/Toast'

/**
 * Detail Page instance 内の2 Query / 2 Command と領域間同期を所有する。
 * Plan と Place は互いの data や Component mount を待たず同じ setup で構築する。
 * 既存の Detail 専用 key を保ち、他 Page の cache / Form / lifecycle と共有しない。
 * Component-local selection と純粋な表示変換はそれぞれ Component / Context ViewModel に残す。
 */
export function useTravelPlanDetailPageModel(planId: TravelPlanId) {

  /* ===== Dependencies ===== */

  const toast = Toast.use()


  /* ===== Query / Command Executions ===== */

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

  const visitAddCommand = createCommandExecution(useTravelPlanVisitAddUseCase())
  const visitRemoveCommand = createCommandExecution(useTravelPlanVisitRemoveUseCase())


  /* ===== Visit Data / Projection ===== */

  const visits = computed(() =>
      planQuery.data.value?.visits ?? []
  )
  // 登録済み Visit は Find の nested Place が所有する。PlaceList は追加候補だけに使う。
  const availablePlacesToAdd = computed(() => {
    if (!planQuery.hasData.value || !placeQuery.hasData.value || placeQuery.isError.value) {
      return []
    }

    const registeredIds = new Set(visits.value.map(visit => visit.placeId))
    return placeQuery.data.value!.filter(place => !registeredIds.has(place.id))
  })


  /* ===== Detail Activity ===== */

  // 手動の取得と区別し、Visit 操作に続く必須同期まで同じ modal で保護する。
  const isRefreshingAfterVisitChange = ref(false)
  const isVisitChangePending = computed(() => (
      visitAddCommand.isPending.value
      || visitRemoveCommand.isPending.value
      || isRefreshingAfterVisitChange.value
  ))
  const isTravelPlanDetailPending = computed(() => (
      isVisitChangePending.value || planQuery.isPending.value || placeQuery.isPending.value
  ))

  // 操作可否とは独立した表示用 projection。先に一致する Operation の文言を使う。
  const loadingLabel = useLoadingLabel({
    TravelPlanVisitAdd:    [visitAddCommand.isPending],
    TravelPlanVisitRemove: [visitRemoveCommand.isPending],
    TravelPlanFetch:       [planQuery.isPending, isRefreshingAfterVisitChange],
    PlaceFetch:            [placeQuery.isPending],
  })


  /* ===== Operation Availability ===== */

  // 削除は登録済み Find が根拠。追加候補の取得失敗に巻き込まない。
  const canRemoveVisits = computed(() => (
      planQuery.isSuccess.value && !isTravelPlanDetailPending.value
  ))
  const canAddVisits = computed(() =>
      placeQuery.isSuccess.value && canRemoveVisits.value
  )
  const canRetryPlaces = computed(() => (
      placeQuery.isError.value && !isTravelPlanDetailPending.value
  ))

  // 選択中の Place が再取得によって候補から消えた場合の古い ID を拒否する。
  function canAddVisit(placeId: PlaceId | undefined): boolean {
    return canAddVisits.value && availablePlacesToAdd.value.some(place => place.id === placeId)
  }

  // すでに削除された Visit への重複送信を拒否する。
  function canRemoveVisit(visitId: TravelPlanVisitId): boolean {
    return canRemoveVisits.value && visits.value.some(visit => visit.id === visitId)
  }


  /* ===== Synchronization / Reactions ===== */

  async function refreshAfterVisitChange(): Promise<void> {
    isRefreshingAfterVisitChange.value = true
    try {
      // 各 completion の必須同期。手動 refresh の pending guard で捨てない。
      await planQuery.refresh()
    }
    finally {
      isRefreshingAfterVisitChange.value = false
    }
  }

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

  visitAddCommand.watch({
    onSuccess() {
      if (import.meta.client) {
        toast.success('訪問予定に追加しました。')
      }
      void refreshAfterVisitChange()
    },
    onFailure(error) {
      if (import.meta.client) {
        toast.error(error)
      }
    },
  })
  visitRemoveCommand.watch({
    onSuccess() {
      if (import.meta.client) {
        toast.success('訪問予定から削除しました。')
      }
      void refreshAfterVisitChange()
    },
    onFailure(error) {
      if (import.meta.client) {
        toast.error(error)
      }
    },
  })


  /* ===== Actions ===== */

  async function refreshPlan(): Promise<void> {
    // 手動再取得の重複だけを抑止する。
    // Command 成功後の必須 refresh はこの Guard を通さない。
    if (isTravelPlanDetailPending.value) {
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

    return await visitAddCommand.execute(planId, placeId) !== undefined
  }

  async function removeVisit(visitId: TravelPlanVisitId): Promise<void> {
    if (!canRemoveVisit(visitId)) {
      return
    }

    await visitRemoveCommand.execute(planId, visitId)
  }

  return {
    planQuery,
    placeQuery,

    availablePlacesToAdd,

    isTravelPlanDetailPending,
    isVisitChangePending,
    loadingLabel,

    canAddVisits,
    canRetryPlaces,
    canAddVisit,
    canRemoveVisit,

    refreshPlan,
    retryPlaces,
    addVisit,
    removeVisit,
  }
}
