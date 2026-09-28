<script setup lang="ts">
import { useHead } from '#imports'

import AppButton from '~/ui/components/AppButton.vue'
import { AppButtonVariant } from '~/ui/components/AppButtonVariant'
import {
  PageMessageSource,
  PageMessageType,
  useIndexPageModel,
} from '~/ui/pages/useIndexPageModel'
import TravelPlanCard from '~/ui/widgets/TravelPlanCard.vue'

useHead({
  title: 'Michi — Travel plan prototype',
  meta: [
    {
      name: 'description',
      content: 'Nuxt 4 CQ-separated travel planner architecture prototype.',
    },
  ],
})

const model = useIndexPageModel()
</script>

<template>
  <div class="page">
    <section class="hero">
      <div class="hero__copy">
        <p class="kicker">PLAN LESS. FEEL MORE.</p>
        <h1>旅の輪郭を、<br><em>ゆっくり描く。</em></h1>
        <p class="hero__lead">
          まだ名前のない旅を、ひとつずつ形にするための小さなプロトタイプ。
          いまは旅行プランを題材に、CQ と UI state の境界を検証しています。
        </p>
      </div>

      <aside class="architecture-note">
        <span>01</span>
        <p>UseCase は命令的<br>Execution は reactive<br>UI は宣言的</p>
      </aside>
    </section>

    <section class="workspace" aria-labelledby="workspace-title">
      <div class="section-heading">
        <div>
          <p class="kicker">YOUR NEXT JOURNEY</p>
          <h2 id="workspace-title">次の旅</h2>
        </div>
        <button class="text-button" type="button" @click="model.query.refresh">
          最新の状態を読む
          <span aria-hidden="true">↗</span>
        </button>
      </div>

      <div
        v-if="model.message.value"
        :class="[
          'message',
          `message--${model.message.value.type}`,
        ]"
        data-message
        :role="model.message.value.type === PageMessageType.Error
          ? 'alert'
          : 'status'"
        :tabindex="model.message.value.type === PageMessageType.Error
          ? -1
          : undefined"
      >
        <span
          v-if="model.message.value.type === PageMessageType.Success"
          class="message__icon"
          aria-hidden="true"
        >
          ✓
        </span>
        <span>{{ model.message.value.text }}</span>
        <AppButton
          v-if="model.message.value.type === PageMessageType.Error
            && model.message.value.source === PageMessageSource.Query
            && model.query.data.value === undefined"
          :variant="AppButtonVariant.Secondary"
          @click="model.query.refresh"
        >
          もう一度試す
        </AppButton>
      </div>

      <div
        v-if="model.isLoading.value && model.query.data.value === undefined"
        class="plan-skeleton"
        aria-live="polite"
      >
        <span>旅程を読み込んでいます…</span>
      </div>

      <TravelPlanCard
        v-else-if="model.query.data.value"
        :plan="model.query.data.value"
        :form="model.renameForm.value"
        :is-saving="model.isSaving.value"
        @update:form="model.renameForm.value = $event"
        @save="model.saveTitle"
      />
    </section>

    <section class="flow-strip" aria-label="Architecture flow">
      <span>Query UseCase</span>
      <i aria-hidden="true">→</i>
      <span>AsyncData</span>
      <i aria-hidden="true">→</i>
      <span>Reactive State</span>
      <i aria-hidden="true">→</i>
      <span>Declarative UI</span>
    </section>
  </div>
</template>
