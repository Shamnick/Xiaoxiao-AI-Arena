import { computed, ref, watch } from 'vue'
import { keysAPI } from '@/api'
import { useAuthStore } from '@/stores/auth'
import type { ApiKey } from '@/types'
import { listModels } from './client'

const STORAGE_KEY = 'studio_key_id'

/** 当前用户可用的密钥，以及所选密钥能调用的模型 */
export function useStudioKeys() {
  const authStore = useAuthStore()
  const keys = ref<ApiKey[]>([])
  const keyId = ref<number | null>(null)
  const loadingKeys = ref(false)
  const keysError = ref(false)
  const models = ref<string[]>([])
  const loadingModels = ref(false)
  const modelsError = ref('')
  const current = computed(() => keys.value.find((key) => key.id === keyId.value) ?? null)
  const group = computed(() => current.value?.group ?? null)
  let request: AbortController | null = null

  async function loadKeys(selectId?: number) {
    if (!authStore.isAuthenticated) return
    loadingKeys.value = true
    keysError.value = false
    try {
      const { items } = await keysAPI.list(1, 100, { status: 'active' })
      keys.value = items.filter((key) => key.group)
      const wanted = selectId ?? Number(localStorage.getItem(STORAGE_KEY))
      keyId.value = (keys.value.find((key) => key.id === wanted) ?? keys.value[0])?.id ?? null
    } catch {
      keysError.value = true
    } finally {
      loadingKeys.value = false
    }
  }

  async function loadModels() {
    request?.abort()
    models.value = []
    modelsError.value = ''
    const key = current.value
    if (!key) return
    const controller = (request = new AbortController())
    loadingModels.value = true
    try {
      const list = await listModels(key.key, controller.signal)
      if (request === controller) models.value = [...new Set(list)]
    } catch (error) {
      if (request === controller) modelsError.value = (error as Error).message
    } finally {
      if (request === controller) loadingModels.value = false
    }
  }

  watch(keyId, (id) => {
    if (id !== null) localStorage.setItem(STORAGE_KEY, String(id))
    void loadModels()
  })

  return { keys, keyId, current, group, loadingKeys, keysError, models, loadingModels, modelsError, loadKeys, loadModels }
}
