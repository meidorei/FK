import { expect, test } from 'vitest'
import { addRecord, aligned, blank, complete, inOrder, melody, rotate, strike, swap } from './rules'

test('同一音重复敲击不能代替六个测点，示范前的敲击不计入复奏', () => {
  let b = [0,0,0,0,0,0].reduce(strike, blank())
  expect(b.heard).toEqual([0])
  b = [1,2,3,4,5].reduce(strike, b)
  expect(b.matched).toBe(0)
  expect(strike(b, 2).matched).toBe(0)
  b = melody.reduce(strike, b)
  expect(complete('bianzhong', b)).toBe(true)
  expect(strike(b, 4).matched).toBe(4)
})
test('八重对称的正反旋转均可还原，三个圈层独立', () => {
  const a = blank()
  expect(aligned(-8)).toBe(true)
  const b = rotate(rotate(rotate(a, 0, 5), 1, 2), 2, -2)
  expect(complete('dunhuang', b)).toBe(true)
  expect(complete('dunhuang', rotate(b, 1, -1))).toBe(false)
  expect(a.turns).toEqual([3, -2, 2])
})
test('简序、编联和结余缺一不可，已编联的简不能再交换', () => {
  let b = blank()
  expect(complete('juyan', { ...b, bound: true, balance: 30 })).toBe(false)
  for (let i = 0; i < 5; i++) b = swap(b, i, b.order.indexOf(i))
  expect(inOrder(b)).toBe(true)
  expect(complete('juyan', b)).toBe(false)
  b = { ...b, bound: true, balance: 30 }
  expect(swap(b, 0, 1)).toBe(b)
  expect(complete('juyan', b)).toBe(true)
})
test('入卷必须先完成操作，并且同时填写观察和推测', () => {
  const a = blank()
  expect(addRecord('dunhuang', a, '观察', '推测', 1)).toBe(a)
  const b = { ...a, turns: [0,0,0] }
  expect(addRecord('dunhuang', b, '观察', ' ', 1)).toBe(b)
  expect(addRecord('dunhuang', b, '观察', '推测', 1).entries[0].evidence).toContain('45°')
})
