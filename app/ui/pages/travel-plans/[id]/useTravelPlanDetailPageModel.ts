import { computed } from 'vue'

import type { PlaceId } from '~/contexts/TravelPlanner/kernel/Place/domain/ids/PlaceId'
import { usePlaceListUseCase } from '~/contexts/TravelPlanner/kernel/Place/usecases/usePlaceListUseCase'
import type { TravelPlanId } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/ids/TravelPlanId'
import { useTravelPlanFindUseCase } from '~/contexts/TravelPlanner/kernel/TravelPlan/usecases/useTravelPlanFindUseCase'
import { useTravelPlanVisitAddUseCase } from '~/contexts/TravelPlanner/kernel/TravelPlan/usecases/useTravelPlanVisitAddUseCase'
import { useTravelPlanVisitRemoveUseCase } from '~/contexts/TravelPlanner/kernel/TravelPlan/usecases/useTravelPlanVisitRemoveUseCase'
import { createCommandExecution } from '~/framework/cq-execution/command/createCommandExecution'
import { createQueryExecution } from '~/framework/cq-execution/query/createQueryExecution'
import { LoadingLabel } from '~/ui/support/feedback/LoadingLabel'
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

  // Detail の全取得・Visit 操作を、一つの全画面 LoadingOverlay へ接続する。
  // Plan / Place の取得と Visit Add / Remove を共通の操作不可期間として扱う。
  const isTravelPlanDetailPending = computed(() => (
      planQuery.isPending.value
      || placeQuery.isPending.value
      || visitAddCommand.isPending.value
      || visitRemoveCommand.isPending.value
  ))

  // 操作可否とは独立した表示用 projection。先に一致する Operation の文言を使う。
  const loadingLabel = computed(() => {
    const states = [
      { label: LoadingLabel.TravelPlanVisitAdd, active: visitAddCommand.isPending.value },
      { label: LoadingLabel.TravelPlanVisitRemove, active: visitRemoveCommand.isPending.value },
      { label: LoadingLabel.TravelPlanFetch, active: planQuery.isPending.value },
      { label: LoadingLabel.PlaceFetch, active: placeQuery.isPending.value },
    ]

    return states.find(state => state.active)?.label ?? LoadingLabel.Default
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
  function canRemoveVisit(placeId: PlaceId): boolean {
    return canRemoveVisits.value && visits.value.some(visit => visit.placeId === placeId)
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

  visitAddCommand.watch({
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
  visitRemoveCommand.watch({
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

  async function removeVisit(placeId: PlaceId): Promise<void> {
    if (!canRemoveVisit(placeId)) {
      return
    }

    await visitRemoveCommand.execute(planId, placeId)
  }

  return {
    planQuery,
    placeQuery,

    availablePlacesToAdd,

    isTravelPlanDetailPending,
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
