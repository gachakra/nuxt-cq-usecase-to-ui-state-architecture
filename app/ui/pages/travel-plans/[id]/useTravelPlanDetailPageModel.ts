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

  const visits = computed(() => planQuery.data.value?.visits ?? [])

  const placesById = computed(() => new Map(
    placeQuery.data.value?.map(place => [place.id, place]),
  ))

  const visitPlaces = computed(() => visits.value
    .map(visit => placesById.value.get(visit.placeId))
    .filter(place => place !== undefined))


  /* ===== Visit Display Availability ===== */

  // 保存済み Visit に対応する Place が欠落しても、空一覧として扱わない。
  // 欠落を利用者に明示し、Place の再取得を促すため。
  const hasUnknownPlace = computed(() => (
    planQuery.hasData.value
    && placeQuery.hasData.value
    && visits.value.some(visit => !placesById.value.has(visit.placeId))
  ))

  // Loading は Pending だけで表す。こちらは「0件と表示してよいか」の判断。
  // 再取得中も既存データを表示し、未取得や Place 失敗を空一覧と誤認させない。
  const canDisplayVisits = computed(() => (
    planQuery.hasData.value
    && placeQuery.hasData.value
    && !placeQuery.isError.value
    && !hasUnknownPlace.value
  ))

  const availablePlaces = computed(() => canDisplayVisits.value
    ? placeQuery.data.value!
      .filter(place => !visits.value.some(visit => visit.placeId === place.id))
    : [])


  /* ===== Detail Activity ===== */

  // Detail Container 全体を唯一の LoadingOverlay で覆う。
  // Plan / Place の取得と Visit Add / Remove を共通の操作不可期間として扱う。
  const isTravelPlanDetailPending = computed(() => (
    planQuery.isPending.value
    || placeQuery.isPending.value
    || visitAddCommand.isPending.value
    || visitRemoveCommand.isPending.value
  ))


  /* ===== Operation Availability ===== */

  // データを表示できても、取得の失敗・再取得・Command 進行中は編集を許可しない。
  // Overlay は UI の入力抑止なので、Action 自身の実行条件も維持する。
  const canEditVisits = computed(() => (
    planQuery.isSuccess.value
    && placeQuery.isSuccess.value
    && !isTravelPlanDetailPending.value
    && !hasUnknownPlace.value
  ))

  // Plan 自体が失敗していても、Place のみを再取得して回復できる。
  // ただし Detail 内の他の Operation と同時には開始しない。
  const canRetryPlaces = computed(() => (
    !isTravelPlanDetailPending.value
    && (placeQuery.isError.value || hasUnknownPlace.value)
  ))

  // 選択中の Place が再取得によって候補から消えた場合の古い ID を拒否する。
  function canAddVisit(placeId: PlaceId | undefined): boolean {
    return canEditVisits.value && availablePlaces.value.some(place => place.id === placeId)
  }

  // すでに削除された Visit への重複送信を拒否する。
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

    visitPlaces,
    availablePlaces,
    hasUnknownPlace,
    canDisplayVisits,

    isTravelPlanDetailPending,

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
