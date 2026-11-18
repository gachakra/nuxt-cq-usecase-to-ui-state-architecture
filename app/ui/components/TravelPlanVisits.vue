<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import type { TravelPlanVisitWithPlace } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/TravelPlanVisitWithPlace'
import { Region } from '~/contexts/TravelPlanner/kernel/Place/domain/entities/Region'
import type { Place } from '~/contexts/TravelPlanner/kernel/Place/domain/entities/Place'
import type { TravelPlanVisitId } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/ids/TravelPlanVisitId'
import type { PlaceId } from '~/contexts/TravelPlanner/kernel/Place/domain/ids/PlaceId'
import Button from '~/ui/parts/Button.vue'
import { ButtonVariant } from '~/ui/parts/ButtonVariant'
import RemoveItemButton from '~/ui/parts/RemoveItemButton.vue'
import { isKeyboardClick } from '~/ui/support/interaction/isKeyboardClick'
import { useKeyboardRetryFocus } from '~/ui/support/interaction/useKeyboardRetryFocus'


/* ===== Types / Inputs ===== */

interface VisitRemovalFocusIntent {

  readonly trigger: HTMLElement

  readonly visitId: TravelPlanVisitId

  readonly nextIds: readonly TravelPlanVisitId[]

  readonly previousIds: readonly TravelPlanVisitId[]
}

/**
 * Detail Page の訪問予定領域。表示用 data / availability / Action は親が所有する。
 * selectionとKeyboard操作のFocus意図をinstance-localに保持し、Query / Command / Toastは構築しない。
 * 追加成功時の選択解除はその Action の結果に従い、失敗時は選択を維持する。
 */
const props = withDefaults(defineProps<{
    visits:          readonly TravelPlanVisitWithPlace[] | undefined
    availablePlaces: readonly Place[]
    hasPlaceError:   boolean
    hasPlanError:    boolean
    isPending:       boolean
    interactionReleased: boolean
    ownsReleasedModalFocus: () => boolean
    canAddVisits:    boolean
    canRetryPlaces:  boolean
    canAddVisit:     (placeId: PlaceId | undefined) => boolean
    canRemoveVisit:  (visitId: TravelPlanVisitId) => boolean
    addVisit:        (placeId: PlaceId) => Promise<boolean>
    removeVisit:     (visitId: TravelPlanVisitId) => Promise<void>
    retryPlaces:     () => Promise<void>
    headingLevel?:   'h2' | 'h3'
}>(), { headingLevel: 'h3' })

const emit = defineEmits<{ requestPlanRecoveryFocus: [] }>()


/* ===== Selection / Projection ===== */

const selectedPlaceId = ref('')

const selectedPlace = computed(() => props.availablePlaces
    .find(place => place.id === selectedPlaceId.value))


/* ===== Focus Continuation ===== */

const visitsSection = ref<HTMLElement>()
const visitList = ref<HTMLElement>()
const visitHeading = ref<HTMLElement>()
const visitSelect = ref<HTMLSelectElement>()
const placesFailure = ref<HTMLElement>()
const retryWithFocus = useKeyboardRetryFocus(() => props)
// Query / Commandのstateではなく、利用者が継続したい削除操作の起点と行順だけを保持する。
let removalFocusIntent: VisitRemovalFocusIntent | undefined

/**
 * Commandのvoid戻り値で成否を推測せず、親のFind結果と全Pending解除を待つ。
 * Overlayのnative close通知で操作解除を確認し、さらにDOM同期後のFocusから判断する。
 */
