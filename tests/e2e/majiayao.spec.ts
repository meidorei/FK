import { expect, test, type Page } from '@playwright/test'
import { mkdir } from 'node:fs/promises'
import { resolve } from 'node:path'
import { openDirectory, withH690 } from './case-catalog'
import catalog from '../../public/cases/majiayao/case.json' with { type: 'json' }
import { approachSeam, dragJoin, excavatedJournal, seedTable, visibleTable, savedJournal } from './majiayao-table'
import { projectPoint } from '../../src/majiayao/table'
import { allPieces, fieldView, outerRadius } from '../../src/majiayao/vessel'

const btn = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
async function takePiece(page: Page, id: string) {
  const tags = page.locator('.mj-piece-tag'), before = await tags.count()
  await page.getByRole('button', { name: new RegExp('^取出 ' + id + ' ') }).click()
  await expect(tags).toHaveCount(before + 1)
  await expect(page.locator('.mj-piece-tag.active')).toContainText(id)
}
test.use({ actionTimeout: 10000 })

test.describe('半山窄屏清扫', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } })
  test('跟随余土圈从 97% 补刷到出露，观察后可直接登记并回到下一片', async ({ page }) => {
    await page.goto('/?case=majiayao#field')
    const soil = page.getByLabel('半山探方清扫土面')
    const bar = page.locator('progress[aria-label="陶面出露"]')
    const value = async () => Number(await bar.getAttribute('value'))
    await expect(page.getByText('从这里轻扫')).toBeInViewport({ ratio: 1 })
    for (let i = 0; i < 20 && await value() < 90; i++) await btn(page, '辅助清扫').tap()
    expect(await value()).toBe(97)
    await expect(btn(page, '登记出土位置')).toBeDisabled()
    const instruction = page.locator('.mj-instruction')
    await expect(instruction).toContainText('个清扫点')
    const ring = page.locator('.mj-soil-ring')
    const before = await instruction.innerText()
    await page.reload()
    await expect(instruction).toHaveText(before)
    await btn(page, '放大土面').tap()
    await btn(page, '放大土面').tap()
    await btn(page, '缩回 1×').tap()
    let at99 = false
    for (let i = 0; i < 35 && await value() < 100; i++) {
      if (await value() === 99) at99 = true
      await expect(ring).toBeInViewport({ ratio: 1 })
      const box = (await ring.boundingBox())!
      await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2)
    }
    expect(at99).toBe(true)
    await expect(bar).toHaveAttribute('value', '100')
    await expect(ring).toHaveCount(0)
    await expect(btn(page, '返回探方')).toBeInViewport({ ratio: 1 })
    await btn(page, '返回探方').tap()
    await expect(btn(page, '登记出土位置')).toBeInViewport({ ratio: 1 })
    await expect(soil).toHaveCSS('touch-action', 'auto')
    await page.evaluate(() => window.scrollTo(0, 0))
    await btn(page, '去登记').tap()
    await expect(btn(page, '登记出土位置')).toBeInViewport({ ratio: 1 })
    await btn(page, '登记出土位置').tap()
    await btn(page, '提取陶片').tap()
    await btn(page, '前往下一探点').tap()
    await expect(page.locator('.mj-coordinate')).toContainText('BS02')
    await expect(soil).toHaveCSS('touch-action', 'none')
    await expect(soil).toBeInViewport({ ratio: 1 })
  })
})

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
  await expect(page.locator('.mj-piece-tag')).toHaveCount(0)
  await takePiece(page, 'BS05')
  await expect(page.locator('.mj-piece-tag')).toHaveCount(1)
  await btn(page, '旋转').click()
  await btn(page, '翻面 180°').click()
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

