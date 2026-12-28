import type { StudioAsset } from './types'

type Kind = StudioAsset['kind']
/** 单个文件上限；网关默认的请求体上限是 256 MB，base64 会再大三分之一 */
const MAX_BYTES: Record<Kind, number> = { image: 20 << 20, video: 100 << 20, audio: 20 << 20 }
const IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/gif']

let sequence = 0
export function createAsset(kind: Kind, name: string, url: string): StudioAsset {
  return { id: `asset-${++sequence}`, kind, name, url }
}

export function readDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result as string)
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(blob)
  })
}

export type RejectReason = 'badType' | 'tooLarge' | 'tooMany'

export async function readAssets(files: Iterable<File>, kinds: Kind[], room: number): Promise<{ assets: StudioAsset[]; rejected?: RejectReason }> {
  const assets: StudioAsset[] = []
  let rejected: RejectReason | undefined
  for (const file of files) {
    const kind = file.type.split('/')[0] as Kind
    if (!kinds.includes(kind) || (kind === 'image' && !IMAGE_TYPES.includes(file.type))) rejected = 'badType'
    else if (file.size > MAX_BYTES[kind]) rejected = 'tooLarge'
    else if (assets.length >= room) rejected = 'tooMany'
    else assets.push(createAsset(kind, file.name || kind, await readDataUrl(file)))
  }
  return { assets, rejected }
}