async function synchronizeRemovalFocus(): Promise<void> {

  const intent = removalFocusIntent
  if (!intent || props.isPending || !props.interactionReleased) {
    return
  }

  await nextTick()
  if (removalFocusIntent !== intent) {
    return
  }
  if (!visitsSection.value?.isConnected) {
    removalFocusIntent = undefined
    return
  }
  // 同じ削除に続くFindやOverlayのDOM同期が後からPendingになっても、意図を捨てない。
  if (props.isPending
      || !props.interactionReleased
      || visitsSection.value.closest('[inert]')) {
    return
  }
  removalFocusIntent = undefined
  // 解放後も自Overlayの閉じたDialogに残るFocusは、利用者による別Controlへの移動ではない。
  if (document.activeElement !== intent.trigger
      && document.activeElement !== document.body
      && !props.ownsReleasedModalFocus()) {
    return
  }
  if (props.hasPlanError) {
    // Findの復旧は候補PlaceのRetryと別。Pageが既存Plan RefreshへのFocusを所有する。
    emit('requestPlanRecoveryFocus')
    return
  }
  if (props.visits?.some(visit => visit.id === intent.visitId)) {
    // 削除失敗では行とtriggerが残る。既存OverlayのFocus復帰を上書きしない。
    return
  }

  for (const id of [...intent.nextIds, ...intent.previousIds]) {
    const index = props.visits?.findIndex(visit => visit.id === id) ?? -1
    const button = visitList.value?.children[index]
        ?.querySelector<HTMLButtonElement>('.remove-item-button:not(:disabled)')
    if (button && props.canRemoveVisit(id)) {
      button.focus({ preventScroll: true })
      return
    }
  }

  if (props.visits?.length === 0
      && props.canAddVisits
      && props.availablePlaces.length > 0
      && visitSelect.value
      && !visitSelect.value.closest('fieldset[disabled]')) {
    visitSelect.value.focus({ preventScroll: true })
  }
  else if (props.hasPlaceError && props.canRetryPlaces) {
    placesFailure.value?.querySelector<HTMLButtonElement>('button:not(:disabled)')
        ?.focus({ preventScroll: true })
  }
  else {
    // 成功0件の候補は選択不能。無関係なPlan Refreshに送らず、同じ領域の見出しへ戻す。
    visitHeading.value?.focus({ preventScroll: true })
  }
}


/* ===== Synchronization ===== */

watch(() => [props.isPending, props.interactionReleased, props.visits, props.hasPlanError], () => {
  void synchronizeRemovalFocus()
}, { flush: 'post' })

onBeforeUnmount(() => {
  removalFocusIntent = undefined
})


/* ===== Actions ===== */

async function removeRegisteredVisit(visitId: TravelPlanVisitId, event: MouseEvent): Promise<void> {

  if (!props.canRemoveVisit(visitId)) {
    return
  }

  const trigger = event.currentTarget
  removalFocusIntent = undefined
  if (import.meta.client
      && isKeyboardClick(event)
      && trigger instanceof HTMLElement
      && document.activeElement === trigger) {
    const ids = props.visits?.map(visit => visit.id) ?? []
    const index = ids.indexOf(visitId)
    removalFocusIntent = {
        trigger,
        visitId,
        nextIds:     ids.slice(index + 1),
        previousIds: ids.slice(0, index).reverse(),
    }
  }

  await props.removeVisit(visitId)
  // 即時failure / guardでPendingがDOMに現れなかった場合も、残るtriggerを維持する。
  await synchronizeRemovalFocus()
}

async function retryAvailablePlaces(event: MouseEvent): Promise<void> {

  if (!props.canRetryPlaces) {
    return
  }

  await retryWithFocus(event, props.retryPlaces, () => {
    const select = visitSelect.value
    if (props.hasPlaceError) {
      if (props.canRetryPlaces) {
        placesFailure.value?.querySelector<HTMLButtonElement>('button:not([disabled])')?.focus()
      }
    }
    else if (props.canAddVisits
        && props.availablePlaces.length > 0
        && select
        && !select.disabled
        && !select.closest('fieldset[disabled]')) {
      select.focus()
    }
    else {
      visitHeading.value?.focus()
    }
  })
}

async function addSelectedVisit(): Promise<void> {

  const place = selectedPlace.value
  if (!place || !props.canAddVisit(place.id)) {
    return
  }

  if (await props.addVisit(place.id)) {
    selectedPlaceId.value = ''
  }
}
</script>

