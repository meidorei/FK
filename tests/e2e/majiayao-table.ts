import { expect, type Page } from '@playwright/test'
import { interpretJournal, type Journal } from '../../src/majiayao/journal'
import {
  homeView,
  pickPiece,
  projectPoint,
  tableGroups,
  transform,
  type TableGroup,
} from '../../src/majiayao/table'
import { centroid, vessel, type Vec3 } from '../../src/majiayao/vessel'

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
export async function visibleTable(page: Page) {
  const stage = page.getByLabel('三维断口拼合工作台')
  await expect(stage).toHaveAttribute('data-renderer', /webgl|software/)
  const box = (await stage.boundingBox())!,
    ruler = (await page.locator('.mj-table-scale i').boundingBox())!
  const camera = { center: [0, 0.42, 0] as Vec3, ...homeView, scale: (ruler.width * 1.7) / box.height }
  const state = interpretJournal(await savedJournal(page)),
    groups = tableGroups(state.groups, state.layout)
  const project = (v: Vec3) => projectPoint(v, camera, box.width, box.height)
  function grab(group: TableGroup) {
    const mid = project(transform(centroid(group.ids), group.pose))
    for (let radius = 0; radius < 110; radius += 9)
      for (let i = 0; i < 12; i++) {
        const x = mid[0] + Math.cos((i * Math.PI) / 6) * radius,
          y = mid[1] + Math.sin((i * Math.PI) / 6) * radius
        if (x < 3 || y < 3 || x > box.width - 3 || y > box.height - 3) continue
        const id = pickPiece(groups, camera, box.width, box.height, x, y)
        if (id !== undefined && group.ids.includes(id)) return { x: box.x + x, y: box.y + y }
      }
    throw Error('找不到可见陶面 ' + group.ids)
  }
  return { box, groups, project, grab, state }
}
export async function dragJoin(page: Page, movingId: number, targetId: number) {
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
  await page.mouse.move(start.x, start.y)
  await page.mouse.down()
  // Bring actual points along a shared break together, using the on-screen highlight
  // to decide when to release. The application gets only normal pointer events.
  let matched = false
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
      await page.mouse.move(x, y, { steps: 3 })
      await page.evaluate(() => new Promise<void>((r) => requestAnimationFrame(() => r())))
      const notice = await page.getByRole('status').filter({ hasText: '松手拼合' }).allTextContents()
      matched = seams.some((edge) =>
        notice.some((s) => s.includes(label(edge.a)) && s.includes(label(edge.b))),
      )
      if (matched) break
    }
    if (matched) break
  }
  await page.mouse.up()
  expect(matched, '拖近共享断缘并显示两道金线 ' + moving.ids + ' / ' + target.ids).toBe(true)
  await expect(page.locator('.mj-count')).toContainText(count + 1 + ' 次拼合')
}