for (const software of [false, true]) {
  const renderer = software ? 'software' : 'webgl'
  test('BS01 平底与侧壁的素胎明暗连续 ' + renderer, async ({ page }) => {
    await page.setViewportSize({ width: 1366, height: 768 })
    await seedTable(page, excavatedJournal([0]), software)
    await page.goto('/?case=majiayao&spot=BS01#field')
    await btn(page, '查看陶片 3D 模型').click()
    const model = page.getByLabel('可旋转的出土陶片')
    await expect(model).toHaveAttribute('data-renderer', renderer)
    for (let i = 0; i < 8; i++) await model.press('ArrowUp')
    const [w, h] = await model.evaluate((c: HTMLCanvasElement) => [c.width, c.height])
    const camera = { ...fieldView(0), pitch: -1.5 }
    const center = projectPoint([0, -1, 0], camera, w, h)
    const rim = Array.from({ length: 72 }, (_, i) => {
      const angle = (i + 0.5) * Math.PI / 36, r = outerRadius(0, angle)
      const [x, y] = projectPoint([r * Math.sin(angle), -1, r * Math.cos(angle)], camera, w, h)
      const length = Math.hypot(x - center[0], y - center[1])
      return { x, y, nx: (x - center[0]) / length, ny: (y - center[1]) / length }
    })
    const difference = await model.evaluate(async (canvas: HTMLCanvasElement, rim) => {
      await new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done())))
      const copy = document.createElement('canvas')
      copy.width = canvas.width
      copy.height = canvas.height
      const ctx = copy.getContext('2d')!
      ctx.drawImage(canvas, 0, 0)
      const { data } = ctx.getImageData(0, 0, copy.width, copy.height)
      const density = copy.height / canvas.clientHeight
      // 每处跨底缘取样。四分之三分位数能发现成圈的明暗跳变，同时允许陶胎上有个别深色斑点。
      const jumps = rim.map(({ x, y, nx, ny }) => {
        function luminance(side: number) {
          let sum = 0
          for (let t = -2; t <= 2; t++) {
            const px = Math.floor(x + density * (side * nx - t * ny))
            const py = Math.floor(y + density * (side * ny + t * nx))
            const k = 4 * (py * copy.width + px)
            if (data[k + 3] !== 255) throw Error('底缘取样超出陶面')
            sum += 0.2126 * data[k] + 0.7152 * data[k + 1] + 0.0722 * data[k + 2]
          }
          return sum / 5
        }
        return Math.abs(luminance(1.5) - luminance(-1.5))
      }).sort((a, b) => a - b)
      return jumps[Math.floor(jumps.length * 0.75)]
    }, rim)
    expect(difference, '底缘两侧的亮度差（0–255）').toBeLessThan(15)
  })
}

