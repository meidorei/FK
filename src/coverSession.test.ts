import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { coverConfig } from './coverConfig'
import { COVER_SEEN_KEY, hasEntered, isDeepLink, markEntered } from './coverSession'
import type { CaseId } from './caseCatalog'

class MemoryStorage {
  private map = new Map<string, string>()
  getItem(key: string) {
    return this.map.get(key) ?? null
  }
  setItem(key: string, value: string) {
    this.map.set(key, value)
  }
  removeItem(key: string) {
    this.map.delete(key)
  }
  clear() {
    this.map.clear()
  }
}

const open: readonly CaseId[] = ['majiayao', 'liangzhu', 'blue-white-vase']
const url = (value: string) => new URL(value, 'http://127.0.0.1:5174/')

describe('coverSession 会话标记', () => {
  beforeEach(() => {
    vi.stubGlobal('sessionStorage', new MemoryStorage())
  })
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('初始未进入', () => {
    expect(hasEntered()).toBe(false)
  })

  it('标记后为已进入', () => {
    markEntered()
    expect(hasEntered()).toBe(true)
    expect(sessionStorage.getItem(COVER_SEEN_KEY)).toBe('1')
  })
})

describe('coverSession 存储容错', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('读取抛错时返回 false', () => {
    vi.stubGlobal('sessionStorage', {
      getItem() {
        throw new Error('blocked')
      },
      setItem() {
        throw new Error('blocked')
      },
    })
    expect(hasEntered()).toBe(false)
  })

  it('写入抛错时不崩溃', () => {
    vi.stubGlobal('sessionStorage', {
      getItem() {
        throw new Error('blocked')
      },
      setItem() {
        throw new Error('blocked')
      },
    })
    expect(() => markEntered()).not.toThrow()
  })
})

describe('isDeepLink 深链判定', () => {
  it('有效案例参数为深链', () => {
    expect(isDeepLink(url('?case=liangzhu'), open)).toBe(true)
  })

  it('spot 参数为深链', () => {
    expect(isDeepLink(url('?spot=1'), open)).toBe(true)
  })

  it('view=section 为深链', () => {
    expect(isDeepLink(url('?view=section'), open)).toBe(true)
  })

  it('工作区锚点为深链', () => {
    expect(isDeepLink(url('#lab'), open)).toBe(true)
    expect(isDeepLink(url('#field'), open)).toBe(true)
    expect(isDeepLink(url('#archive'), open)).toBe(true)
  })

  it('根地址不是深链', () => {
    expect(isDeepLink(url('/'), open)).toBe(false)
  })

  it('普通锚点不是深链', () => {
    expect(isDeepLink(url('#home'), open)).toBe(false)
  })

  it('无效案例不是深链', () => {
    expect(isDeepLink(url('?case=unknown'), open)).toBe(false)
  })
})

describe('封面文案完整性', () => {
  it('标题含探方，探句含探、方句含方', () => {
    expect(coverConfig.title).toContain('探方')
    expect(coverConfig.probe.text).toContain('探')
    expect(coverConfig.square.text).toContain('方')
  })

  it('两处释义非空且界面不标注出处', () => {
    expect(coverConfig.probe.gloss.trim()).not.toBe('')
    expect(coverConfig.square.gloss.trim()).not.toBe('')
    expect('source' in coverConfig.probe).toBe(false)
    expect('source' in coverConfig.square).toBe(false)
    expect(coverConfig.enter.trim()).not.toBe('')
    expect(coverConfig.backToCover.trim()).not.toBe('')
  })
})