<template>
  <div class="space-y-5">
    <div v-if="!isAuthenticated" class="rounded-xl border border-primary-400/40 bg-primary-400/10 p-4 text-sm">
      <p class="text-gray-700 dark:text-dark-100">{{ t('studio.setup.loginHint') }}</p>
      <router-link :to="{ path: '/login', query: { redirect: route.fullPath } }" class="btn btn-primary btn-sm mt-3">{{ t('studio.setup.login') }}</router-link>
    </div>

    <template v-else>
      <div v-if="keysError" class="text-sm text-red-600 dark:text-red-300" role="alert">
        {{ t('studio.setup.keysFailed') }}
        <button type="button" class="ml-1 underline" @click="emit('reload-keys')">{{ t('studio.retry') }}</button>
      </div>
      <form v-else-if="!loadingKeys && !keys.length" class="space-y-3 rounded-xl border border-primary-400/40 bg-primary-400/10 p-4 text-sm" @submit.prevent="createKey">
        <p class="text-gray-700 dark:text-dark-100">{{ groups.length ? t('studio.setup.noKey') : groupsLoaded ? t('studio.setup.noGroup') : t('common.loading') }}</p>
        <template v-if="groups.length">
          <Select v-model="groupId" :options="groups.map((group) => ({ value: group.id, label: group.name }))" :aria-label="t('studio.setup.group')" />
          <button type="submit" class="btn btn-primary btn-sm" :disabled="creating || groupId === null">{{ t('studio.setup.createKey') }}</button>
        </template>
        <p v-if="createError" class="text-red-600 dark:text-red-300" role="alert">{{ createError }}</p>
      </form>
      <div v-else>
        <div class="flex items-baseline justify-between">
          <span class="input-label">{{ t('studio.setup.key') }}</span>
          <router-link to="/keys" class="text-xs text-primary-700 hover:underline dark:text-primary-300">{{ t('studio.setup.manageKeys') }}</router-link>
        </div>
        <Select v-model="keyId" :options="keyOptions" :disabled="loadingKeys" :aria-label="t('studio.setup.key')" />
        <p class="input-hint">{{ t('studio.setup.billed') }}</p>
      </div>
    </template>

    <div>
      <div class="flex items-baseline justify-between">
        <span class="input-label">{{ t('studio.setup.model') }}</span>
        <span v-if="loadingModels" class="text-xs text-gray-500 dark:text-dark-300">{{ t('common.loading') }}</span>
      </div>
      <Select v-model="model" :options="modelOptions" searchable creatable :creatable-prefix="t('studio.setup.useModel')" :placeholder="t('studio.setup.pickModel')" :aria-label="t('studio.setup.model')" />
      <p v-if="modelsError" class="input-error-text">{{ t('studio.setup.modelsFailed') }}：{{ modelsError }}</p>
      <p v-else-if="hasKey && !loadingModels && !models.length" class="input-hint">{{ t('studio.setup.noModels') }}</p>
    </div>

    <ChoiceRow v-if="protocols.length && protocol" v-model="protocol" :label="t('studio.setup.protocol')" :choices="protocols.map((value) => ({ value, label: t(`studio.protocols.${value}.name`) }))" :hint="t(`studio.protocols.${protocol}.desc`)" />
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute } from 'vue-router'
import { keysAPI, userGroupsAPI } from '@/api'
import Select from '@/components/common/Select.vue'
import type { StudioProtocol } from '@/studio/types'
import type { ApiKey, Group } from '@/types'
import ChoiceRow from './ChoiceRow.vue'

const props = defineProps<{
  isAuthenticated: boolean
  keys: ApiKey[]
  loadingKeys: boolean
  keysError: boolean
  models: string[]
  loadingModels: boolean
  modelsError: string
  protocols: StudioProtocol[]
}>()
const emit = defineEmits<{ 'reload-keys': [selectId?: number] }>()
const keyId = defineModel<number | null>('keyId', { required: true })
const model = defineModel<string>('model', { required: true })
const protocol = defineModel<StudioProtocol | null>('protocol', { required: true })

const { t } = useI18n()
const route = useRoute()
const hasKey = computed(() => keyId.value !== null)
const keyOptions = computed(() => props.keys.map((key) => ({ value: key.id, label: `${key.name} · ${key.group?.name}` })))
const modelOptions = computed(() => {
  const names = !model.value || props.models.includes(model.value) ? props.models : [model.value, ...props.models]
  return names.map((value) => ({ value, label: value }))
})

// ---- 没有密钥时直接在这里建一个
const groups = ref<Group[]>([])
const groupsLoaded = ref(false)
const groupId = ref<number | null>(null)
const creating = ref(false)
const createError = ref('')
watch(() => props.isAuthenticated && !props.loadingKeys && !props.keysError && !props.keys.length, async (needed) => {
  if (!needed || groupsLoaded.value) return
  try {
    groups.value = await userGroupsAPI.getAvailable()
    groupId.value = groups.value[0]?.id ?? null
  } catch (error) {
    createError.value = (error as Error).message
  } finally {
    groupsLoaded.value = true
  }
}, { immediate: true })
async function createKey() {
  creating.value = true
  createError.value = ''
  try {
    const key = await keysAPI.create(t('studio.setup.keyName'), groupId.value)
    emit('reload-keys', key.id)
  } catch (error) {
    createError.value = (error as Error).message
  } finally {
    creating.value = false
  }
}
</script>
