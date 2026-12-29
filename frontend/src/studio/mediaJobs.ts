import { shallowRef } from 'vue'
import { GatewayError, materialize, submitAudio, submitMedia, waitForTask, type MediaResult } from './client'
import { deleteJob, deleteJobs, loadJobs, saveJob } from './store'
import { INTERRUPTED, type AudioProtocol, type RequestSpec, type StudioJob } from './types'

/**
 * 生成任务列表：提交、查询、取回内容并保存在浏览器里。
 * 放在模块里而不是组件里，切换到别的页面时任务照常进行。
 */
export const mediaJobs = shallowRef<StudioJob[]>([])
const waiting = new Map<string, AbortController>()
let owner: number | null = null

/** 换了登录用户时清掉上一个人的内容 */
function claim(userId: number): boolean {
  if (owner === userId) return false
  waiting.forEach((controller) => controller.abort())
  mediaJobs.value = []
  owner = userId
  return true
}

function update(job: StudioJob, patch: Partial<StudioJob>) {
  Object.assign(job, patch)
  // 换成新对象，页面上对应的卡片才会跟着刷新
  const index = mediaJobs.value.findIndex((item) => item.id === job.id)
  if (index < 0) return
  mediaJobs.value = mediaJobs.value.map((item, i) => (i === index ? { ...job } : item))
  void saveJob({ ...job })
}

async function finish(job: StudioJob, result: MediaResult, key: string) {
  if (!result.outputs.length) throw new GatewayError(result.note ?? '', 200)
  const outputs = await Promise.all(result.outputs.map((output) => materialize(output, key)))
  update(job, { status: 'done', outputs, note: result.note, finishedAt: Date.now() })
}

async function follow(job: StudioJob, key: string) {
  const controller = new AbortController()
  waiting.set(job.id, controller)
  try {
    await finish(job, await waitForTask(job.protocol as Parameters<typeof waitForTask>[0], job.taskId!, key, controller.signal), key)
  } finally {
    waiting.delete(job.id)
  }
}

async function settle(job: StudioJob, work: () => Promise<void>) {
  try {
    await work()
  } catch (error) {
    // 移除任务或切换用户造成的中断不算失败
    if ((error as Error)?.name === 'AbortError') return
    update(job, { status: 'failed', error: (error as Error)?.message, errorStatus: error instanceof GatewayError ? error.status : 0, finishedAt: Date.now() })
  }
}

export type NewJob = Pick<StudioJob, 'userId' | 'mode' | 'protocol' | 'model' | 'prompt' | 'keyId' | 'params'>

export function startJob(input: NewJob, spec: RequestSpec, key: string): Promise<void> {
  const id = `${Date.now()}-${Math.random().toString(36).slice(2)}`
  const job: StudioJob = { ...input, id, createdAt: Date.now(), status: 'running', outputs: [] }
  mediaJobs.value = [job, ...mediaJobs.value]
  void saveJob({ ...job })
  return settle(job, async () => {
    const result = job.mode === 'audio'
      ? await submitAudio(job.protocol as AudioProtocol, spec, key)
      : await submitMedia(job.protocol as Parameters<typeof submitMedia>[0], spec, key)
    if (!('taskId' in result)) return finish(job, result, key)
    update(job, { taskId: result.taskId })
    await follow(job, key)
  })
}

/** 恢复上次的作品；还没完成的异步任务接着查询 */
export async function restoreJobs(userId: number, keyOf: (keyId: number) => string | undefined): Promise<void> {
  if (!claim(userId)) return
  const saved = await loadJobs(userId)
  if (owner !== userId) return
  for (const job of saved) {
    if (job.status !== 'running') continue
    const key = keyOf(job.keyId)
    if (job.taskId && key) void settle(job, () => follow(job, key))
    // 不写回存储：任务可能正在另一个标签页里进行
    else Object.assign(job, { status: 'failed', errorStatus: INTERRUPTED })
  }
  mediaJobs.value = [...mediaJobs.value, ...saved]
}

/** 批量移除（清空已完成、按筛选清除）；进行中的任务先中断 */
export function removeJobs(jobs: StudioJob[]): void {
  if (!jobs.length) return
  const removing = new Set(jobs.map((job) => job.id))
  for (const job of jobs) waiting.get(job.id)?.abort()
  mediaJobs.value = mediaJobs.value.filter((item) => !removing.has(item.id))
  void deleteJobs([...removing])
}

export function removeJob(job: StudioJob): void {
  waiting.get(job.id)?.abort()
  mediaJobs.value = mediaJobs.value.filter((item) => item.id !== job.id)
  void deleteJob(job.id)
}
