import { expect, test, type Page } from '@playwright/test'
import { mkdir } from 'node:fs/promises'
import { resolve } from 'node:path'
import { withH690 } from './case-catalog'
import catalog from '../../public/cases/majiayao/case.json' with { type: 'json' }
import { dragJoin, visibleTable, savedJournal } from './majiayao-table'
import { guidedTrail, initialDepth } from '../../src/excavation/brush'
import { allPieces, fieldView } from '../../src/majiayao/vessel'
import { blankState, applyEntry, type Action, type Journal } from '../../src/majiayao/journal'

const btn = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
test.use({ actionTimeout: 10000 })

test('软件绘制时可用鼠标独立扫完整片，两个探方的存档互不串写', async ({ page }) => {
  test.setTimeout(90000)
  await page.addInitScript(() => {
    const get = HTMLCanvasElement.prototype.getContext
    Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {
      value: function (this: HTMLCanvasElement, ...args: Parameters<typeof get>) {
        return String(args[0]).includes('webgl') ? null : Reflect.apply(get, this, args)
      },
    })
    Object.defineProperty(window, 'indexedDB', {
      get() {
        throw new Error('教室浏览器禁用 IndexedDB')
      },
    })
  })
  await page.setViewportSize({ width: 1366, height: 768 })
  const usePublicCatalog = await withH690(page)
  await page.goto('/#field')
  await expect(page.getByTestId('macro-surface')).toHaveAttribute('data-ready', 'true')
  await btn(page, '辅助扫一笔').click()
  const savedH690 = () => page.evaluate(() => localStorage.getItem('tanfang-h690-v1'))
  await expect.poll(async () => JSON.parse((await savedH690())!).runs[0].entries.length).toBeGreaterThan(0)
  const old = await savedH690()
  await usePublicCatalog()
  await page.goto('/?case=majiayao#archive')
  await expect(page.getByRole('cell', { name: '尚未登记', exact: true })).toHaveCount(8)
  await page.getByRole('link', { name: '发掘现场', exact: true }).click()
  const ground = page.getByLabel('半山探方清扫土面')
  await expect(ground).toHaveAttribute('data-ready', 'true')
  const r = (await ground.boundingBox())!
  // Cover the visible soil in overlapping passes, using only real pointer events.
  const dialog = page.getByRole('dialog', { name: 'BS05 · 旋纹腹片' })
  for (let row = 0; row < 19 && !(await dialog.isVisible()); row++) {
    const y = r.y + r.height * (0.05 + row * 0.05),
      x = r.x + 0.14 * r.width,
      end = r.x + 0.86 * r.width
    await page.mouse.move(x, y)
    await page.mouse.down()
    await page.mouse.move(end, y, { steps: 5 })
    await page.mouse.move(x, y, { steps: 5 })
    await page.mouse.move(end, y, { steps: 5 })
    await page.mouse.up()
  }
  await expect(dialog).toBeVisible()
  await expect(page.getByLabel('可旋转的出土陶片')).toHaveAttribute('data-renderer', 'software')
  await btn(page, '返回探方').click()
  await btn(page, '登记出土位置').click()
  await btn(page, '提取陶片').click()
  await page.getByRole('link', { name: '调查案卷', exact: true }).click()
  await expect(page.getByRole('row').filter({ hasText: 'BS05' })).toContainText('C1')
  await page.reload()
  await expect(page.getByRole('cell', { name: '尚未登记', exact: true })).toHaveCount(7)
  await page.getByRole('link', { name: '拼合实验台', exact: true }).click()
  await expect(page.getByLabel('三维断口拼合工作台')).toHaveAttribute('data-renderer', 'software')
  await expect(page.locator('.mj-piece-tag')).toHaveCount(1)
  await btn(page, '翻看另一面').click()
  await expect.poll(async () => (await savedJournal(page)).entries.at(-1)?.action.type).toBe('table-drop')
  expect(await savedH690()).toBe(old)
  await withH690(page)
  await page.goto('/#field')
  await expect(page.getByTestId('macro-surface')).toHaveAttribute('data-ready', 'true')
  expect(await savedH690()).toBe(old)
})
const journal = (page: Page) =>
  page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((ok, no) => {
      const r = indexedDB.open('tanfang-majiayao-v1')
      r.onsuccess = () => ok(r.result)
      r.onerror = no
    })
    try {
      return await new Promise<number>((ok, no) => {
        const r = db.transaction('notebook').objectStore('notebook').get('state')
        r.onsuccess = () => ok(r.result.entries.length)
        r.onerror = no
      })
    } finally {
      db.close()
    }
  })
