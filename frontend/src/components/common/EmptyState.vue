<template>
  <div class="empty-state relative overflow-hidden">
    <!-- 品牌结水印 -->
    <KnotMark class="pointer-events-none absolute left-1/2 top-1/2 h-48 w-56 -translate-x-1/2 -translate-y-1/2 text-primary-500/[0.06] dark:text-primary-300/[0.07]" aria-hidden="true" />
    <!-- Icon -->
    <div class="relative mb-5 flex h-16 items-center justify-center text-primary-300 dark:text-dark-500">
      <slot name="icon">
        <component v-if="icon" :is="icon" class="empty-state-icon h-10 w-10" aria-hidden="true" />
        <img v-else src="/logo.svg" alt="" class="logo-glow h-14 w-14" />
      </slot>
    </div>

    <!-- Title -->
    <h3 class="empty-state-title relative">
      {{ displayTitle }}
    </h3>

    <!-- Description -->
    <p v-if="description" class="empty-state-description relative">
      {{ description }}
    </p>

    <!-- Action -->
    <div v-if="actionText || $slots.action" class="relative mt-6">
      <slot name="action">
        <component
          :is="actionTo ? 'RouterLink' : 'button'"
          v-if="actionText"
          :to="actionTo"
          @click="!actionTo && $emit('action')"
          class="btn btn-primary"
        >
          <Icon v-if="actionIcon" name="plus" size="md" class="mr-2" />
          {{ actionText }}
        </component>
      </slot>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { Component } from 'vue'
import Icon from '@/components/icons/Icon.vue'
import KnotMark from '@/components/brand/KnotMark.vue'

const { t } = useI18n()

interface Props {
  icon?: Component | string
  title?: string
  description?: string
  actionText?: string
  actionTo?: string | object
  actionIcon?: boolean
  message?: string
}

const props = withDefaults(defineProps<Props>(), {
  description: '',
  actionIcon: true
})

const displayTitle = computed(() => props.title || t('common.noData'))

defineEmits(['action'])
</script>
