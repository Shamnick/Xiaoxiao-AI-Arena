import { describe, expect, it } from 'vitest'
import { wrapText } from '../poster'

/** 每个字符宽 1，便于计算 */
const measure = (text: string) => [...text].length

describe('wrapText', () => {
  it('breaks Chinese by character and English by word', () => {
    expect(wrapText(measure, '雨夜的霓虹街道', 4, 5)).toEqual(['雨夜的霓', '虹街道'])
    expect(wrapText(measure, '一个密钥，多家模型。', 4, 5)).toEqual(['一个密钥，', '多家模型。'])
    expect(wrapText(measure, 'a neon street at night', 9, 5)).toEqual(['a neon', 'street at', 'night'])
  })

  it('splits a word longer than a line', () => {
    expect(wrapText(measure, 'abcdefghij', 4, 5)).toEqual(['abcd', 'efgh', 'ij'])
  })

  it('ends with an ellipsis inside the width when there are too many lines', () => {
    const lines = wrapText(measure, '一二三四五六七八九十', 4, 2)
    expect(lines).toEqual(['一二三四', '五六七…'])
    expect(lines.every((line) => measure(line) <= 4)).toBe(true)
  })

  it('returns nothing for blank text and keeps emoji whole', () => {
    expect(wrapText(measure, '  \n ', 4, 2)).toEqual([])
    expect(wrapText(measure, '🎨🎨🎨', 2, 2)).toEqual(['🎨🎨', '🎨'])
  })
})
