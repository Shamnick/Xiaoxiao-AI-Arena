import { modelMode, protocolsFor } from '@/studio/capabilities'
import type { RequestSpec, StudioProtocol } from '@/studio/types'
import { findEndpoint } from './apiDocs'
import { familyFor } from './modelFamilies'
import { PROTOCOL_DOCS, protocolForDoc, sampleRequest } from './samples'

export interface ModelUse {
  /** 文档小节 */
  doc: string
  spec: RequestSpec
}

/**
 * 一个模型能用哪些接口，推荐的排在前面。
 * platforms 是提供它的分组平台；不知道时按模型系列推断。
 */
export function modelUses(model: string, platforms: string[] = []): ModelUse[] {
  const name = model.trim()
  const family = familyFor(name)
  const mode = modelMode(name)
  if (!mode || family?.id === 'jev') {
    return (family?.docs ?? []).flatMap((doc) => {
      const spec = findEndpoint(doc)?.spec
      return spec ? [{ doc, spec: spec.json?.model ? { ...spec, json: { ...spec.json, model: name } } : spec }] : []
    })
  }
  const order = family?.docs ?? []
  const rank = (protocol: StudioProtocol) => (order.indexOf(PROTOCOL_DOCS[protocol]) + 1 || order.length + 1)
  const known = platforms.length
    ? platforms.flatMap((platform) => protocolsFor(mode, { platform }, name))
    : order.map(protocolForDoc).filter((protocol): protocol is StudioProtocol => Boolean(protocol))
  const protocols = known.length || platforms.length ? known : protocolsFor(mode, { platform: 'composite' }, name)
  return [...new Set(protocols)].sort((a, b) => rank(a) - rank(b)).map((protocol) => ({ doc: PROTOCOL_DOCS[protocol], spec: sampleRequest(mode, protocol, name) }))
}
