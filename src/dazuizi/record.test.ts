import { describe, expect, it } from 'vitest'
import { blankSurvey, observe, type Observation } from './record'
import { composition, exhibits, floorPoint } from './geometry'
import { catalog, plan, sitePoint } from './plan'
import { cameraFor, project } from './scene'
import { studies } from './studies'

describe('大嘴子房址观察记录', () => {
  it('聚落小结能引用原位登记后亲自记录的 F3 谷粒，只有登记时仍缺观察', () => {
    const survey = {
      ...blankSurvey(),
      dig: { soil: {}, discoveries: ['F3/grain'], hypotheses: {} },
    }
    const filed = observe(survey, { kind: 'file-study', id: 'walls', answers: ['51', '4'], note: '' })
    const summary: Observation = { kind: 'synthesize', citations: ['walls', 'f3'], text: '从房内到聚落' }
    expect(observe(filed, summary)).toBe(filed)
    const observed = observe(filed, { kind: 'observe-find', id: 'F3/grain', text: '谷粒成团' })
    expect(observe(observed, summary).synthesis?.citations).toEqual(['walls', 'f3'])
  })
  it('旧案卷可独立登记聚落材料，错误答案和重复提交不改动记录', () => {
    const old = { ...blankSurvey(), jars: [2], samples: [2], note: '原来的房址手记' }
    expect(observe(old, { kind: 'file-study', id: 'walls', answers: ['39', '7'], note: '' })).toBe(old)
    expect(observe(old, { kind: 'file-study', id: 'walls', answers: ['51'], note: '' })).toBe(old)
    const action: Observation = { kind: 'file-study', id: 'walls', answers: ['51', '4'], note: ' 合计包含第一年 ' }
    const filed = observe(old, action)
    expect(filed.studies?.walls).toEqual({ answers: ['51', '4'], note: '合计包含第一年' })
    expect(observe(filed, action)).toBe(filed)
    expect(filed.note).toBe(old.note)
    expect(filed.samples).toEqual([2])
    expect(observe(filed, { kind: 'synthesize', citations: ['walls', 'walls'], text: '重复引用' })).toBe(filed)
    expect(observe(filed, { kind: 'synthesize', citations: ['walls', 'region'], text: '未调查' })).toBe(filed)
    expect(observe(filed, { kind: 'synthesize', citations: ['walls', 'f3'], text: ' 屋内与聚落 ' }).synthesis)
      .toEqual({ citations: ['walls', 'f3'], text: '屋内与聚落' })
  })
  it('四项聚落调查都有对应资料，可在未进入 F3 时联读、修订手记', () => {
    let state = blankSurvey()
    for (const study of studies) {
      for (const sheet of study.materials) {
        expect(sheet.sources.length).toBeGreaterThan(0)
        for (const id of sheet.sources) expect(catalog.sources.find((s) => s.id === id)?.url).toMatch(/^https:/)
      }
      state = observe(state, { kind: 'file-study', id: study.id, answers: study.prompts.map((p) => p.answer), note: '' })
    }
    expect(Object.keys(state.studies ?? {})).toHaveLength(4)
    const synthesis: Observation = { kind: 'synthesize', citations: ['fishing', 'houses'], text: '工具与食物的出土位置各有依据。' }
    state = observe(state, synthesis)
    expect(state.synthesis?.text).toBe(synthesis.text)
    expect(observe(state, { kind: 'synthesize', citations: ['houses', 'f3'], text: '缺少样品' })).toBe(state)
    const changed = observe(state, { kind: 'file-study', id: 'walls', answers: ['51', '4'], note: '复核两次总数' })
    expect(changed.studies?.walls?.note).toBe('复核两次总数')
    expect(changed.synthesis).toEqual(state.synthesis)
  })
  it('原位描点有实际落点，重复登记和越界编号不能改变原始观察', () => {
    const initial = blankSurvey()
    const marked = observe(initial, { kind: 'margin', index: 1, turn: 0.31 })
    expect(marked.marginTurns?.[1]).toBe(0.31)
    expect(observe(marked, { kind: 'margin', index: 1, turn: 0.39 })).toBe(marked)
    expect(observe(initial, { kind: 'margin', index: 0, turn: 2 })).toBe(initial)
    expect(observe(initial, { kind: 'jar', index: 6 })).toBe(initial)
    expect(observe(initial, { kind: 'sample', index: 0 })).toBe(initial)
  })
  it('平面与模型共用原图米尺、方位和房址剖面深度', () => {
    expect(sitePoint([434, 398])).toEqual({ x: 0, z: 0 })
    expect(sitePoint([631, 201])).toEqual({ x: 1, z: -1 })
    expect(catalog.jars[0]).toMatchObject({ planMark: 1, x: -158 / 197, z: -255 / 197 })
    expect(catalog.jars[5]).toMatchObject({ planMark: 9, x: 258 / 197, z: 241 / 197 })
    expect(floorPoint(0)).toEqual([357 / 197, 0.22, 0])
    expect(floorPoint(1)).toEqual(floorPoint(0))
    expect(plan.postholes.map((p) => p.id)).toEqual([16, 17, 18, 19, 20])
  })
  it('旧布置的记录须重新对照图号，原手记和旧边界角度保留', () => {
    const old = {
      ...blankSurvey(),
      jars: [4],
      margins: [1],
      marginTurns: { 1: 0.3 },
      samples: [4],
      sampleNotes: { 4: '见纵沟' },
    }
    const jar = observe(old, { kind: 'jar', index: 4 })
    expect(jar.jars).toEqual([4])
    expect(jar.jarMarks).toEqual({ 4: 8 })
    expect(jar.planMargins).toBeUndefined()
    const boundary = observe(jar, { kind: 'margin', index: 1, turn: 0.34 })
    expect(boundary.margins).toEqual([1])
    expect(boundary.planMargins).toEqual([1])
    expect(boundary.planTurns?.[1]).toBe(0.34)
    expect(boundary.marginTurns?.[1]).toBe(0.3)
    expect(boundary.sampleNotes?.[4]).toBe('见纵沟')
    expect(observe(boundary, { kind: 'jar', index: 4 })).toBe(boundary)
  })
  it('记录归属于本罐，样品观察和空间记录共同支持结论', () => {
    let s = observe(blankSurvey(), { kind: 'jar', index: 2 })
    s = observe(s, { kind: 'sample', index: 2, detail: ' 长轴处见浅沟 ' })
    expect(s.sampleNotes?.[2]).toBe('长轴处见浅沟')
    expect(observe(s, { kind: 'conclude', answer: 'storage', note: '证据不全' })).toBe(s)
    expect(observe(s, { kind: 'conclude', answer: 'insufficient', note: '' }).conclusion).toBe('insufficient')
    for (let i = 0; i < 4; i++) s = observe(s, { kind: 'margin', index: i })
    s = observe(s, { kind: 'jar', index: 0 })
    expect(observe(s, { kind: 'conclude', answer: 'storage', note: '两处罐位和样本' }).conclusion).toBe(
      'storage',
    )
  })
  it('原位和近观共用各自的陶罐，建筑推测独立淡入', () => {
    const raw = composition('room', 0, 0),
      full = composition('room', 0, 1),
      model = exhibits()
    model.jars.forEach((mesh, i) => {
      expect(raw.some((part) => part.mesh === mesh)).toBe(true)
      expect(composition('jar', i, 0)[0].mesh).toBe(mesh)
    })
    expect(full.filter((p) => p.mesh.build !== undefined)).toHaveLength(2)
    expect(raw.every((p) => p.mesh.build === undefined)).toBe(true)
    expect(full.filter((p) => p.mesh.build !== undefined).every((p) => p.opacity < 1)).toBe(true)
    expect(composition('grain', 0, 0)[0].mesh).toBe(model.grain)
  })
  it('复原镜头由高到低，尽头眼高按坑边地面计量', () => {
    const heights = [0, 0.25, 0.5, 0.75, 1].map((step) => {
      const c = cameraFor('room', 1.7, step, -0.48, 0, 1, 1)
      return c.height + c.distance * Math.sin(c.pitch) - plan.depthM
    })
    expect(heights).toEqual([...heights].sort((a, b) => b - a))
    expect(heights[0]).toBeGreaterThan(10)
    expect(heights[4]).toBeCloseTo(1.6, 4)
  })
  it('放大的籽粒按 F3 籽粒平均长宽建模，中心比例尺随缩放', () => {
    const { data } = exhibits().grain
    let xMin = Infinity,
      xMax = -Infinity,
      zMin = Infinity,
      zMax = -Infinity
    for (let i = 0; i < data.length; i += 10) {
      xMin = Math.min(xMin, data[i])
      xMax = Math.max(xMax, data[i])
      zMin = Math.min(zMin, data[i + 2])
      zMax = Math.max(zMax, data[i + 2])
    }
    expect(xMax - xMin).toBeCloseTo(4.5, 3)
    expect(zMax - zMin).toBeCloseTo(2.4, 3)
    for (const zoom of [0.7, 1, 1.8]) {
      const c = cameraFor('grain', 1.7, 0, -0.48, 0, zoom, 1)
      const origin = project([0, 0, 0], c, 850, 500)
      const end = project([Math.cos(c.yaw), 0, Math.sin(c.yaw)], c, 850, 500)
      expect(end[0] - origin[0]).toBeCloseTo(500 / c.span, 6)
    }
  })
})
