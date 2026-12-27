import { describe, expect, it } from 'vitest'
import { buildSilkGeometry, FLOATS_PER_VERTEX } from '../silkGeometry'

describe('buildSilkGeometry', () => {
  const { vertices, indices } = buildSilkGeometry(4)
  const vertexCount = vertices.length / FLOATS_PER_VERTEX

  it('produces finite vertices and in-range indices', () => {
    expect(vertices.every(Number.isFinite)).toBe(true)
    expect(indices.reduce((max, index) => Math.max(max, index), 0)).toBe(vertexCount - 1)
  })

  it('interleaves the three strands so a truncated draw still shows all of them', () => {
    const verticesPerFiber = vertexCount / 12
    const strandOf = (fiber: number) => vertices[fiber * verticesPerFiber * FLOATS_PER_VERTEX + 2]
    expect([0, 1, 2, 3, 4, 5].map(strandOf)).toEqual([0, 1, 2, 0, 1, 2])
  })
})