async function shot(page: Page, name: string) {
  const dir = resolve('specs/majiayao/evidence')
  await mkdir(dir, { recursive: true })
  await page.screenshot({ path: resolve(dir, name + '.png'), animations: 'disabled' })
}

async function checkFootShading(page: Page) {
  const pot = page.getByLabel('可旋转的复原彩陶壶')
  const box = (await pot.boundingBox())!
  const x = box.x + box.width / 2, y = box.y + box.height / 2
  let yaw = 0.15
  for (let view = 0; view < 4; view++) {
    // 在关闭教学接缝的默认视角下，依次将四处照片交界转到正面取样。
    const target = Math.PI * (0.25 + view / 2)
    await page.mouse.move(x, y)
    await page.mouse.down()
    await page.mouse.move(x + (target - yaw) / 0.009, y)
    await page.mouse.up()
    yaw = target
    const difference = await pot.evaluate((canvas: HTMLCanvasElement) => {
      const { width, height } = canvas
      const sample = document.createElement('canvas')
      sample.width = Math.round(0.014 * height)
      sample.height = Math.round(0.05 * height)
      const ctx = sample.getContext('2d')!
      function luminance(side: number) {
        const left = Math.round(width / 2 + side * 0.025 * height - sample.width / 2)
        ctx.clearRect(0, 0, sample.width, sample.height)
        ctx.drawImage(canvas, -left, -Math.round(0.80 * height))
        const { data } = ctx.getImageData(0, 0, sample.width, sample.height)
        let sum = 0
        for (let i = 0; i < data.length; i += 4) {
          if (data[i + 3] !== 255) throw Error('亮度取样超出素胎范围')
          sum += 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2]
        }
        return sum / (sample.width * sample.height)
      }
      return Math.abs(luminance(-1) - luminance(1))
    })
    expect(difference, '素胎在第 ' + (view + 1) + ' 处照片交界的亮度差（0–255）').toBeLessThan(20)
  }
  await btn(page, '复位视角').click()
}