<template>
  <section
      ref="visitsSection"
      class="plan-visits"
      aria-labelledby="visit-title"
  >
    <header class="plan-visits__heading">
      <component
          :is="headingLevel"
          ref="visitHeading"
          id="visit-title"
          tabindex="-1"
      >
        訪問予定の場所
      </component>
    </header>

    <div v-if="hasPlaceError"
         ref="placesFailure"
         class="message message--error"
         role="alert"
    >
      <span>追加候補の場所を読み込めませんでした。</span>
      <Button
          :disabled="!canRetryPlaces"
          @click="retryAvailablePlaces($event)"
      >
        場所をもう一度読み込む
      </Button>
    </div>

    <template v-if="visits">
      <p v-if="visits.length === 0"
         class="plan-visits__empty"
      >
        訪問予定はまだありません。
      </p>
      <ul v-else
          ref="visitList"
          class="plan-visits__list"
          aria-label="訪問予定"
      >
        <li v-for="visit in visits"
            :key="visit.id"
        >
          <div class="plan-visits__place">
            <strong>{{ visit.place.name }}</strong>
            <span>{{ Region.nameOf(visit.place.regionId) }}・{{ visit.place.locality }}</span>
          </div>
          <RemoveItemButton
              :label="`${visit.place.name}を訪問予定から削除`"
              :disabled="!canRemoveVisit(visit.id)"
              @click="removeRegisteredVisit(visit.id, $event)"
          />
        </li>
      </ul>
    </template>

    <form class="visit-form"
          @submit.prevent="addSelectedVisit"
    >
      <fieldset :disabled="!canAddVisits">
        <label for="visit-place">訪問予定に追加する場所</label>
        <select
            id="visit-place"
            ref="visitSelect"
            v-model="selectedPlaceId"
            required
            aria-describedby="visit-add-help"
        >
          <option value="" disabled>場所を選択してください</option>
          <option
              v-for="place in availablePlaces"
              :key="place.id"
              :value="place.id"
          >
            {{ place.name }}（{{ Region.nameOf(place.regionId) }}・{{ place.locality }}）
          </option>
        </select>
        <p id="visit-add-help" class="plan-visits__help">追加・削除は、訪問予定にすぐ反映されます。</p>
        <p v-if="canAddVisits && availablePlaces.length === 0">追加できる場所はありません。</p>
        <Button
            type="submit"
            :variant="ButtonVariant.Primary"
            :disabled="!canAddVisit(selectedPlace?.id)"
        >
          訪問予定に追加
        </Button>
      </fieldset>
    </form>
  </section>
</template>

<style scoped>
.plan-visits {
  border-top: 1px solid var(--line);
  margin-top: 32px;
  padding-top: 24px;
}

.plan-visits__heading {
  align-items: baseline;
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  justify-content: space-between;
  margin-bottom: 20px;
}

.plan-visits__heading h2,
.plan-visits__heading h3 {
  color: var(--ink);
  font-size: 1.125rem;
  font-weight: 700;
  margin: 0;
}

#visit-title:focus-visible {
  outline: 2px solid var(--moss);
  outline-offset: 4px;
}

.plan-visits__list {
  display: grid;
  gap: 16px;
  list-style: none;
  padding: 0;
}

.plan-visits__list li {
  align-items: center;
  background: var(--paper-deep);
  border-radius: 12px;
  display: flex;
  gap: 12px;
  justify-content: space-between;
  overflow-wrap: anywhere;
  padding: 16px;
}

.plan-visits__place {
  display: grid;
  gap: 4px;
  min-width: 0;
}

.plan-visits__list span,
.plan-visits__help { color: var(--ink-soft); }

.plan-visits__help {
  font-size: 0.85rem;
  margin: 0;
}

.visit-form { margin: 24px 0; }

.visit-form fieldset {
  border: 0;
  display: grid;
  gap: 16px;
  min-width: 0;
  padding: 0;
}

.visit-form select {
  background: var(--paper);
  border: 1px solid var(--line);
  border-radius: 8px;
  font: inherit;
  min-width: 0;
  padding: 12px;
  width: 100%;
}
</style>
