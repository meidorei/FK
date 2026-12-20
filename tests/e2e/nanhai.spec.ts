import { expect, test, type Page, type CDPSession } from '@playwright/test'
import { openDirectory } from './case-catalog'

type World = [number, number, number]
type View = { x: number; z: number; h: number; yaw: number; pitch: number }
type Pixel = { x: number; y: number }
const ZERO: World = [0, 0.17, 0],
  WOOD: World = [0.7, 0.1, 1.6],
  PIN: World = [1.13, 0.124, 1.68],
  RIM: World = [-0.6, 0.1, 3.3]
const PATCH: World = [-0.88, 0.1, 3.26],
  LOOSE: World = [-1.21, 0.065, 3.18],
  BASKET: World = [-0.52, 0.25, 0.09]
const wall = (u: number, v: number): World => [-1.09 + 0.6 * u, 0.228 - 0.217 * v, 3.415]
const bed = (u: number, v: number): World => [-1.09 + 0.6 * u, 0.085, 3.035 + 0.475 * v]
const normalAngle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))
const button = (p: Page, label: string) => p.getByRole('button', { name: label, exact: true })
async function withoutGL(p: Page) {
  await p.addInitScript(() => {
    const get = HTMLCanvasElement.prototype.getContext
    Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {
      value: function (this: HTMLCanvasElement, ...args: Parameters<typeof get>) {
        return args[0].includes('webgl') ? null : Reflect.apply(get, this, args)
      },
    })
    Object.defineProperty(window, 'indexedDB', { value: undefined })
  })
}
class Diver {
  constructor(
    readonly page: Page,
    readonly touch: boolean,
    readonly cdp: CDPSession,
  ) {}
  canvas() {
    return this.page.getByLabel('第一人称水下视野')
  }
  async step(name: string) {
    await expect(this.page.getByLabel('潜水手板')).toHaveAttribute('data-step', name)
  }
  async use(name: string) {
    const b = button(this.page, name)
    if (this.touch) await b.tap()
    else await b.click()
  }
  async turbidity(high: boolean) {
    const switcher = button(this.page, '高浑浊')
    if ((await switcher.getAttribute('aria-pressed')) !== String(high)) await this.use('高浑浊')
  }
  taskToggle() {
    return this.page.getByRole('button', { name: /^任务清单/ })
  }
  async setTasksOpen(open: boolean) {
    const toggle = this.taskToggle()
    if ((await toggle.getAttribute('aria-expanded')) !== String(open)) {
      if (this.touch) await toggle.tap()
      else await toggle.click()
    }
    await expect(toggle).toHaveAttribute('aria-expanded', String(open))
  }
  async expectTask(name: string, complete: boolean) {
    await this.setTasksOpen(true)
    await expect(
      this.page.getByRole('list', { name: '本潜任务' }).getByRole('button', { name: new RegExp('^' + name) }),
    ).toHaveAttribute('data-complete', String(complete))
    await this.setTasksOpen(false)
  }
  async pickTask(name: string) {
    await this.setTasksOpen(true)
    const b = this.page
      .getByRole('list', { name: '本潜任务' })
      .getByRole('button', { name: new RegExp('^' + name) })
    if (this.touch) await b.tap()
    else await b.click()
    await expect(this.taskToggle()).toHaveAttribute('aria-expanded', 'false')
  }
  async placeBaseline() {
    await this.swim(-0.24, -0.73, 0.94, ZERO)
    await this.hit([0, 0.077, 0])
    await this.use('固定基线零端')
    await this.step('orient')
    await this.swim(-0.08, 3.29, 0.94, [0, 0.077, 4])
    await this.hit([0, 0.077, 4])
    await this.use('固定四米端')
  }
  async placeFrameAndScale() {
    await this.hit([-0.81, 0.085, 3.27])
    await this.use('放下方格框')
    await this.step('scale')
    await this.hit([-0.77, 0.066, 3.005])
    await this.use('放入比例尺')
  }
  async measureWood() {
    await this.swim(0.23, 0.85, 0.94, WOOD)
    await this.use('搭尺在断木上')
    await this.step('woodTape')
    await this.look([0, 0.09, 1.55])
    const read = this.page.getByRole('button', { name: /^登记读数/ })
    await expect(read).toBeDisabled()
    await expect(this.page.getByRole('status')).toContainText('尺带还斜着，往四米端移')
    await this.hit([0, 0.091, 1.6])
    await expect(this.page.locator('.nh-right-angle')).toHaveCount(1)
    await expect(read).toBeEnabled()
    await this.read()
  }
  async measureRim() {
    await this.swim(-0.17, 2.55, 0.95, RIM)
    await this.use('搭尺在瓷沿断口')
    await this.step('rimTape')
    await this.look([0, 0.09, 3.27])
    await this.hit([0, 0.091, 3.3])
    await this.read()
  }
  async view(): Promise<View> {
    return this.page.evaluate(() => {
      window.dispatchEvent(new Event('blur'))
      return JSON.parse(sessionStorage.getItem('tanfang-nanhai-dive-view-1')!)
    })
  }
  async drag(points: Pixel[]) {
    if (this.touch) {
      for (const [i, q] of points.entries())
        await this.cdp.send('Input.dispatchTouchEvent', {
          type: i ? 'touchMove' : 'touchStart',
          touchPoints: [q],
        })
      await this.cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    } else {
      await this.page.mouse.move(points[0].x, points[0].y)
      await this.page.mouse.down()
      for (const q of points.slice(1)) await this.page.mouse.move(q.x, q.y, { steps: 3 })
      await this.page.mouse.up()
    }
  }
  async rotate(yaw: number, pitch: number) {
    await this.canvas().scrollIntoViewIfNeeded()
    for (let k = 0; k < 14; k++) {
      const p = await this.view(),
        dy = normalAngle(yaw - p.yaw),
        dp = pitch - p.pitch
      if (Math.abs(dy) < 0.024 && Math.abs(dp) < 0.024) return
      const r = (await this.canvas().boundingBox())!
      const blank = await this.canvas().evaluate((c) => {
        const r = c.getBoundingClientRect()
        for (const v of [0.23, 0.35, 0.63, 0.48, 0.75, 0.16])
          for (const u of [0.36, 0.62, 0.22, 0.77, 0.5, 0.12, 0.86]) {
            const x = r.x + r.width * u,
              y = r.y + r.height * v
            if (document.elementFromPoint(x, y) === c) return { x, y }
          }
        throw Error('找不到可拖动的空白水域')
      })
      const dx = Math.max(-r.width * 0.29, Math.min(r.width * 0.29, dy / 0.005)),
        sy = Math.max(-r.height * 0.18, Math.min(r.height * 0.18, -dp / 0.005))
      await this.drag([
        blank,
        {
          x: Math.max(r.x + 2, Math.min(r.x + r.width - 2, blank.x + dx)),
          y: Math.max(r.y + 2, Math.min(r.y + r.height - 2, blank.y + sy)),
        },
      ])
    }
    throw Error('未能以拖动视角转向 ' + yaw + ' / ' + pitch + '，实际 ' + JSON.stringify(await this.view()))
  }
  async look(point: World) {
    const p = await this.view(),
      dx = point[0] - p.x,
      dz = point[2] - p.z
    await this.rotate(
      Math.atan2(dx, dz),
      Math.max(-1.49, Math.min(0.5, Math.atan2(point[1] - p.h, Math.hypot(dx, dz)))),
    )
  }
  async swim(x: number, z: number, h: number, point: World) {
    for (let pass = 0; pass < 4; pass++) {
      const p = await this.view(),
        dh = h - p.h
      if (Math.abs(dh) > 0.1) {
        for (let n = 0; n < Math.max(1, Math.round(Math.abs(dh) / 0.15)); n++)
          await this.use(dh < 0 ? '下潜' : '上浮')
      }
      const q = await this.view(),
        dx = x - q.x,
        dz = z - q.z,
        d = Math.hypot(dx, dz)
      if (d < 0.145 && Math.abs(h - q.h) < 0.14) break
      if (d >= 0.145) {
        await this.rotate(Math.atan2(dx, dz), -0.65)
        for (let n = 0; n < Math.max(1, Math.round(d / 0.23)); n++) await this.use('向前游动')
      }
    }
    await this.look(point)
  }
  async screen(point: World) {
    const p = await this.view(),
      r = (await this.canvas().boundingBox())!
    const dx = point[0] - p.x,
      dz = point[2] - p.z,
      y = point[1] - p.h,
      along = Math.sin(p.yaw) * dx + Math.cos(p.yaw) * dz
    const d = Math.sin(p.pitch) * y + Math.cos(p.pitch) * along
    return {
      x: r.x + r.width / 2 + (r.height * 0.94 * (Math.cos(p.yaw) * dx - Math.sin(p.yaw) * dz)) / d,
      y: r.y + r.height / 2 - (r.height * 0.94 * (Math.cos(p.pitch) * y - Math.sin(p.pitch) * along)) / d,
    }
  }
  async hit(point: World) {
    await this.canvas().scrollIntoViewIfNeeded()
    const q = await this.screen(point)
    if (this.touch) await this.page.touchscreen.tap(q.x, q.y)
    else await this.page.mouse.click(q.x, q.y)
  }
  async stroke(pts: World[]) {
    await this.canvas().scrollIntoViewIfNeeded()
    const pp = []
    for (const p of pts) pp.push(await this.screen(p))
    await this.drag(pp)
  }
  async read() {
    const b = this.page.getByRole('button', { name: /^登记读数/ })
    if (this.touch) await b.tap()
    else await b.click()
  }
  async sketch() {
    await this.use('用方格草图记录')
    await expect(this.page.locator('.nh-lesson')).toContainText(/画下清泥前的原貌|补画清泥后的剖面/)
    await expect(this.page.locator('.nh-lesson')).not.toContainText('按快门')
    if (!this.touch) {
      await expect(button(this.page, '收录草图')).toBeInViewport({ ratio: 1 })
      if ((await this.page.getByLabel('潜水手板').getAttribute('data-step')) === 'after')
        await expect(this.page.getByText('灰线是清泥前的草图')).toBeVisible()
    }
    const el = this.page.getByLabel('方格草图绘图区')
    if (!this.touch) {
      await el.focus()
      const yaw = (await this.view()).yaw
      await el.press('ArrowRight')
      expect((await this.view()).yaw).toBe(yaw)
      await el.press('Escape')
      await expect(this.canvas()).toBeFocused()
    }
    const draw = async (points: [number, number][]) => {
      await el.scrollIntoViewIfNeeded()
      const r = (await el.boundingBox())!
      await this.drag(points.map(([u, v]) => ({ x: r.x + r.width * u, y: r.y + r.height * v })))
    }
    await draw([
      [0.54, 0.48],
      [0.58, 0.36],
      [0.7, 0.34],
      [0.78, 0.41],
    ])
    if (!this.touch) await expect(this.canvas()).toBeFocused()
    await this.use('虚线 · 待查')
    await expect(button(this.page, '虚线 · 待查')).toHaveAttribute('aria-pressed', 'true')
    await draw([
      [0.17, 0.66],
      [0.27, 0.65],
      [0.3, 0.76],
      [0.21, 0.79],
      [0.17, 0.68],
    ])
    await this.use('收录草图')
  }
}
for (const touch of [false, true]) {
  test((touch ? '触屏' : '桌面') + ' · 手板逐步讲解，清单收放保留视野，可自由选记钢钎和摆放工具', async ({ browser }) => {
    const ctx = await browser.newContext({
      baseURL: 'http://127.0.0.1:4173',
      viewport: touch ? { width: 390, height: 844 } : { width: 1440, height: 900 },
      hasTouch: touch,
      isMobile: touch,
      reducedMotion: 'reduce',
    })
    try {
      const p = await ctx.newPage(),
        d = new Diver(p, touch, await ctx.newCDPSession(p))
      if (touch) await withoutGL(p)
      await p.goto('/?case=nanhai#dive')
      await d.step('zero')
      const toggle = d.taskToggle()
      const list = p.getByRole('list', { name: '本潜任务' })
      await expect(toggle).toHaveAttribute('aria-expanded', 'false')
      await expect(toggle).toContainText(/主项\s*0\s*\/\s*9/)
      await expect(list).toBeHidden()
      const guide = p.locator('.nh-lesson')
      const map = p.getByRole('region', { name: '现场测绘图' }).getByRole('img')
      await expect(guide.getByRole('heading', { name: '在绳脚旁固定零端' })).toBeInViewport({ ratio: 1 })
      await expect(guide).toContainText('第 1 / 2 步')
      await expect(guide.locator('p')).toHaveText(/沿导向绳下潜.*固定基线零端/)
      await expect(p.getByLabel('潜水手板')).not.toContainText(/现在做什么|为什么|手板记录/)
      await expect(p.getByRole('status')).toBeInViewport({ ratio: 1 })
      await expect(map).toBeVisible()
      const mapPosition = await map.boundingBox()
      const station = (await p.getByRole('region', { name: '潜水作业面' }).boundingBox())!
      const instruments = p.locator('.nh-dive-instruments button')
      const tops = await instruments.evaluateAll((buttons) => buttons.map((b) => b.getBoundingClientRect().top))
      expect(new Set(tops).size).toBe(1)
      if (!touch) {
        await expect(map).toBeInViewport({ ratio: 1 })
        const workbook = (await p.locator('.nh-workbook').boundingBox())!
        expect(workbook.height).toBeCloseTo(station.height, 0)
        await expect(p.locator('#dive-keys')).toBeInViewport({ ratio: 1 })
      }
      expect(await p.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(p.viewportSize()!.width)
      await p.screenshot({ path: 'specs/nanhai/evidence/dive-guide-' + (touch ? '390' : '1440') + '.png' })
      await expect(p.locator('main.nh-dive [aria-expanded], main.nh-dive details')).toHaveCount(1)
      await expect(p.getByRole('button', { name: /开启教学|关闭教学/ })).toHaveCount(0)
      const scene = (await d.canvas().boundingBox())!
      const control = (await toggle.boundingBox())!
      if (touch) expect(control.y).toBeGreaterThanOrEqual(scene.y + scene.height)
      else expect(control.x).toBeGreaterThanOrEqual(scene.x + scene.width)
      const { x, z, h, yaw, pitch } = await d.view()
      if (touch) await d.setTasksOpen(true)
      else await toggle.press('Enter')
      await expect(list.getByRole('button')).toHaveCount(10)
      await expect(list.getByText(/两处都要登记/)).toBeVisible()
      await expect(guide.locator('p')).toBeVisible()
      await expect(guide).toContainText('固定基线零端')
      expect(await d.canvas().boundingBox()).toEqual(scene)
      if (!touch) expect(await map.boundingBox()).toEqual(mapPosition)
      if (touch) {
        const last = list.getByRole('button', { name: /^回收交接/ })
        await last.scrollIntoViewIfNeeded()
        await expect(last).toBeInViewport()
        await d.setTasksOpen(false)
      } else {
        await p.screenshot({ path: 'specs/nanhai/evidence/dive-tasks-1440.png' })
        const first = list.getByRole('button').first()
        await first.press('ArrowDown')
        await first.press('Escape')
        await expect(toggle).toBeFocused()
      }
      await expect(toggle).toHaveAttribute('aria-expanded', 'false')
      await expect(list).toBeHidden()
      expect(await d.view()).toMatchObject({ x, z, h, yaw, pitch })
      await d.swim(0.72, 0.99, 0.93, PIN)
      const mark = button(p, '标记钢钎入木处')
      await expect(mark).toBeVisible({ timeout: 2200 })
      await expect(button(p, '侧光')).toHaveAttribute('aria-pressed', 'false')
      const shaft: World = [1.244, 0.356, 1.751]
      if (touch) {
        const start = await d.screen(PIN)
        const before = await d.view()
        await d.drag([start, { x: start.x + 42, y: start.y }])
        expect(Math.abs((await d.view()).yaw - before.yaw)).toBeGreaterThan(0.15)
        await d.expectTask('钢钎观察', false)
        await d.look(PIN)
      } else {
        const start = await d.screen(shaft)
        await d.drag([start, { x: start.x + 26, y: start.y - 8 }, start])
        await d.expectTask('钢钎观察', false)
      }
      const pose = await d.view()
      if (touch) await mark.locator('span').tap()
      else await d.hit(shaft)
      await d.expectTask('钢钎观察', true)
      await expect(button(p, '侧光')).toHaveAttribute('aria-pressed', 'true')
      await d.expectTask('布设基线', false)
      await d.pickTask('原状记录')
      await d.step('frame')
      await expect(guide.getByRole('heading', { name: '圈出清理范围' })).toBeVisible()
      await expect(guide.locator('p')).toHaveText(/方格框的中心.*北侧泥壁/)
      await d.setTasksOpen(true)
      await expect(list.getByRole('button', { name: /^原状记录/ })).toHaveAttribute('aria-current', 'true')
      await p.reload()
      await d.step('frame')
      await expect(toggle).toHaveAttribute('aria-expanded', 'false')
      await expect(guide.getByRole('heading', { name: '圈出清理范围' })).toBeVisible()
      await expect(guide).toContainText('第 1 / 3 步')
      const back = await d.view()
      expect([back.x, back.z, back.h, back.yaw, back.pitch]).toEqual([
        pose.x,
        pose.z,
        pose.h,
        pose.yaw,
        pose.pitch,
      ])
      await d.swim(-0.88, 2.56, 1.0, PATCH)
      if (touch) {
        // A dashed placement area can pass under the transparent part of the action bar.
        const bar = (await p.locator('.nh-tool-action').boundingBox())!
        const crosshair = (await button(p, '用准星选点').boundingBox())!
        expect(crosshair.x - bar.x).toBeGreaterThan(20)
        const spot = { x: (bar.x + crosshair.x) / 2, y: crosshair.y + crosshair.height / 2 }
        await p.touchscreen.tap(spot.x, spot.y)
        await expect(button(p, '放下方格框')).toBeVisible()
        const mark = (await p.locator('.nh-drop-cross').boundingBox())!
        expect(Math.abs(mark.x + mark.width / 2 - spot.x)).toBeLessThan(2)
        expect(Math.abs(mark.y + mark.height / 2 - spot.y)).toBeLessThan(2)
      }
      await d.placeFrameAndScale()
      await d.step('before')
      await d.pickTask('清理与剖面')
      await expect(p.getByRole('status')).toContainText('原状')
      await expect(p.getByRole('application', { name: '方格内清泥' })).toHaveCount(0)
      await d.expectTask('钢钎观察', true)
      await d.expectTask('布设基线', false)
    } finally {
      await ctx.close()
    }
  })
}
for (const touch of [false, true]) {
  test('散片托取误选拨泥工具后原路返回 · ' + (touch ? '触屏' : '桌面'), async ({ browser }) => {
    test.setTimeout(100000)
    const ctx = await browser.newContext({
      viewport: touch ? { width: 390, height: 844 } : { width: 1366, height: 768 },
      hasTouch: touch,
      isMobile: touch,
      reducedMotion: 'reduce',
      baseURL: 'http://127.0.0.1:4173',
    })
    try {
      const p = await ctx.newPage()
      const d = new Diver(p, touch, await ctx.newCDPSession(p))
      if (touch) await withoutGL(p)
      await p.goto('/?case=nanhai#dive')
      await d.step('zero')
      await d.placeBaseline()
      await d.pickTask('回收交接')
      await d.use('先做瓷片定位')
      await d.measureRim()
      await d.swim(-0.88, 2.56, 1.0, PATCH)
      await d.use('标记散落瓷片')
      await d.use('继续原状记录')
      await d.placeFrameAndScale()
      await d.use('按快门')
      await d.use('继续散片托取')
      await d.step('review')
      await expect(button(p, '使用拨泥工具')).toHaveAccessibleDescription('切到清理与剖面')
      const slate = () => p.evaluate(() => sessionStorage.getItem('tanfang-nanhai-slate-choice'))
      const before = await slate()
      await d.use('使用拨泥工具')
      await d.step('clean')
      await expect(p.getByText('已切到清理与剖面')).toBeVisible()
      await expect(button(p, '返回散片托取')).toBeInViewport({ ratio: 1 })
      await d.use('返回散片托取')
      await d.step('review')
      await expect.poll(slate).toEqual(before)
      await expect(d.taskToggle()).toContainText('3 / 9')
      await expect(button(p, '返回散片托取')).toHaveCount(0)
      await d.use('核对原位散片')
      await d.step('tray')
    } finally {
      await ctx.close()
    }
  })
}
for (const [name, width, height, touch, fallback, sketch] of [
  ['宽屏现场摄影', 1440, 900, false, false, false],
  ['桌面无 WebGL 草图', 1366, 768, false, true, true],
  ['触屏现场草图', 412, 915, true, false, true],
  ['宽屏浑水草图', 1440, 900, false, false, true],
  ['桌面无 WebGL 摄影', 1366, 768, false, true, false],
  ['触屏无 WebGL 摄影', 390, 844, true, true, false],
  ['自主路线先取样再测木', 1366, 768, false, false, false],
] as const) {
  test(name + ' · 同一海床完整交接', async ({ browser }, info) => {
    test.setTimeout(235000)
    const ctx = await browser.newContext({
      viewport: { width, height },
      hasTouch: touch,
      isMobile: touch,
      reducedMotion: 'reduce',
      baseURL: 'http://127.0.0.1:4173',
    })
    const p = await ctx.newPage(),
      d = new Diver(p, touch, await ctx.newCDPSession(p))
    const freeRoute = name === '自主路线先取样再测木'
    const woodFirst = !fallback && !freeRoute
    const followGuide = name === '桌面无 WebGL 摄影'
    p.setDefaultTimeout(8000)
    const errors: string[] = []
    p.on('pageerror', (e) => errors.push(e.message))
    try {
      if (fallback) await withoutGL(p)
      await openDirectory(p)
      await p.getByRole('link', { name: /第三探方.*南海Ⅰ号沉船调查/ }).click()
      await expect(p).toHaveURL(/case=nanhai#intro$/)
      await p.getByRole('link', { name: '进入第三探方' }).click()
      await expect(p).toHaveURL(/case=nanhai#dive$/)
      await d.step('zero')
      await expect(d.canvas()).toHaveAttribute('data-renderer', fallback ? 'canvas' : 'webgl')
      await expect(p.getByText(/U01|U02|馆内发掘|研究台/)).toHaveCount(0)
      if (followGuide) {
        await d.placeBaseline()
        await d.step('rimHook')
        await expect(p.locator('.nh-check-heading')).toContainText('瓷片调查')
      } else if (!freeRoute) {
        await d.pickTask('回收交接')
        await expect(p.getByRole('status')).toContainText('装入带签容器')
        await expect(p.getByRole('status')).toContainText('瓷片定位')
        await d.use('先做瓷片定位')
        await d.step('rimHook')
        await d.pickTask('布设基线')
        await d.placeBaseline()
        await expect(d.taskToggle()).toContainText('另选任务')
        if (name === '宽屏现场摄影') await p.screenshot({ path: 'specs/nanhai/evidence/dive-next-task-1440.png' })
        await expect(p.locator('.nh-lesson')).toContainText(/已完成.*两端已固定/)
        await expect(p.locator('.nh-lesson')).not.toContainText('点选一块空泥面')
        await d.use('继续瓷片定位')
      }
      if (woodFirst) {
        await d.pickTask('断木定位')
        await d.measureWood()
        await expect(button(p, '继续瓷片定位')).toBeVisible()
        await d.pickTask('钢钎观察')
        await d.step('pin')
        await expect(p.locator('.nh-lesson')).toContainText('选做')
        await expect(button(p, '跳过，返回主线')).toBeVisible()
        if (touch) {
          await d.use('跳过，返回主线')
          await d.step('rimHook')
          await d.expectTask('钢钎观察', false)
          await d.pickTask('钢钎观察')
        }
        await d.swim(0.72, 0.99, 0.93, PIN)
        if (!touch && !fallback && !sketch) {
          await d.use('侧光')
          await p.screenshot({ path: 'specs/nanhai/evidence/dive-pin-1440.png' })
        }
        await d.use('标记钢钎入木处')
        await expect(button(p, '侧光')).toHaveAttribute('aria-pressed', 'true')
        await d.expectTask('钢钎观察', true)
        await d.use('继续瓷片定位')
      }
      if (!freeRoute) {
        await d.step('rimHook')
        await d.measureRim()
        await d.step('loose')
      }
      await d.swim(-0.88, 2.56, 1.0, PATCH)
      await d.use('标记散落瓷片')
      if (freeRoute) {
        await d.pickTask('清理与剖面')
        await d.use('先做原状记录')
      }
      await d.step('frame')
      await d.placeFrameAndScale()
      await d.step('before')
      if (name === '宽屏现场摄影') await p.screenshot({ path: 'specs/nanhai/evidence/dive-photo-1440.png' })
      await d.use('尝试清泥')
      await expect(p.getByRole('status')).toContainText('原状')
      if (sketch) {
        await d.turbidity(true)
        await d.sketch()
      } else await d.use('按快门')
      if (freeRoute) {
        await p.reload()
        await d.use('继续清理与剖面')
      }
      await d.step('clean')
      const gap = p.locator('.nh-brush-gap')
      await expect(gap).toHaveCount(0)
      await d.use('检查接触线')
      await expect(p.getByRole('status')).toContainText('沿弧线')
      await expect(gap).toBeVisible()
      const rimMark = await gap.getAttribute('points')
      await d.use('检查接触线')
      await expect(gap).toHaveAttribute('points', rimMark!)
      await expect(button(p, '潜水灯')).toHaveAttribute('aria-pressed', 'true')
      await d.stroke([bed(0.17, 0.5), bed(0.31, 0.5), bed(0.45, 0.5), bed(0.57, 0.5), bed(0.7, 0.5)])
      await d.use('检查接触线')
      await expect(p.getByRole('status')).toContainText('靠北侧泥壁的壁脚')
      await expect(gap).not.toHaveAttribute('points', rimMark!)
      if (name === '宽屏现场摄影') await p.screenshot({ path: 'specs/nanhai/evidence/dive-brush-gap-1440.png' })
      await d.stroke([
        bed(0.12, 0.72),
        bed(0.24, 0.72),
        bed(0.37, 0.72),
        bed(0.51, 0.72),
        bed(0.65, 0.72),
        bed(0.81, 0.72),
      ])
      await expect(gap).toHaveCount(0)
      await expect(p.getByRole('status')).toContainText('停手，保留剖面')
      await d.use('停手，保留剖面')
      await d.step('trace')
      if (!woodFirst) {
        await expect(p.getByRole('status')).toContainText('侧光')
        await d.use('侧光')
      }
      const surface = p.getByRole('application', { name: '描出泥层接触面' })
      const progress = p.locator('.nh-trace-progress')
      const traceTools = p.locator('.nh-trace-tools')
      const record = button(p, '收录层界观察')
      await expect(surface).toBeVisible({ timeout: 12000 })
      await expect(p.locator('.nh-trace-mark')).toHaveCount(2)
      await expect(p.locator('.nh-lesson')).toContainText(/上层是细泥.*下层夹着砂粒.*金点.*取样/)
      await expect(traceTools.getByRole('radio')).toHaveCount(0)
      await expect(record).toBeDisabled()
      if (fallback || name === '宽屏现场摄影') {
        await d.use('虚线 · 待查')
        await d.stroke([wall(0.25, 0.56), wall(0.49, 0.5), wall(0.72, 0.41)])
        await expect(progress).toContainText('待查虚线 1 笔')
        await expect(progress).toContainText('虚线只标记待查处')
        await expect(record).toBeDisabled()
        if (touch) {
          await expect(record).toBeInViewport({ ratio: 1 })
          await p.screenshot({ path: 'specs/nanhai/evidence/dive-trace-touch.png' })
        }
        if (sketch) {
          await p.reload()
          await d.step('trace')
          await expect(progress).toContainText('已有的虚线只作待查记录')
        }
        await d.use('实线 · 可见')
        await d.use('实线 · 可见')
        await expect(button(p, '实线 · 可见')).toHaveAttribute('aria-pressed', 'true')
        await d.stroke([wall(0.2, 0.06), wall(0.68, 0.07)])
        await expect(p.getByRole('status')).toContainText('砂粒')
        await expect(record).toBeDisabled()
        await d.stroke([wall(0.36, 0.54), wall(0.49, 0.49)])
        await expect(progress).toContainText('还差')
        await expect(record).toBeDisabled()
        await d.use('撤回一笔')
        await expect(progress).toContainText('实线横跨 0 cm')
        await expect(progress).toContainText('待查虚线 1 笔')
        // The observed part of a stroke survives an overshoot at either end.
        await d.stroke([wall(0.04, 0.55), wall(0.4, 0.53), wall(0.63, 0.42), wall(0.97, 0.44)])
      } else if (freeRoute) {
        await surface.press('Enter')
        for (let i = 0; i < 3; i++) await surface.press('ArrowRight')
        await surface.press('Enter')
      } else {
        await d.stroke([wall(0.18, 0.56), wall(0.4, 0.53), wall(0.63, 0.42), wall(0.76, 0.4)])
      }
      await expect(progress).toContainText('实线已达标')
      await expect(p.locator('.nh-lesson')).toContainText(/上层细泥均匀，下层可见砂粒.*侧光.*明暗.*连续出现/)
      await expect(traceTools.getByRole('radio')).toHaveCount(0)
      await expect(record).toBeEnabled()
      if (!touch) await expect(record).toBeInViewport({ ratio: 1 })
      if (!touch && fallback && sketch) {
        await p.screenshot({ path: 'specs/nanhai/evidence/dive-trace-1366.png' })
        await p.reload()
        await d.step('trace')
        await expect(p.locator('.nh-lesson')).toContainText('砂粒从哪里开始连续出现')
        await expect(record).toBeEnabled()
      }
      await d.use('收录层界观察')
      await d.step('after')
      if (!touch) await expect(p.locator('.nh-comparison')).toBeInViewport({ ratio: 1 })
      if (sketch) await d.sketch()
      else await d.use('按快门')
      if (freeRoute) await d.pickTask('泥样出处')
      await d.step('sample')
      await expect(p.locator('.nh-sample-band').first()).toBeVisible()
      await expect(button(p, '试取散泥')).toHaveCount(0)
      if (name === '宽屏现场摄影') {
        const lower = p.getByRole('radio', { name: '下层', exact: true })
        const band = p.locator('.nh-sample-band').first()
        const upperShape = await band.getAttribute('points')
        await lower.click()
        await expect(band).not.toHaveAttribute('points', upperShape!)
        const position = await d.view()
        await p.keyboard.press('w')
        await p.keyboard.press('e')
        const moved = await d.view()
        expect(moved.z).toBeGreaterThan(position.z)
        expect(moved.h).toBeLessThan(position.h)
        await p.keyboard.press('s')
        await p.keyboard.press('q')
        await p.getByRole('radio', { name: '上层', exact: true }).click()
        await p.screenshot({ path: 'specs/nanhai/evidence/dive-sampling-1440.png' })
      }
      await d.hit(wall(0.46, 0.5))
      await expect(p.getByRole('status')).toContainText('混入')
      await d.hit(wall(0.39, 0.21))
      await d.step('label')
      await d.turbidity(false)
      if (!touch && fallback && sketch)
        await p.screenshot({ path: 'specs/nanhai/evidence/dive-section-1366.png' })
      if (touch && !fallback) await p.screenshot({ path: 'specs/nanhai/evidence/dive-sample-touch.png' })
      await d.hit(wall(0.73, 0.3))
      await expect(p.getByRole('status')).toContainText('偏离')
      if (touch) {
        const hole = await d.screen(wall(0.39, 0.21))
        await p.touchscreen.tap(hole.x, hole.y + 8)
      } else await d.hit(wall(0.39, 0.21))
      if (freeRoute) {
        await d.expectTask('泥样出处', true)
        await d.expectTask('断木定位', false)
        await d.pickTask('布设基线')
        await d.placeBaseline()
        await d.pickTask('瓷片定位')
        await d.measureRim()
        await d.pickTask('断木定位')
        await d.measureWood()
        await d.pickTask('断口复测')
      }
      await d.step('atB')
      if (!touch && !fallback && sketch) {
        await expect(d.taskToggle()).toContainText('6 / 9')
        await d.use('另取一管对照样')
        await d.step('sample')
        await expect(d.taskToggle()).toContainText('6 / 9')
        await d.use('取消对照样')
        await d.step('atB')
        await d.use('另取一管对照样')
        await d.step('sample')
        await p.reload()
        await d.step('sample')
        await expect(p.locator('.nh-task-title')).toHaveText('另取下层对照样')
        await expect(d.taskToggle()).toContainText('6 / 9')
        await d.hit(wall(0.5, 0.84))
        await d.step('label')
        await expect(button(p, '取消对照样')).toHaveCount(0)
        await d.hit(wall(0.5, 0.84))
        await expect(p.getByRole('status')).toContainText('层位')
        await p
          .getByRole('group', { name: /管签 · 距泥壁顶/ })
          .getByRole('radio', { name: '瓷沿旁的下层泥' })
          .check()
        await d.hit(wall(0.5, 0.84))
        await d.use('继续断口复测')
        await d.step('atB')
      }
      await d.swim(-0.05, 3.46, 0.9, [0, 0.17, 4])
      await d.use('从四米端起算')
      await d.step('end')
      await d.look([-0.82, 0.11, 3.37])
      await d.use('选远侧的断端')
      await d.step('repeatTape')
      await d.look([0, 0.09, 3.48])
      await d.hit([0, 0.091, 3.4])
      await d.read()
      await d.step('end')
      await expect(p.getByRole('status')).toContainText('偏差')
      const readings = p.getByRole('table', { name: /初测和复测/ })
      const readingColor = await readings.evaluate(el => getComputedStyle(el).color)
      await expect(readings.getByRole('columnheader', { name: '初测' })).toHaveCSS('color', readingColor)
      await expect(readings.getByRole('rowheader', { name: '距零端' })).toHaveCSS('color', readingColor)
      await expect(readings.getByRole('row', { name: /距零端/ }).getByRole('cell')).toHaveText(['3.3', '3.4', '0.1'])
      await expect(readings.getByRole('row', { name: /垂距/ }).getByRole('cell')).toHaveText(['0.6', '0.9', '0.3'])
      await expect(p.getByText(/斜边就是平面偏差/)).toContainText('0.32 m')
      await expect(p.getByRole('status')).toContainText('0.32 m')
      await d.look(RIM)
      await d.use('选近黄尺的断端')
      await d.step('repeatTape')
      await d.look([0, 0.09, 3.46])
      await d.hit([0, 0.091, 3.3])
      await d.read()
      if (freeRoute) await d.pickTask('散片托取')
      await d.step('review')
      await d.swim(-0.99, 2.53, 0.9, LOOSE)
      await d.use('核对原位散片')
      await d.step('tray')
      if (name === '宽屏现场摄影') await p.screenshot({ path: 'specs/nanhai/evidence/dive-tray-1440.png' })
      if (touch || followGuide) await d.hit(LOOSE)
      else await d.stroke([
        [-1.39, 0.068, 3.16],
        [-1.31, 0.068, 3.16],
        [-1.22, 0.068, 3.16],
      ])
      await d.step('lift')
      await d.use('连盘托起瓷片')
      await d.step('pack')
      const saved = await d.view()
      await p.reload()
      await d.step('pack')
      const resumed = await d.view()
      expect([resumed.x, resumed.z, resumed.yaw]).toEqual([saved.x, saved.z, saved.yaw])
      await d.use('装入带签容器')
      if (freeRoute) {
        await expect(button(p, '继续回收交接')).toBeVisible()
        await expect(button(p, '继续钢钎观察')).toHaveCount(0)
        await expect(button(p, '另取一管对照样')).toHaveCount(0)
        await p.screenshot({ path: 'specs/nanhai/evidence/dive-handoff-1366.png' })
        await d.use('继续回收交接')
      } else if (!woodFirst) {
        await d.step('woodHook')
        await expect(p.locator('.nh-check-heading')).toContainText('托取返航')
        await d.measureWood()
      }
      await d.step('basket')
      await expect(d.taskToggle()).toContainText('8 / 9')
      await d.swim(-0.38, 0.87, 1.02, BASKET)
      await d.use('把容器放入回收篮')
      await d.step('send')
      await d.use('示意收篮')
      await d.step('finish')
      if (!touch) await expect(button(p, '提交交接手记')).toBeInViewport({ ratio: 1 })
      await p.getByLabel('能确认什么', { exact: true }).fill('瓷沿旁的细泥覆盖较粗砂粒，散片已登记后托取。')
      await p.getByLabel('哪里还待查', { exact: true }).fill('右侧较模糊的层界还需要另一位队员复核。')
      await d.use('提交交接手记')
      await d.step('done')
      await expect(d.taskToggle()).toContainText('9 / 9')
      if (freeRoute) {
        await d.expectTask('钢钎观察', false)
        await d.pickTask('钢钎观察')
        await d.step('done')
      }
      await p.getByRole('link', { name: '查看本潜案卷' }).click()
      await expect(p.getByText(/瓷沿旁的上层泥/)).toBeVisible()
      await expect(p.getByText(/水下交接已完成/)).toBeVisible()
      await expect(p.getByText(/第 1 次 · 远侧断端/)).toBeVisible()
      await expect(p.getByText(/第 2 次 · 近黄尺断端/)).toBeVisible()
      await p.locator('.nh-review summary').click()
      const wallReview = button(p, '教学泥壁局部，点选位置')
      const box = (await wallReview.boundingBox())!
      const pick = async (height: number) => {
        const position = { x: box.width / 2, y: box.height * height }
        if (touch) await wallReview.tap({ position })
        else await wallReview.click({ position })
      }
      await pick(0.8)
      await expect(p.locator('.nh-review')).toContainText('向上找')
      await pick(0.48)
      await expect(p.locator('.nh-review')).toContainText('再点一处')
      await pick(0.48)
      await expect(p.locator('.nh-review')).toContainText('混入两层泥')
      await pick(0.85)
      await expect(p.locator('.nh-review')).toContainText('含砂的下层')
      await pick(0.2)
      await expect(p.locator('.nh-review')).toContainText('核对管签')
      await expect(p.getByRole('link', { name: '返回探方列表' })).toBeVisible()
      await p.reload()
      await expect(p.getByText(/第 2 次 · 近黄尺断端/)).toBeVisible()
      const section = p.getByRole('img', { name: '实描的层界和泥样取样点' })
      await expect(p.getByText(/上层细泥均匀，下层可见砂粒/)).toBeVisible()
      await expect(section.locator('polyline:not([stroke-dasharray])')).toHaveCount(1)
      if (fallback || name === '宽屏现场摄影')
        await expect(section.locator('polyline[stroke-dasharray]')).toHaveCount(1)
      await expect(
        p.getByRole('img', { name: sketch ? '现场方格草图' : '玩家当时视角的带尺水下照片' }),
      ).toHaveCount(2)
      expect(errors).toEqual([])
    } catch (e) {
      await p.screenshot({ path: info.outputPath('现场.png'), fullPage: true })
      const detail = await p
        .locator('.nh-handboard')
        .innerText()
        .catch(() => '')
      throw new Error(
        String(e) + '\n' + detail + '\n位置 ' + JSON.stringify(await d.view().catch(() => ({}))),
      )
    } finally {
      await ctx.close()
    }
  })
}
test('自选两端布线，半途刷新后按实际尺向测木', async ({ browser }) => {
  const ctx = await browser.newContext({
    viewport: { width: 1366, height: 768 },
    baseURL: 'http://127.0.0.1:4173',
    reducedMotion: 'reduce',
  })
  try {
    const p = await ctx.newPage(),
      d = new Diver(p, false, await ctx.newCDPSession(p))
    await withoutGL(p)
    await p.goto('/?case=nanhai#dive')
    const a: World = [0.24, 0.077, -0.16],
      b: World = [-0.22, 0.077, 3.82]
    await d.step('zero')
    await d.swim(0.05, -0.82, 0.92, a)
    await d.hit([0.59, 0.077, -0.16])
    await expect(p.getByRole('status')).toContainText('虚线圈')
    await expect(button(p, '固定基线零端')).toBeDisabled()
    await d.hit(a)
    await expect(button(p, '固定基线零端')).toBeEnabled()
    await d.rotate(2.65, -0.22)
    await expect(p.getByRole('status')).toContainText('选好的落点')
    await expect(button(p, '固定基线零端')).toBeDisabled()
    await d.use('转向目标')
    await expect(button(p, '固定基线零端')).toBeEnabled()
    await d.use('固定基线零端')
    await d.step('orient')
    await p.reload()
    await d.step('orient')
    await expect(p.getByText(/零端已固定。尺盘/)).toBeVisible()
    await expect(p.locator('.nh-lesson')).toContainText('第 2 / 2 步')
    await expect(p.getByRole('region', { name: '现场测绘图' }).getByRole('img')).toBeInViewport({ ratio: 1 })
    await d.swim(0.05, 0.97, 0.94, [0.15, 0.077, 1.6])
    await d.hit([0.15, 0.077, 1.6])
    await expect(p.getByRole('status')).toContainText('尺带还松')
    await d.swim(-0.22, 3.13, 0.94, b)
    await d.hit(b)
    await expect(button(p, '固定四米端')).toBeEnabled()
    await p.screenshot({ path: 'specs/nanhai/evidence/dive-baseline-1366.png' })
    await d.use('固定四米端')
    await d.step('rimHook')
    await d.pickTask('断木定位')
    await d.step('woodHook')
    await d.swim(0.22, 0.9, 0.94, WOOD)
    await d.use('搭尺在断木上')
    await d.step('woodTape')
    const direction = Math.atan2(b[0] - a[0], b[2] - a[2]),
      foot = 1.7
    const point: World = [a[0] + Math.sin(direction) * foot, 0.091, a[2] + Math.cos(direction) * foot]
    await d.look(point)
    await d.hit(point)
    await p.screenshot({ path: 'specs/nanhai/evidence/dive-tape-1366.png' })
    await d.read()
    await d.step('rimHook')
    await expect(button(p, '继续瓷片定位')).toBeVisible()
    await p.getByRole('navigation', { name: '主导航' }).getByRole('link', { name: '潜水案卷' }).click()
    await expect(p.getByText(/本潜手动布设.*4.00 m/)).toBeVisible()
    await expect(p.getByText(/断木.*零点起 1.7 m/)).toBeVisible()
  } finally {
    await ctx.close()
  }
})
test('浑水中先校正高度，转向不改变位置，同读数的两格用直角区分', async ({ page }) => {
  const d = new Diver(page, false, await page.context().newCDPSession(page))
  await page.setViewportSize({ width: 1366, height: 768 })
  await page.goto('/?case=nanhai#dive')
  await d.step('zero')
  await d.swim(-0.24, -0.73, 0.94, ZERO)
  await d.hit([0, 0.077, 0.04])
  await d.use('固定基线零端')
  await d.swim(-0.08, 3.29, 0.94, [0, 0.077, 4.04])
  await d.hit([0, 0.077, 4.04])
  await d.use('固定四米端')
  await d.step('rimHook')
  await d.pickTask('断木定位')
  await d.turbidity(true)
  await d.swim(0.7, 1.43, 1.8, WOOD)
  await expect(page.getByRole('status')).toContainText('下潜')
  await expect(button(page, '搭尺在断木上')).toHaveCount(0)
  await page.screenshot({ path: 'specs/nanhai/evidence/dive-depth-1366.png' })
  await d.swim(0.23, 0.85, 0.94, WOOD)
  await d.use('搭尺在断木上')
  await d.step('woodTape')
  await d.look([0, 0.09, 1.55])
  await d.hit([0, 0.091, 1.54])
  const read = button(page, '登记读数 · 0.70 m')
  await expect(read).toBeDisabled()
  await expect(page.locator('.nh-reading')).toContainText('1.5 m')
  await expect(page.getByRole('status')).toContainText('往四米端移')
  const yaw = (await d.view()).yaw
  await page.keyboard.press('ArrowRight')
  expect((await d.view()).yaw).toBeGreaterThan(yaw)
  await d.rotate(2.6, -0.25)
  await expect(page.getByRole('status')).toContainText('转头')
  await expect(page.getByRole('status')).not.toContainText('尺带还斜着')
  const { x, z, h } = await d.view()
  await d.use('转向目标')
  expect(await d.view()).toMatchObject({ x, z, h })
  await expect(read).toBeDisabled()
  await d.use('往四米端移一格')
  await expect(page.locator('.nh-reading')).toContainText('1.6 m')
  await expect(page.locator('.nh-reading')).toContainText('已垂直')
  await expect(read).toBeEnabled()
  await d.read()
  await expect(button(page, '继续瓷片定位')).toBeVisible()
  await expect(button(page, '继续钢钎观察')).toHaveCount(0)
})
test('旧馆内链接回海床，早期照片及量测仍可查阅并按原测点重放基线', async ({ page }) => {
  await withoutGL(page)
  await page.addInitScript(() => {
    if (localStorage.getItem('tanfang-nanhai-v1')) return
    const frame = (x: number, z: number, h: number, tx: number, tz: number, th: number) => ({
      x,
      z,
      h,
      yaw: Math.atan2(tx - x, tz - z),
      pitch: Math.atan2(th - h, Math.hypot(tx - x, tz - z)),
      silt: 0,
      lamp: true,
    })
    const zero = frame(-0.3, -0.7, 0.95, 0, 0, 0.17),
      rim = frame(-0.65, 2.6, 0.94, -0.6, 3.3, 0.1),
      photo = frame(-0.8, 2.65, 0.98, -0.799, 3.3, 0.1)
    const image = document.createElement('canvas').toDataURL('image/jpeg')
    localStorage.setItem(
      'tanfang-nanhai-v1',
      JSON.stringify({
        entries: [
          { type: 'diveDatum', pose: zero },
          { type: 'diveMeasure', site: 'rim', foot: 3.3, pose: rim },
          { type: 'diveScale', site: 'rim', pose: rim },
          { type: 'divePhoto', site: 'rim', pose: photo, aspect: 1.68, image },
        ],
      }),
    )
  })
  await page.goto('/?case=nanhai#lab/ct')
  await expect(page).toHaveURL(/#dive$/)
  await page.getByRole('navigation', { name: '主导航' }).getByRole('link', { name: '潜水案卷' }).click()
  await expect(page.getByRole('heading', { name: '早期调查' })).toBeVisible()
  await expect(page.getByRole('img', { name: '早期水下现场照片' })).toBeVisible()
  await expect(page.getByText('等候原位记录')).toHaveCount(2)
  await expect(page.getByText(/早期调查沿用的基线/)).toBeVisible()
  await page.getByRole('link', { name: '回到海床' }).click()
  const d = new Diver(page, false, await page.context().newCDPSession(page))
  await d.pickTask('布设基线')
  await d.use('沿原测点重放基线')
  await d.step('zero')
  await expect(page.locator('.nh-lesson')).toContainText('找回原来的零端')
  await d.swim(-0.24, -0.72, 0.94, ZERO)
  await d.hit([0.26, 0.077, 0])
  await expect(page.getByRole('status')).toContainText('原测点')
  await d.placeBaseline()
  await expect(page.getByText(/已沿原测点重新布线/)).toBeVisible()
  await page.getByRole('navigation', { name: '主导航' }).getByRole('link', { name: '潜水案卷' }).click()
  await expect(page.getByText(/瓷沿断口.*零点起 3.3 m/)).toBeVisible()
  await expect(page.getByRole('img', { name: '早期水下现场照片' })).toBeVisible()
})
