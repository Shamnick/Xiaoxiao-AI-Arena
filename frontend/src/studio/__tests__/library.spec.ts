import { beforeEach, describe, expect, it } from 'vitest'
import { STUDIO_TEMPLATES_KEY, deleteTemplate, loadTemplates, saveTemplate } from '../library'

describe('studio template library', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it('saves and loads templates newest first', () => {
    const first = saveTemplate({ mode: 'image', name: 'A', prompt: 'cat' })
    const second = saveTemplate({ mode: 'video', name: 'B', prompt: 'dog', videoOptions: { duration: 5 } as never })
    const list = loadTemplates()
    expect(list.map((item) => item.id)).toEqual([second.id, first.id])
    expect(list[0].videoOptions).toEqual({ duration: 5 })
  })

  it('filters malformed entries and tolerates invalid json', () => {
    localStorage.setItem(STUDIO_TEMPLATES_KEY, JSON.stringify([
      { id: '1', mode: 'text', name: 'bad', prompt: 'x' },
      { id: '2', mode: 'audio', name: 'good', prompt: 'y', createdAt: 2 },
      null
    ]))
    expect(loadTemplates().map((item) => item.id)).toEqual(['2'])

    localStorage.setItem(STUDIO_TEMPLATES_KEY, 'oops')
    expect(loadTemplates()).toEqual([])
  })

  it('deletes template by id', () => {
    const one = saveTemplate({ mode: 'audio', name: 'A', prompt: 'x' })
    const two = saveTemplate({ mode: 'image', name: 'B', prompt: 'y' })
    const left = deleteTemplate(one.id)
    expect(left.map((item) => item.id)).toEqual([two.id])
    expect(loadTemplates()).toHaveLength(1)
  })
})
