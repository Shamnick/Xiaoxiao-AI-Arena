import { reactive } from 'vue'

/** 新手任务清单的本地完成状态（与引导流程互补，不依赖后端） */
export type OnboardingTaskKey = 'studio_created' | 'insight_viewed'

const STORAGE_KEY = 'xiaoxiao:onboarding:tasks'

interface OnboardingTaskState {
  studio_created: boolean
  insight_viewed: boolean
  dismissed: boolean
}

function readState(): OnboardingTaskState {
  const fallback: OnboardingTaskState = { studio_created: false, insight_viewed: false, dismissed: false }
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return fallback
    const parsed = JSON.parse(raw) as Partial<OnboardingTaskState>
    return {
      studio_created: parsed.studio_created === true,
      insight_viewed: parsed.insight_viewed === true,
      dismissed: parsed.dismissed === true
    }
  } catch {
    return fallback
  }
}

export const onboardingTaskState = reactive<OnboardingTaskState>(readState())

function persist(): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      studio_created: onboardingTaskState.studio_created,
      insight_viewed: onboardingTaskState.insight_viewed,
      dismissed: onboardingTaskState.dismissed
    }))
  } catch {
    // 忽略存储失败
  }
}

export function markOnboardingTask(task: OnboardingTaskKey): void {
  if (onboardingTaskState[task]) return
  onboardingTaskState[task] = true
  persist()
}

export function dismissOnboardingChecklist(): void {
  onboardingTaskState.dismissed = true
  persist()
}

export function resetOnboardingChecklist(): void {
  onboardingTaskState.studio_created = false
  onboardingTaskState.insight_viewed = false
  onboardingTaskState.dismissed = false
  persist()
}