test('旧版八片案卷在无 WebGL 的教室电脑继续拼合并复原整壶', async ({ page }) => {
  test.setTimeout(120000)
  const record = excavatedJournal(allPieces, [
    { type: 'join', anchor: 1, moving: 0, pose: { x: 0, y: 0, yaw: 0, pitch: 0, roll: 0 } },
    { type: 'place', anchor: 1, moving: 5, pose: { x: 0.8, y: 0.16, yaw: 24, pitch: 0, roll: 12 } },
  ])
  await seedTable(page, record, true)
  await page.goto('/?case=majiayao&spot=BS04#field')
  await expect(page.getByText('8 / 8 已提取')).toBeVisible()
  await btn(page, '放大全景').click()
  await page.getByRole('dialog').getByRole('button', { name: '探点 C4 BS07' }).click()
  await expect(page.locator('.mj-coordinate')).toContainText('BS07')
  await page.getByRole('link', { name: '前往拼合台' }).click()
  await expect(page.getByLabel('三维断口拼合工作台')).toHaveAttribute('data-renderer', 'software')
  await expect(page.locator('.mj-piece-tag')).toHaveCount(0)
  await expect(page.locator('.mj-tray')).toContainText('盘中 7 组 · 台上 0 组')
  await expect(page.getByRole('button', { name: /取出 BS01 .*BS02/ })).toBeVisible()
  for (const id of ['BS03', 'BS04', 'BS01', 'BS05', 'BS06', 'BS07', 'BS08']) await takePiece(page, id)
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
  await expect(page.locator('.mj-fit-preview')).toHaveCount(0)
  await page.mouse.up()
  await expect(page.locator('.mj-fit-status')).toContainText('没有共享断口')
  await expect.poll(async () => (await savedJournal(page)).entries.length).toBe(record.entries.length + 7 + 1)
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
    await openDirectory(page, '/#home')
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
      const exposure = page.locator('progress[aria-label="陶面出露"]')
      for (let j = 0; j < 32 && (await exposure.getAttribute('value')) !== '100'; j++)
        await btn(page, '辅助清扫').click()
      await expect(exposure).toHaveAttribute('value', '100')
      await expect(dialog).toBeVisible()
      await expect(btn(page, '返回探方')).toBeInViewport({ ratio: 1 })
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
      await expect(btn(page, '去登记')).toBeVisible()
      await expect(btn(page, '登记出土位置')).toBeInViewport({ ratio: 1 })
      await btn(page, '登记出土位置').click()
      await btn(page, '提取陶片').click()
      await expect(page.getByText(i + 1 + ' / 8 已提取')).toBeVisible()
      if (i < 2) {
        await page.getByRole('link', { name: '前往拼合台' }).click()
        const back = page.getByRole('link', { name: '返回发掘现场，再取一片来比对' })
        if (i === 0) {
          await page.reload()
          await expect(page.getByRole('heading', { name: '翻看第一片陶片' })).toBeVisible()
          await expect(page.locator('.mj-empty-mat')).toContainText('从右侧标本盘取一片陶片')
          await expect(page.locator('.mj-piece-tag')).toHaveCount(0)
          await takePiece(page, p.id)
          await page.reload()
          await expect(page.locator('.mj-piece-tag')).toHaveCount(1)
          await expect(page.locator('.mj-fit-status')).toContainText('这片已入室，可以先翻看')
          await expect(page.getByText('拖动陶片试拼', { exact: false })).toHaveCount(0)
          await btn(page, '旋转').click()
          await btn(page, '翻面 180°').click()
          if (width === 1366) await shot(page, 'projector-single-return')
          await btn(page, '摆正陶片').click()
          await page.keyboard.press('Escape')
          await back.click()
        } else {
          await expect(back).toHaveCount(0)
          await expect(page.locator('.mj-tray')).toContainText('盘中 1 组 · 台上 1 组')
          await takePiece(page, p.id)
          await expect(page.locator('.mj-fit-status')).toContainText('沿黑彩找邻片')
          await page.getByRole('link', { name: '发掘现场', exact: true }).click()
        }
        await expect(page.locator('.mj-coordinate')).toContainText(route[i + 1].id)
      } else if (i < route.length - 1) await btn(page, '前往下一探点').click()
    }
    await page.getByRole('link', { name: '前往拼合台' }).click()
    const stage = page.getByLabel('三维断口拼合工作台')
    await expect(page.getByText(/再侧过来看器壁/)).toBeVisible()
    await expect(stage).toHaveAttribute('data-renderer', /webgl|software/)
    await expect(page.locator('.mj-piece-tag')).toHaveCount(2)
    await expect(page.locator('.mj-tray-well img')).toHaveCount(8)
    if (width === 1366) await shot(page, 'bench-two-pieces')
    for (const p of route.slice(2)) await takePiece(page, p.id)
    await expect(page.locator('.mj-piece-tag')).toHaveCount(8)
    await expect(page.getByRole('combobox')).toHaveCount(0)
    if (width === 1366) {
      await shot(page, 'projector-bench')
      await btn(page, '旋转').click()
      await expect(page.getByRole('group', { name: '旋转方向' }).getByRole('button')).toHaveCount(3)
      await shot(page, 'bench-rotation-rings')
      await btn(page, '收起旋转').click()
    }
    const { groups, grab, box } = await visibleTable(page)
    const base = groups.find((g) => g.ids.includes(0))!,
      cap = groups.find((g) => g.ids.includes(5))!
    const from = grab(base),
      to = grab(cap)
    await page.mouse.move(from.x, from.y)
    await page.mouse.down()
    await page.mouse.move(to.x, to.y, { steps: 8 })
    await expect(page.locator('.mj-fit-preview')).toHaveCount(0)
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
      if (moving === 1) {
        const { count } = await approachSeam(page, moving, target)
        if (width === 1366) await shot(page, 'bench-fit-preview')
        await page.mouse.up()
        await expect(page.locator('.mj-count')).toContainText(count + 1 + ' 次拼合')
      } else await dragJoin(page, moving, target)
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
    await btn(page, '复查接缝 · 选做').click()
    const pair = page.getByLabel('可旋转的两片陶片')
    await expect(pair).toHaveAttribute('data-renderer', /webgl|software/)
    await expect(btn(page, '显示接缝')).toHaveCount(0)
    const separated = await pair.screenshot()
    await btn(page, '合拢对照').click()
    expect(separated.equals(await pair.screenshot())).toBe(false)
    await page.getByRole('button', { name: /胎色接近/ }).click()
    await expect(page.getByText(/仍需找到能接上/)).toBeVisible()
    await page.getByRole('button', { name: /断口的凹凸互补/ }).click()
    await expect(page.getByText(/遇到素面陶片/)).toBeVisible()
    await page.getByLabel('选择已拼合的接缝').selectOption('6')
    await expect(page.getByText(/这是你第 7 次拼合/)).toBeVisible()
    await btn(page, '返回整壶与原照').click()
    await expect(pot).toBeVisible()
    await page.getByRole('link', { name: '阅读本次复原案卷' }).click()
    await btn(page, '看登记与拼合经过').click()
    await expect(page.getByRole('heading', { name: '陶片登记册' })).toBeFocused()
    await expect(page.locator('.mj-events li')).toHaveCount(7)
    await page.reload()
    await expect(page.locator('.mj-events li')).toHaveCount(7)
    await page.getByRole('link', { name: '返回探方列表' }).click()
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
