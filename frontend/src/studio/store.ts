import type { ChatTurn, StudioJob } from './types'

/** 作品和对话只保存在当前浏览器，不上传服务器 */
const DATABASE = 'xiaoxiao-studio'
const JOBS = 'jobs'
const CHATS = 'chats'

let connection: Promise<IDBDatabase> | null = null

function open(): Promise<IDBDatabase> {
  connection ??= new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE, 1)
    request.onupgradeneeded = () => {
      request.result.createObjectStore(JOBS, { keyPath: 'id' }).createIndex('userId', 'userId')
      request.result.createObjectStore(CHATS)
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
  return connection
}

/** 隐私模式等环境不能用 IndexedDB，这时作品只在当前页面有效 */
async function run<T>(store: string, mode: IDBTransactionMode, action: (store: IDBObjectStore) => IDBRequest<T>, fallback: T): Promise<T> {
  try {
    const database = await open()
    return await new Promise<T>((resolve, reject) => {
      const transaction = database.transaction(store, mode)
      const request = action(transaction.objectStore(store))
      transaction.oncomplete = () => resolve(request.result)
      transaction.onerror = transaction.onabort = () => reject(transaction.error)
    })
  } catch (error) {
    console.warn('Studio storage unavailable', error)
    return fallback
  }
}

export async function loadJobs(userId: number): Promise<StudioJob[]> {
  const jobs = await run<StudioJob[]>(JOBS, 'readonly', (store) => store.index('userId').getAll(userId), [])
  return jobs.sort((a, b) => b.createdAt - a.createdAt)
}
export const saveJob = (job: StudioJob) => run<unknown>(JOBS, 'readwrite', (store): IDBRequest<any> => store.put(job), undefined)
export const deleteJob = (id: string) => run<unknown>(JOBS, 'readwrite', (store): IDBRequest<any> => store.delete(id), undefined)

export async function deleteJobs(ids: string[]): Promise<void> {
  if (!ids.length) return
  try {
    const database = await open()
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction(JOBS, 'readwrite')
      const store = transaction.objectStore(JOBS)
      for (const id of ids) store.delete(id)
      transaction.oncomplete = () => resolve()
      transaction.onerror = transaction.onabort = () => reject(transaction.error)
    })
  } catch (error) {
    console.warn('Studio storage unavailable', error)
  }
}
export const loadChat = (userId: number) => run<ChatTurn[] | undefined>(CHATS, 'readonly', (store) => store.get(userId), undefined)
export const saveChat = (userId: number, turns: ChatTurn[]) => run<unknown>(CHATS, 'readwrite', (store): IDBRequest<any> => store.put(turns, userId), undefined)