test('旧版八片案卷在无 WebGL 的教室电脑继续拼合并复原整壶', async ({ page }) => {
  test.setTimeout(120000)
  const record: Journal = { entries: [] },
    state = blankState()
  function enter(action: Action) {
    const entry = { time: 1000 + record.entries.length, action }
    expect(applyEntry(state, entry)).toBe(true)
    record.entries.push(entry)
  }
  for (const id of allPieces) {
    const surface = fieldView(id).surface
    while (state.finds[id].exposed < 100)
      enter({
        type: 'sweep',
        id,
        paths: [guidedTrail(state.finds[id].depth ?? initialDepth(surface), surface)],
      })
    enter({ type: 'record', id })
    enter({ type: 'lift', id })
  }
  enter({ type: 'join', anchor: 1, moving: 0, pose: { x: 0, y: 0, yaw: 0, pitch: 0, roll: 0 } })
  enter({ type: 'place', anchor: 1, moving: 5, pose: { x: 0.8, y: 0.16, yaw: 24, pitch: 0, roll: 12 } })
  await page.addInitScript((old) => {
    const get = HTMLCanvasElement.prototype.getContext
    Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {
      value: function (this: HTMLCanvasElement, ...args: Parameters<typeof get>) {
        return String(args[0]).includes('webgl') ? null : Reflect.apply(get, this, args)
      },
    })
    Object.defineProperty(window, 'indexedDB', {
      get() {
        throw Error('课堂软件绘制模式')
      },
    })
    if (!localStorage.getItem('tanfang-majiayao-v1'))
      localStorage.setItem('tanfang-majiayao-v1', JSON.stringify(old))
  }, record)
  await page.goto('/?case=majiayao&spot=BS04#field')
  await expect(page.getByText('8 / 8 已提取')).toBeVisible()
  await btn(page, '放大全景').click()
  await page.getByRole('dialog').getByRole('button', { name: '探点 C4 BS07' }).click()
  await expect(page.locator('.mj-coordinate')).toContainText('BS07')
  await page.getByRole('link', { name: '前往拼合台' }).click()
  await expect(page.getByLabel('三维断口拼合工作台')).toHaveAttribute('data-renderer', 'software')
  await expect(page.locator('.mj-piece-tag')).toHaveCount(7)
  await expect(page.locator('.mj-count')).toContainText('8/8 件入室 · 1 次拼合')
  // Release over a non-neighbour in an isolated area. No gold preview or join should occur.
  const desk = await visibleTable(page),
    cap = desk.groups.find((g) => g.ids.includes(7))!,
    belly = desk.groups.find((g) => g.ids.includes(2))!
  const a = desk.grab(cap),
    b = desk.grab(belly)
  await page.mouse.move(a.x, a.y)
  await page.mouse.down()
  await page.mouse.move(b.x, b.y, { steps: 5 })
  await page.mouse.up()
  await expect(page.locator('.mj-fit-status')).toContainText('没有共享断口')
  await expect.poll(async () => (await savedJournal(page)).entries.length).toBe(record.entries.length + 1)
  await expect(page.locator('.mj-count')).toContainText('1 次拼合')
  await page.reload()
  for (const [moving, target] of [
    [3, 2],
    [0, 2],
    [4, 2],
    [5, 2],
    [7, 6],
    [6, 2],
  ])
    await dragJoin(page, moving, target)
  await expect(page.getByLabel('可旋转的复原彩陶壶')).toHaveAttribute('data-renderer', 'software')
  await checkFootShading(page)
  await btn(page, '显示接缝').click()
  await page.getByRole('link', { name: '阅读本次复原案卷' }).click()
  await expect(page.locator('.mj-events li')).toHaveCount(7)
  await page.reload()
  await expect(page.locator('.mj-events li')).toHaveCount(7)
})
for (const width of [1366, 1440]) {
  test('半山彩陶全流程 ' + width, async ({ page }, info) => {
    test.setTimeout(300000)
    const start = Date.now(),
      errors: string[] = []
    page.on('pageerror', (e) => errors.push(e.message))
    // Exercise the actual classroom constraint: only the course server is reachable.
    await page.route(
      (url) => /^https?:$/.test(url.protocol) && url.hostname !== '127.0.0.1',
      (route) => route.abort('internetdisconnected'),
    )
    await page.setViewportSize({ width, height: width === 1366 ? 768 : 900 })
    await page.goto('/#home')
    await page.getByRole('link', { name: /第一探方 · 马家窑/ }).click()
    const cover = page.getByRole('region', { name: '半山彩陶壶', exact: true })
    await expect(cover.getByRole('heading', { level: 1 })).toHaveText('半山彩陶壶')
    await expect(cover.getByText(/这件彩陶壶现藏于大都会艺术博物馆/)).toBeInViewport({ ratio: 1 })
    await expect(cover.getByText(/半山遗址位于甘肃广河县洮河西岸/)).toBeInViewport({ ratio: 1 })
    const background = page.getByRole('region', { name: '彩陶分期与陶片辨识' })
    await expect(background.getByText(/依四面原照建模/)).toBeVisible()
    const caption = page.locator('.mj-gallery figcaption')
    for (const [i, detail] of [/透过耳孔/, /正对镜头/, /下垂的弧纹/, /颈上画的是三角纹/].entries()) {
      await btn(page, '查看馆藏照片第 ' + (i + 1) + ' 面').click()
      const image = page.getByAltText('半山彩陶壶馆藏照片，第 ' + (i + 1) + ' 面')
      await expect(image).toHaveAttribute('src', './cases/majiayao/photos/' + catalog.museum.photos[i] + '.jpg')
      await expect(caption.getByText(detail)).toBeVisible()
    }
    await btn(page, '查看馆藏照片第 1 面').click()
    if (width === 1440) await shot(page, 'desktop-case')
    await page.getByRole('link', { name: '进入第一探方' }).click()
    const route = [4, 1, 0, 2, 3, 5, 6, 7].map((id) => catalog.pieces[id])
    const mini = page.getByRole('group', { name: '立体布方记录' })
    await expect(mini.getByRole('button')).toHaveCount(8)
    await btn(page, '放大全景').click()
    const overview = page.getByRole('dialog', { name: '半山探方全景' })
    const map = overview.getByRole('group', { name: '放大的立体探方' })
    const beforeMap = await map.screenshot()
    await map.press('ArrowRight')
    expect(beforeMap.equals(await map.screenshot())).toBe(false)
    if (width === 1366) await shot(page, 'projector-overview')
    await overview.getByRole('button', { name: '探点 A2 BS03' }).click()
    await expect(overview).toHaveCount(0)
    await expect(page.locator('.mj-coordinate')).toContainText('BS03')
    await expect(page.getByText(/A2 是当前探点的格号/)).toBeVisible()
    await mini.getByRole('button', { name: '探点 C1 BS05' }).click()
    await expect(page.locator('.mj-coordinate')).toContainText('BS05')
    for (const [i, p] of route.entries()) {
      if (i) await btn(page, '前往下一探点').click()
      const ground = page.getByLabel('半山探方清扫土面')
      await expect(ground).toHaveAttribute('data-ready', 'true')
      const bar = page.getByRole('progressbar', { name: '陶面出露' })
      const r = (await ground.boundingBox())!
      await page.mouse.move(r.x + r.width * 0.38, r.y + r.height * 0.49)
      await page.mouse.down()
      await page.mouse.move(r.x + r.width * 0.63, r.y + r.height * 0.49, { steps: 8 })
      if (!i) {
        await page.mouse.move(r.x + r.width + 10, r.y + r.height * 0.5)
        await expect.poll(() => journal(page)).toBeGreaterThan(0)
        const log = await journal(page),
          before = await bar.getAttribute('value')
        await page.mouse.move(r.x + r.width * 0.33, r.y + r.height * 0.67, { steps: 5 })
        await page.mouse.up()
        expect(await journal(page)).toBe(log)
        expect(await bar.getAttribute('value')).toBe(before)
        await page.reload()
        await expect(ground).toHaveAttribute('data-ready', 'true')
        expect(await bar.getAttribute('value')).toBe(before)
        await mini.getByRole('button', { name: '探点 B4 BS04' }).click()
        await expect(page.locator('.mj-coordinate')).toContainText('BS04')
        await mini.getByRole('button', { name: '探点 C1 BS05' }).click()
        await expect(ground).toHaveAttribute('data-ready', 'true')
        expect(await bar.getAttribute('value')).toBe(before)
        await expect(mini.getByRole('button', { name: '探点 C1 BS05' })).toHaveAttribute(
          'aria-description',
          '清扫中',
        )
        if (width === 1366) await shot(page, 'projector-field')
      } else await page.mouse.up()
      const dialog = page.getByRole('dialog', { name: p.id + ' · ' + p.name })
      for (let j = 0; j < 32 && !(await dialog.isVisible()); j++) {
        if (await btn(page, '辅助清扫').isEnabled()) await btn(page, '辅助清扫').click()
        else break
      }
      await expect(dialog).toBeVisible()
      await expect(dialog.getByText(p.lesson)).toBeVisible()
      const model = page.getByLabel('可旋转的出土陶片')
      await expect(model).toHaveAttribute('data-renderer', /webgl|software/)
      if (i === 1 && width === 1366) {
        const original = await model.screenshot()
        await model.press('ArrowRight')
        expect(original.equals(await model.screenshot())).toBe(false)
        await shot(page, 'projector-sherd')
      }
      await btn(page, '返回探方').click()
      await btn(page, '登记出土位置').click()
      await btn(page, '提取陶片').click()
      await expect(page.getByText(i + 1 + ' / 8 已提取')).toBeVisible()
    }
    await page.getByRole('link', { name: '前往拼合台' }).click()
    const stage = page.getByLabel('三维断口拼合工作台')
    await expect(page.getByText(/再侧过来看器壁/)).toBeVisible()
    await expect(stage).toHaveAttribute('data-renderer', /webgl|software/)
    await expect(page.locator('.mj-piece-tag')).toHaveCount(8)
    await expect(page.getByRole('combobox')).toHaveCount(0)
    if (width === 1366) await shot(page, 'projector-bench')
    const { groups, grab, box } = await visibleTable(page)
    const base = groups.find((g) => g.ids.includes(0))!,
      cap = groups.find((g) => g.ids.includes(5))!
    const from = grab(base),
      to = grab(cap)
    await page.mouse.move(from.x, from.y)
    await page.mouse.down()
    await page.mouse.move(to.x, to.y, { steps: 8 })
    // Crossing the board boundary ends the gesture without committing a fit.
    await page.mouse.move(box.x + box.width + 12, box.y + box.height * 0.53)
    await page.mouse.move(box.x + box.width * 0.6, box.y + box.height * 0.55)
    await page.mouse.up()
    await expect.poll(async () => (await savedJournal(page)).entries.at(-1)?.action.type).toBe('table-drop')
    await expect(page.locator('.mj-count')).toContainText('0 次拼合')
    const dropped = await savedJournal(page)
    await page.reload()
    await expect(stage).toHaveAttribute('data-renderer', /webgl|software/)
    expect(await savedJournal(page)).toEqual(dropped)
    const current = await visibleTable(page),
      ear = current.groups.find((g) => g.ids.includes(1))!,
      grip = current.grab(ear)
    await page.mouse.move(grip.x, grip.y)
    await page.mouse.down({ button: 'right' })
    await page.mouse.move(grip.x + 27, grip.y - 15, { steps: 4 })
    await page.mouse.up({ button: 'right' })
    await expect.poll(async () => (await savedJournal(page)).entries.length).toBe(dropped.entries.length + 1)
    const turned = await savedJournal(page)
    const turn = turned.entries.at(-1)!.action
    if (turn.type !== 'table-drop') throw Error('翻面后应保存陶片的空间位置和朝向')
    expect(turn.ids).toEqual(ear.ids)
    expect(turn.pose.yaw).not.toBe(ear.pose.yaw)
    expect(turn.pose.pitch).not.toBe(ear.pose.pitch)
    await page.mouse.move(box.x + 12, box.y + 15)
    await page.mouse.down()
    await page.mouse.move(box.x + 90, box.y + 27, { steps: 5 })
    await page.mouse.up()
    await page.mouse.wheel(0, -180)
    await expect(page.getByLabel('桌面缩放')).not.toHaveText('100%')
    await btn(page, '全桌视角').click()
    await expect(page.getByLabel('桌面缩放')).toHaveText('100%')
    expect(await savedJournal(page)).toEqual(turned)
    // Build two independent groups first and then join those groups.
    for (const [moving, target] of [
      [0, 1],
      [3, 2],
      [1, 2],
      [4, 2],
      [5, 2],
      [7, 6],
      [6, 2],
    ]) {
      await dragJoin(page, moving, target)
      if (moving === 3) {
        await page.reload()
        await expect(page.locator('.mj-piece-tag')).toHaveCount(6)
      }
    }
    await expect(page.getByRole('heading', { name: '八片合拢，整壶复原' })).toBeVisible()
    const pot = page.getByLabel('可旋转的复原彩陶壶')
    await expect(pot).toHaveAttribute('data-renderer', /webgl|software/)
    await checkFootShading(page)
    const plain = await pot.screenshot()
    await btn(page, '显示接缝').click()
    expect(plain.equals(await pot.screenshot())).toBe(false)
    await btn(page, '查看馆藏照片第 3 面').click()
    await expect(page.getByAltText('半山彩陶壶馆藏照片，第 3 面')).toBeVisible()
    await shot(page, 'restored-' + width)
    await page.getByRole('link', { name: '阅读本次复原案卷' }).click()
    await expect(page.locator('.mj-events li')).toHaveCount(7)
    await page.reload()
    await expect(page.locator('.mj-events li')).toHaveCount(7)
    await page.goto('/#home')
    await page.getByRole('link', { name: /第一探方 · 马家窑/ }).click()
    await expect(page.getByRole('link', { name: '观看复原整壶' })).toBeVisible()
    expect(errors).toEqual([])
    info.annotations.push({
      type: '全程自动操作耗时',
      description: Math.round((Date.now() - start) / 1000) + ' 秒',
    })
    console.log('半山彩陶 ' + width + ' 自动操作全程 ' + Math.round((Date.now() - start) / 1000) + ' 秒')
  })
}
