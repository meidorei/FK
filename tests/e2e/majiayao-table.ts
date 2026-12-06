import { expect, type Page } from '@playwright/test'
import { guidedTrail, initialDepth } from '../../src/excavation/brush'
import { applyEntry, blankState, interpretJournal, type Action, type Journal } from '../../src/majiayao/journal'
import {
  homeView,
  pickPiece,
  projectPoint,
  tableGroups,
  transform,
  type TableGroup,
  type ViewAngle,
} from '../../src/majiayao/table'
import { centroid, fieldView, vessel, type Vec3 } from '../../src/majiayao/vessel'

export function excavatedJournal(ids: number[], actions: Action[] = []) {
  const record: Journal = { entries: [] }, state = blankState()
  function enter(action: Action) {
    const entry = { time: 1000 + record.entries.length, action }
    expect(applyEntry(state, entry)).toBe(true)
    record.entries.push(entry)
  }
  for (const id of ids) {
    const surface = fieldView(id).surface
    while (state.finds[id].exposed < 100)
      enter({ type: 'sweep', id, paths: [guidedTrail(state.finds[id].depth ?? initialDepth(surface), surface)] })
    enter({ type: 'record', id })
    enter({ type: 'lift', id })
  }
  actions.forEach(enter)
  return record
}
export async function seedTable(page: Page, record: Journal, software: boolean) {
  await page.addInitScript(({ record, software }) => {
    if (software) {
      const get = HTMLCanvasElement.prototype.getContext
      Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {
        value: function (this: HTMLCanvasElement, ...args: Parameters<typeof get>) {
          return String(args[0]).includes('webgl') ? null : Reflect.apply(get, this, args)
        },
      })
    }
    Object.defineProperty(window, 'indexedDB', { get() { throw Error('使用测试案卷的本地存储') } })
    if (!localStorage.getItem('tanfang-majiayao-v1'))
      localStorage.setItem('tanfang-majiayao-v1', JSON.stringify(record))
  }, { record, software })
}

export async function savedJournal(page: Page): Promise<Journal> {
  return page.evaluate(async () => {
    const name = 'tanfang-majiayao-v1'
    const local = localStorage.getItem(name)
    if (local) return JSON.parse(local)
    const db = await new Promise<IDBDatabase>((ok, no) => {
      const r = indexedDB.open(name)
      r.onsuccess = () => ok(r.result)
      r.onerror = no
    })
    try {
      return await new Promise<Journal>((ok, no) => {
        const r = db.transaction('notebook').objectStore('notebook').get('state')
        r.onsuccess = () => ok(r.result)
        r.onerror = no
      })
    } finally {
      db.close()
    }
  })
}
export async function visibleTable(page: Page, view: ViewAngle = homeView) {
  const stage = page.getByLabel('三维断口拼合工作台')
  await expect(stage).toHaveAttribute('data-renderer', /webgl|software/)
  const box = (await stage.boundingBox())!
  const pixels = await stage.evaluate((canvas) => ({
    w: canvas.parentElement!.clientWidth,
    h: canvas.parentElement!.clientHeight,
    ruler: parseFloat(canvas.parentElement!.querySelector<HTMLElement>('.mj-table-scale i')!.style.width),
  }))
  const camera = { center: [0, 0.42, 0] as Vec3, ...view, scale: (pixels.ruler * 1.7) / pixels.h }
  const state = interpretJournal(await savedJournal(page)),
    groups = tableGroups(state.groups, state.layout)
  const project = (v: Vec3) => projectPoint(v, camera, pixels.w, pixels.h)
  function grab(group: TableGroup) {
    const mid = project(transform(centroid(group.ids), group.pose))
    for (let radius = 0; radius < 110; radius += 9)
      for (let i = 0; i < 12; i++) {
        const x = mid[0] + Math.cos((i * Math.PI) / 6) * radius,
          y = mid[1] + Math.sin((i * Math.PI) / 6) * radius
        if (x < 3 || y < 3 || x > box.width - 3 || y > box.height - 3) continue
        const id = pickPiece(groups, camera, pixels.w, pixels.h, x, y)
        if (id !== undefined && group.ids.includes(id)) return { x: box.x + x, y: box.y + y }
      }
    throw Error('找不到可见陶面 ' + group.ids)
  }
  return { box, camera, pixels, groups, project, grab, state }
}
export async function approachSeam(page: Page, movingId: number, targetId: number, pointer = {
  press: async (x: number, y: number) => { await page.mouse.move(x, y); await page.mouse.down() },
  move: (x: number, y: number) => page.mouse.move(x, y, { steps: 3 }),
}) {
  const { box, groups, project, grab, state } = await visibleTable(page)
  const moving = groups.find((g) => g.ids.includes(movingId))!,
    target = groups.find((g) => g.ids.includes(targetId))!
  expect(moving).not.toBe(target)
  const start = grab(moving),
    count = state.joins.length
  const seams = vessel().seams.filter(
    (s) =>
      (moving.ids.includes(s.a) && target.ids.includes(s.b)) ||
      (moving.ids.includes(s.b) && target.ids.includes(s.a)),
  )
  expect(seams.length).toBeGreaterThan(0)
  const label = (id: number) => 'BS' + String(id + 1).padStart(2, '0')
  await pointer.press(start.x, start.y)
  // Bring actual points along a shared break together, using the on-screen highlight
  // to decide when to release. The application gets only normal pointer events.
  for (const seam of seams) {
    const point = (fraction: number): Vec3 => {
      const index = Math.floor((seam.lines.length / 6 - 1) * fraction) * 6
      return [seam.lines[index], seam.lines[index + 1], seam.lines[index + 2]]
    }
    for (const [a, b] of [
      [0.5, 0.5],
      [0.25, 0.75],
      [0.75, 0.25],
      [0.25, 0.25],
      [0.75, 0.75],
      [0, 1],
      [1, 0],
      [0, 0],
      [1, 1],
    ]) {
      const from = project(transform(point(a), moving.pose)),
        to = project(transform(point(b), target.pose))
      const x = start.x + to[0] - from[0],
        y = start.y + to[1] - from[1]
      if (x <= box.x + 1 || y <= box.y + 1 || x >= box.x + box.width - 1 || y >= box.y + box.height - 1)
        continue
      await pointer.move(x, y)
      await page.evaluate(() => new Promise<void>((r) => requestAnimationFrame(() => r())))
      const notice = await page.getByRole('status').filter({ hasText: '松手拼合' }).allTextContents()
      const matched = seams.some((edge) =>
        notice.some((s) => s.includes(label(edge.a)) && s.includes(label(edge.b))),
      )
      if (matched) {
        await expect(page.locator('.mj-fit-preview')).toBeVisible()
        return { moving, target, start, count }
      }
    }
  }
  throw Error('未找到共享断缘的两道金线 ' + moving.ids + ' / ' + target.ids)
}
export async function dragJoin(page: Page, movingId: number, targetId: number) {
  const { count } = await approachSeam(page, movingId, targetId)
  await page.mouse.up()
  await expect(page.locator('.mj-count')).toContainText(count + 1 + ' 次拼合')
}
