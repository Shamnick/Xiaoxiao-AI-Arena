import { beforeEach, describe, expect, it, vi } from 'vitest'

async function loadModule() {
  vi.resetModules()
  return import('../onboardingTasks')
}

describe('onboarding task state', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it('marks tasks and persists them', async () => {
    const mod = await loadModule()
    mod.markOnboardingTask('studio_created')
    expect(mod.onboardingTaskState.studio_created).toBe(true)
    expect(JSON.parse(localStorage.getItem('xiaoxiao:onboarding:tasks')!)).toMatchObject({
      studio_created: true,
      insight_viewed: false,
      dismissed: false
    })
  })

  it('dismiss and reset update state', async () => {
    const mod = await loadModule()
    mod.dismissOnboardingChecklist()
    expect(mod.onboardingTaskState.dismissed).toBe(true)
    mod.markOnboardingTask('insight_viewed')
    mod.resetOnboardingChecklist()
    expect(mod.onboardingTaskState).toEqual({ studio_created: false, insight_viewed: false, dismissed: false })
  })

  it('loads previously stored tasks', async () => {
    localStorage.setItem('xiaoxiao:onboarding:tasks', JSON.stringify({ studio_created: true, insight_viewed: true, dismissed: false }))
    const mod = await loadModule()
    expect(mod.onboardingTaskState.studio_created).toBe(true)
    expect(mod.onboardingTaskState.insight_viewed).toBe(true)
  })
})
