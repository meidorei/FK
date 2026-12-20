import { expect, test, type Page } from '@playwright/test'
import {
  initialDepth,
  guidedTrail,
  strokeField,
  exposurePercent,
  type Surface,
} from '../../src/excavation/brush'
import { mkdir } from 'node:fs/promises'
import { resolve } from 'node:path'
import { openDirectory, withH690 } from './case-catalog'

test.beforeEach(async ({ page }) => { await withH690(page) })

const evidence = resolve('specs/h690/evidence')
async function shot(page: Page, name: string) {
  await mkdir(evidence, { recursive: true })
  await page.screenshot({ path: resolve(evidence, name + '.png'), animations: 'disabled' })
}
const button = (p: Page, name: string) => p.getByRole('button', { name, exact: true })
async function expose(page: Page, id: string, touch = false) {
  const ground = page.getByTestId('macro-surface')
  await expect(ground).toHaveAttribute('data-ready', 'true')
  await ground.scrollIntoViewIfNeeded()
  const r = await ground.boundingBox()
  if (!r) throw Error('土面近景不可见')
  const progress = page.getByRole('progressbar')
  const cdp = touch ? await page.context().newCDPSession(page) : undefined
  async function sweep(y: number, from = 0.3, to = 0.72) {
    const start = r!.x + r!.width * from,
      end = r!.x + r!.width * to,
      cy = r!.y + r!.height * y
    if (cdp) {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: start, y: cy }] })
      for (let i = 1; i <= 7; i++)
        await cdp.send('Input.dispatchTouchEvent', {
          type: 'touchMove',
          touchPoints: [{ x: start + ((end - start) * i) / 7, y: cy }],
        })
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    } else {
      await page.mouse.move(start, cy)
      await page.mouse.down()
      await page.mouse.move(end, cy, { steps: 8 })
      await page.mouse.up()
    }
  }
  if (id === 'JD00076' && !touch) {
    await shot(page, 'projector-ground-before')
    await sweep(0.25, 0.04, 0.13)
    await expect(progress).toHaveJSProperty('value', 0)
  }
  await sweep(0.5)
  await expect.poll(() => progress.evaluate((e) => (e as HTMLProgressElement).value)).toBeGreaterThan(0)
  expect(await progress.evaluate((e) => (e as HTMLProgressElement).value)).toBeLessThan(6)
  if (id === 'JD00076') await shot(page, touch ? 'mobile-brush-390' : 'projector-ground-partial')
  for (const row of [0.4, 0.55, 0.63, 0.46, 0.34, 0.69]) await sweep(row)
  if (cdp) await cdp.detach()
  for (let n = 0; n < 38 && !(await button(page, '登记出土位置').isVisible()); n++) {
    if (touch) await button(page, '辅助扫一笔').tap()
    else await button(page, '辅助扫一笔').click()
  }
  await expect(button(page, '登记出土位置')).toBeVisible()
}
async function record(page: Page) {
  await button(page, '登记出土位置').click()
  await button(page, '保存现场登记').click()
  await expect(button(page, '已登记位置')).toBeDisabled()
}
// Pixels on bare soil just beyond the down-light edge brighten when the sherd is lifted.
async function borderLight(page: Page, id: string) {
  return page.getByTestId('macro-surface').evaluate(async (node, specimen) => {
    const el = node as HTMLCanvasElement,
      w = el.width,
      h = el.height
    const pixels = el.getContext('2d')!.getImageData(0, 0, w, h).data
    const geometry = await (await fetch('./cases/h690/surface-map.json')).json()
    const rect = geometry[specimen].rect,
      scale = Math.max(w / 900, h / 600)
    const silhouette = document.createElement('canvas')
    silhouette.width = w
    silhouette.height = h
    const ctx = silhouette.getContext('2d')!,
      photo = new Image()
    photo.src = './cases/h690/surface/' + specimen + '-exterior.webp'
    await photo.decode()
    const x0 = (w - 900 * scale) / 2 + rect.x * 900 * scale,
      y0 = (h - 600 * scale) / 2 + rect.y * 600 * scale
    ctx.drawImage(photo, x0, y0, rect.w * 900 * scale, rect.h * 600 * scale)
    const alpha = ctx.getImageData(0, 0, w, h).data
    const lum = (i: number) => pixels[i] * 0.299 + pixels[i + 1] * 0.587 + pixels[i + 2] * 0.114
    const stepX = Math.max(3, Math.round(7 * scale)),
      stepY = Math.max(2, Math.round(5 * scale))
    let shadow = 0,
      samples = 0
    for (let y = stepY; y < h; y++)
      for (let x = stepX; x < w; x++) {
        const i = (y * w + x) * 4
        if (
          alpha[i + 3] > 4 ||
          alpha[i - 4 * (w + 2) + 3] > 4 ||
          alpha[i - 4 * (w * stepY + stepX) + 3] < 245
        )
          continue
        shadow += lum(i)
        samples++
      }
    return {
      edge: shadow / samples,
      samples,
      control: lum((Math.floor(h * 0.49) * w + Math.floor(w * 0.12)) * 4),
    }
  }, id)
}
for (const fallback of [false, true]) {
  const id = fallback ? 'JD13918' : 'JD00076',
    mode = fallback ? 'software' : 'webgl'
  test('完整清扫显示对应模型，取出后接触影消失 · ' + mode, async ({ page }) => {
    const errors: string[] = []
    page.on('pageerror', (e) => errors.push(e.message))
    if (fallback)
      await page.addInitScript(() => {
        const get = HTMLCanvasElement.prototype.getContext
        Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {
          value: function (this: HTMLCanvasElement, ...args: Parameters<typeof get>) {
            return String(args[0]).includes('webgl') ? null : Reflect.apply(get, this, args)
          },
        })
      })
    await page.setViewportSize({ width: 1366, height: 768 })
    await page.goto('/#field')
    if (fallback) await page.getByRole('button', { name: /第 3 层/ }).click()
    const ground = page.getByTestId('macro-surface'),
      reopen = button(page, '查看陶片 3D 模型')
    await expect(ground).toHaveAttribute('data-ready', 'true')
    await expect(ground).toHaveAttribute('data-renderer', fallback ? 'canvas2d' : 'webgl2')
    await expect(reopen).toHaveCount(0)
    const assist = button(page, '辅助扫一笔')
    await assist.click()
    await expect(page.getByRole('dialog')).toHaveCount(0)
    for (let i = 0; i < 45; i++) {
      if ((await page.getByTestId('visible-soil').innerText()).includes('100%')) break
      await assist.click()
    }
    const dialog = page.getByRole('dialog', { name: id + ' · 陶片三维模型' })
    await expect(dialog).toBeVisible()
    const model = dialog.getByLabel('可旋转的' + id + ' 陶片三维教学模型')
    await expect(model).toHaveAttribute('data-renderer', mode)
    if (!fallback) await shot(page, 'projector-excavated-model')
    const front = await model.screenshot()
    await model.press('ArrowRight')
    expect(front.equals(await model.screenshot())).toBe(false)
    await button(page, '翻转陶片模型').click()
    await expect(button(page, '翻转陶片模型')).toHaveText('看外壁')
    expect(front.equals(await model.screenshot())).toBe(false)
    if (!fallback) {
      const r = (await model.boundingBox())!,
        y = r.y + r.height * 0.5
      await page.mouse.move(r.x + r.width - 60, y)
      await page.mouse.down()
      await page.mouse.move(r.x + r.width - 30, y, { steps: 3 })
      const prior = await model.evaluate((n) => (n as HTMLCanvasElement).toDataURL())
      await page.mouse.move(r.x + r.width + 8, y)
      await page.mouse.move(r.x + r.width + 40, y + 20)
      await page.mouse.move(r.x + r.width - 65, y + 45)
      await page.mouse.up()
      expect(await model.evaluate((n) => (n as HTMLCanvasElement).toDataURL())).toBe(prior)
      await button(page, '阅读陶片介绍').click()
      await expect(page.getByRole('dialog', { name: id + ' · 陶片介绍' })).toBeVisible()
      await expect(page.getByRole('heading', { name: '一道纹路，穿过半片器壁' })).toBeVisible()
      await button(page, '返回三维模型').click()
      await expect(button(page, '翻转陶片模型')).toHaveText('看外壁')
    }
    await button(page, '返回发掘现场').click()
    await expect(page.getByTestId('visible-soil')).toHaveText(/100%/)
    await expect(button(page, '登记出土位置')).toBeEnabled()
    await page.reload()
    if (fallback) await page.getByRole('button', { name: /第 3 层/ }).click()
    await expect(ground).toHaveAttribute('data-ready', 'true')
    await expect(reopen).toBeVisible()
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await reopen.click()
    await expect(dialog).toBeVisible()
    await button(page, '返回发掘现场').click()
    const withSherd = await borderLight(page, id)
    if (!fallback) await shot(page, 'projector-ground-contact')
    await button(page, '提取标本').click()
    await button(page, '直接提取').click()
    await expect(page.getByTestId('visible-soil')).toContainText('已取出')
    const withoutSherd = await borderLight(page, id)
    expect(withSherd.samples).toBeGreaterThan(100)
    expect(withoutSherd.edge - withSherd.edge).toBeGreaterThan(3)
    expect(Math.abs(withoutSherd.control - withSherd.control)).toBeLessThan(2)
    await reopen.click()
    await expect(dialog).toBeVisible()
    expect(errors).toEqual([])
  })
}
test('刷子离开土面即结束本笔，按住从另一侧返回也不会跨区清土', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 })
  await page.goto('/#field')
  const ground = page.getByTestId('macro-surface')
  await expect(ground).toHaveAttribute('data-renderer', 'webgl2')
  const box = (await ground.boundingBox())!
  const y = box.y + box.height * 0.53,
    left = box.x + box.width * 0.31,
    outside = box.x - 12
  await page.mouse.move(box.x + box.width * 0.45, y)
  const before = await ground.evaluate((n) => (n as HTMLCanvasElement).toDataURL())
  await page.mouse.down()
  await page.mouse.move(left, y, { steps: 5 })
  await expect(ground).toHaveCSS('cursor', 'default')
  expect(await page.evaluate(() => document.pointerLockElement)).toBeNull()
  expect(await ground.evaluate((e) => e.hasPointerCapture(1))).toBe(false)
  await page.mouse.move(outside, y, { steps: 4 })
  await expect(page.locator('.brush-cursor')).toHaveCount(0)
  const exit = await ground.evaluate((n) => (n as HTMLCanvasElement).toDataURL())
  expect(exit).not.toBe(before)
  const scroll = await page.evaluate(() => window.scrollY)
  await page.mouse.move(outside, box.y + box.height * 0.88)
  await page.mouse.move(box.x + box.width * 0.85, box.y + box.height * 0.88, { steps: 6 })
  await page.mouse.up()
  expect(await ground.evaluate((n) => (n as HTMLCanvasElement).toDataURL())).toBe(exit)
  expect(await page.evaluate(() => window.scrollY)).toBe(scroll)
  await page.mouse.move(outside, y)
  await button(page, '细刷').click()
  await expect(button(page, '细刷')).toHaveAttribute('aria-pressed', 'true')
  await button(page, '辅助扫一笔').click()
  await expect(page.locator('.brush-cursor')).toHaveCount(0)
  await page.reload()
  await expect(ground).toHaveAttribute('data-ready', 'true')
  await expect(page.getByTestId('visible-soil')).not.toHaveText(/ 1%$/)
})
test('E3 口沿的浅色陶面连续，土坑和观察窗上传同一件三维网格', async ({ page }) => {
  await page.addInitScript(() => {
    const uploads: Record<string, string[]> = { pit: [], study: [] }
    Object.assign(window, { meshUploads: uploads })
    for (const [type, proto] of [
      ['pit', WebGL2RenderingContext.prototype],
      ['study', WebGLRenderingContext.prototype],
    ] as const) {
      proto.bufferData = new Proxy(proto.bufferData, {
        apply(fn, receiver, args) {
          const data = args[1]
          if (args[0] === receiver.ARRAY_BUFFER && data instanceof Float32Array && data.length % 4 === 0) {
            let sides = 0
            for (let i = 3; i < data.length; i += 4) {
              if (![0, 1, 2, 3].includes(data[i])) {
                sides = 0
                break
              }
              sides |= 1 << data[i]
            }
            // E3 has a fourth surface for its surviving smooth lip. Fingerprint that exact mesh in both scenes.
            if (sides === 15) {
              let hash = 2166136261
              for (const v of new Uint8Array(data.buffer, data.byteOffset, data.byteLength))
                hash = Math.imul(hash ^ v, 16777619)
              uploads[type].push(data.length + '/' + hash)
            }
          }
          return Reflect.apply(fn, receiver, args)
        },
      })
    }
  })
  await page.setViewportSize({ width: 1366, height: 768 })
  await page.goto('/#field')
  await page.getByRole('button', { name: /第 3 层/ }).click()
  await button(page, 'E3调查中').click()
  const ground = page.getByLabel('清扫 E3 的土面'),
    assist = button(page, '辅助扫一笔')
  await expect(ground).toHaveAttribute('data-renderer', 'webgl2')
  const alpha = await page.evaluate(async () => {
    const photo = new Image()
    photo.src = './cases/h690/surface/JD02017-exterior.webp'
    await photo.decode()
    const c = document.createElement('canvas')
    c.width = photo.width
    c.height = photo.height
    const ctx = c.getContext('2d')!
    ctx.drawImage(photo, 0, 0)
    const patch = ctx.getImageData(
      Math.floor(c.width * 0.27),
      Math.floor(c.height * 0.72),
      Math.floor(c.width * 0.22),
      Math.floor(c.height * 0.11),
    ).data
    let clay = 0
    for (let i = 3; i < patch.length; i += 4) if (patch[i] >= 245) clay++
    return clay / (patch.length / 4)
  })
  expect(alpha).toBeGreaterThan(0.98)
  for (let i = 0; i < 4; i++) await assist.click()
  await shot(page, 'projector-rim-partial')
  for (let i = 0; i < 45; i++) {
    if ((await page.getByTestId('visible-soil').textContent())?.includes('100%')) break
    await assist.click()
  }
  const dialog = page.getByRole('dialog', { name: 'JD02017 · 陶片三维模型' })
  await expect(dialog.getByLabel('可旋转的JD02017 陶片三维教学模型')).toHaveAttribute(
    'data-renderer',
    'webgl',
  )
  const uploads = await page.evaluate(
    () => (window as Window & { meshUploads: Record<string, string[]> }).meshUploads,
  )
  expect(uploads.pit.length).toBeGreaterThan(0)
  expect(uploads.study.at(-1)).toBe(uploads.pit.at(-1))
  await shot(page, 'projector-rim-model')
  await button(page, '返回发掘现场').click()
  await expect(page.getByTestId('visible-soil')).toContainText('100%')
  await shot(page, 'projector-rim-in-place')
  await button(page, '斜看土面').click()
  await expect(button(page, '回到俯视')).toBeVisible()
  await button(page, '放大全景').click()
  await expect(page.getByTestId('spot-JD02017')).toBeVisible()
})
test('桌面三维土面支持连续往返、斜视和滚轮缩放，刷痕刷新后保留', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 })
  await page.goto('/#field')
  const ground = page.getByTestId('macro-surface'),
    exposed = page.getByTestId('visible-soil')
  await expect(ground).toHaveAttribute('data-renderer', 'webgl2')
  await expect(button(page, '软毛刷')).toBeInViewport({ ratio: 1 })
  const box = await ground.boundingBox()
  if (!box) throw Error('缺少可操作的土面')
  const left = box.x + box.width * 0.34,
    right = box.x + box.width * 0.69,
    y = box.y + box.height * 0.5
  await page.mouse.move(left, y)
  await page.mouse.down()
  await page.mouse.move(right, y, { steps: 12 })
  const fraction = async () => Number((await exposed.innerText()).match(/\d+/)?.[0])
  const first = await fraction()
  expect(first).toBeGreaterThan(1)
  await page.mouse.move(left, y, { steps: 12 })
  await expect.poll(fraction).toBeGreaterThan(first)
  await page.mouse.up()
  await expect
    .poll(() => page.getByRole('progressbar').evaluate((e) => (e as HTMLProgressElement).value))
    .toBeGreaterThan(0)
  await page.mouse.wheel(0, -120)
  await expect(page.getByText('1.5×', { exact: true })).toBeVisible()
  await button(page, '缩小土面').click()
  const overhead = await ground.screenshot()
  await button(page, '斜看土面').click()
  await expect(button(page, '回到俯视')).toHaveAttribute('aria-pressed', 'true')
  expect(overhead.equals(await ground.screenshot())).toBe(false)
  await ground.focus()
  await ground.press('Space')
  await ground.press('Space')
  await expect.poll(fraction).toBeGreaterThan(first)
  await shot(page, 'projector-ground-oblique')
  const saved = await exposed.innerText()
  await page.reload()
  await expect(ground).toHaveAttribute('data-renderer', 'webgl2')
  await expect(exposed).toHaveText(saved)
})
test('E1–E5 完整登记、模型翻面、刷新、拼合、打印和新调查', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await openDirectory(page)
  await page.getByRole('link', { name: /第一探方 · 大辛庄/ }).click()
  const reading = page.getByRole('region', { name: '大辛庄遗址与出土陶片' })
  await expect(reading.getByText(/考古队给一处坑状遗迹编了号/)).toBeVisible()
  await expect(reading.getByText(/93 对来自不同层位/)).toBeVisible()
  await expect(button(page, '翻转陶片模型')).toBeVisible()
  await shot(page, 'desktop-cover-1440')
  await button(page, '翻转陶片模型').click()
  await expect(button(page, '翻转陶片模型')).toHaveText('看外壁')
  await shot(page, 'desktop-model-interior')
  await button(page, '翻转陶片模型').click()
  const canvas = page.getByLabel('可旋转的绳纹陶片三维教学模型')
  const rect = await canvas.boundingBox()
  expect(rect).not.toBeNull()
  const cx = rect!.x + rect!.width / 2,
    cy = rect!.y + rect!.height / 2
  const before = await canvas.screenshot()
  await page.mouse.move(cx, cy)
  await page.mouse.down()
  await page.mouse.move(cx + 150, cy - 8, { steps: 10 })
  await page.mouse.up()
  expect(before.equals(await canvas.screenshot())).toBe(false)
  await shot(page, 'desktop-model-edge')
  await button(page, '进入发掘现场').click()
  await button(page, '放大全景').click()
  await expect(page.getByText('三维探方', { exact: true })).toBeVisible()
  await page.setViewportSize({ width: 1366, height: 768 })
  await button(page, '向右旋转探方').click()
  await button(page, '向左旋转探方').click()
  await shot(page, 'projector-field-1366')
  await page.getByRole('dialog', { name: 'H690 灰坑全景' }).getByRole('button', { name: '关闭窗口' }).click()
  await button(page, '放大土面').click()
  await expect(page.getByText('1.5×', { exact: true })).toBeVisible()
  await button(page, '缩小土面').click()
  await expose(page, 'JD00076')
  await shot(page, 'projector-ground-exposed')
  await page.getByText('想一想：相似纹理能说明什么？').click()
  await button(page, '值得进一步比对').click()
  await expect(page.getByText(/判断正确/)).toBeVisible()
  await button(page, '拍摄现场').click()
  await expect(button(page, '现场已拍照')).toBeDisabled()
  await record(page)
  await button(page, '提取标本').click()
  await expect(button(page, '前往主线探点 D2')).toBeVisible()
  await page.reload()
  await expect(page.getByRole('heading', { name: '当前探点 D2' })).toBeVisible()
  await expose(page, 'JD13918')
  await record(page)
  await button(page, '提取标本').click()
  await button(page, '前往拼合实验台').click()
  await button(page, '翻面').click()
  await button(page, '右转').click()
  await button(page, '立体观察').click()
  await expect(button(page, '翻转陶片模型')).toBeVisible()
  await button(page, '翻转陶片模型').click()
  await expect(button(page, '翻转陶片模型')).toHaveText('看外壁')
  await button(page, '关闭窗口').click()
  await button(page, '看原图').click()
  await expect(page.getByRole('img', { name: /含色卡/ })).toBeVisible()
  await button(page, '关闭窗口').click()
  await shot(page, 'projector-lab-1366')
  await button(page, '提交拼合判断').click()
  await expect(page.getByTestId('replay-link')).toBeVisible()
  await shot(page, 'projector-replay-1366')
  await button(page, '返回调查').click()
  await button(page, '查看调查案卷').click()
  await button(page, '填写结论并结案').click()
  await button(page, '签署并归档').click()
  await expect(page.getByText('已结案', { exact: true })).toBeVisible()
  await page.reload()
  await expect(page.getByText('已结案', { exact: true })).toBeVisible()
  await shot(page, 'projector-archive-1366')
  await page.emulateMedia({ media: 'print' })
  await expect(page.getByRole('banner')).toBeHidden()
  const pdf = await page.pdf({ format: 'A4', printBackground: true })
  expect(pdf.subarray(0, 4).toString()).toBe('%PDF')
  await page.emulateMedia({ media: 'screen' })
  await button(page, '新开一次调查').click()
  await button(page, '保留本案并重新入场').click()
  await expect(page.getByRole('heading', { name: '当前探点 B2' })).toBeVisible()
  await page.getByRole('link', { name: '调查案卷', exact: true }).click()
  await button(page, '历次调查').click()
  await expect(page.getByRole('dialog').getByRole('button', { name: /田野调查 01/ })).toContainText('已结案')
  expect(errors).toEqual([])
})
test.describe('触屏与剖面', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })
  test('E1–E6 触屏全程、无 WebGL 降级、补记与证据不足', async ({ page }) => {
    const errors: string[] = []
    page.on('pageerror', (e) => errors.push(e.message))
    await page.goto('/?case=h690#home')
    await expect(button(page, '进入发掘现场')).toBeVisible()
    await shot(page, 'mobile-cover-390')
    await page.addInitScript(() => {
      const original = HTMLCanvasElement.prototype.getContext
      Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {
        value: function (this: HTMLCanvasElement, ...args: Parameters<typeof original>) {
          if (String(args[0]).includes('webgl')) return null
          return Reflect.apply(original, this, args)
        },
      })
    })
    await page.reload()
    await button(page, '进入发掘现场').tap()
    await button(page, '放大全景').tap()
    await expect(page.getByText('剖面视图', { exact: true })).toBeVisible()
    await page.getByRole('dialog', { name: 'H690 灰坑全景' }).getByRole('button', { name: '关闭窗口' }).tap()
    await expose(page, 'JD00076', true)
    await record(page)
    await button(page, '提取标本').tap()
    await button(page, '前往主线探点 D2').tap()
    await expose(page, 'JD13918', true)
    await button(page, '提取标本').tap()
    await button(page, '直接提取').tap()
    await button(page, '补记层位').tap()
    await page.getByLabel('记忆中的层位').selectOption('2')
    await button(page, '保存补记').tap()
    await button(page, '前往拼合实验台').tap()
    await button(page, '提交拼合判断').tap()
    await expect(page.getByText('现场位置缺失', { exact: true })).toBeVisible()
    await expect(page.getByTestId('replay-link')).toHaveCount(0)
    await button(page, '返回调查').tap()
    await button(page, '查看调查案卷').tap()
    await expect(page.getByText('补记 · 第 2 层（坐标缺失）')).toBeVisible()
    await button(page, '填写结论并结案').tap()
    await expect(page.getByRole('radio', { name: '现场记录支持同器碎片跨层出土' })).toBeDisabled()
    await button(page, '签署并归档').tap()
    await expect(page.getByText('本次调查证据不足，保留结论。')).toBeVisible()
    await shot(page, 'mobile-incomplete-390')
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
    expect(errors).toEqual([])
  })
})
test('图鉴逐件提供实物双面照片、原档层位和观察提示，翻页保留当前探点', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 })
  await page.goto('/#field')
  const ground = page.getByTestId('macro-surface')
  await expect(ground).toHaveAttribute('data-ready', 'true')
  await button(page, '阅读当前陶片介绍 JD00076').click()
  const catalog = page.getByRole('dialog', { name: '陶片图鉴' })
  const picker = catalog.getByLabel('选择标本')
  await expect(picker.locator('option')).toHaveCount(15)
  const data = await (await page.request.get('/cases/h690/case.json')).json()
  const observed = new Set<string>()
  for (const s of data.specimens) {
    await picker.selectOption(s.id)
    await expect(catalog.getByText('H690 · 第 ' + s.archiveLayer + ' 层', { exact: true })).toBeVisible()
    await expect(
      catalog.getByText('第 ' + s.spot.layer + ' 层 · ' + s.spot.grid, { exact: true }),
    ).toBeVisible()
    observed.add(await catalog.locator('.guide-copy h3').innerText())
    for (const [key, name] of [
      ['exterior', '外壁'],
      ['interior', '内壁'],
    ] as const) {
      await catalog.getByRole('button', { name, exact: true }).click()
      await expect(catalog.getByRole('heading', { name: name + '观察' })).toBeVisible()
      const photo = catalog.getByRole('img', { name: s.id + ' ' + name + '标本轮廓' })
      await expect
        .poll(() => photo.evaluate((el) => (el as HTMLImageElement).naturalWidth))
        .toBeGreaterThan(100)
      await expect(catalog.getByRole('link', { name: '看含标尺原照' })).toHaveAttribute(
        'href',
        './cases/h690/' + s[key],
      )
    }
    if (s.id === 'JD00412') {
      await expect(catalog.getByText('陶鬲（lì）', { exact: true })).toBeVisible()
      await expect(catalog.getByText('裆部片', { exact: true })).toBeVisible()
    }
    if (s.id === 'JD02017') {
      await catalog.getByRole('button', { name: '外壁', exact: true }).click()
      await shot(page, 'projector-field-guide')
    }
  }
  expect(observed.size).toBe(15)
  await page.keyboard.press('Escape')
  await expect(ground).toHaveAccessibleName('清扫 B2 的土面')
  await expect(page.getByRole('progressbar')).toHaveJSProperty('value', 0)
  await button(page, '灰坑介绍').click()
  const pit = page.getByRole('dialog', { name: 'H690 灰坑介绍' })
  for (const [i, name] of ['表层黄褐土', '中层红褐土', '下层灰褐土'].entries()) {
    const tab = pit.getByRole('button', { name: '第 ' + (i + 1) + ' 层' })
    await tab.click()
    await expect(pit.locator('figcaption b')).toHaveText(name)
    await expect(tab).toHaveAttribute('aria-pressed', 'true')
  }
  await shot(page, 'projector-pit-guide')
  await expect(pit.getByRole('link', { name: /实测/ })).toBeVisible()
  await pit.getByRole('button', { name: '关闭窗口' }).click()
  await expect(ground).toHaveAccessibleName('清扫 B2 的土面')
  await expect(page.getByRole('progressbar')).toHaveJSProperty('value', 0)
})
test('平移和全景旋转都停在边界，按住返回不会继续拖动', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 })
  await page.goto('/#field')
  const ground = page.getByTestId('macro-surface')
  await expect(ground).toHaveAttribute('data-renderer', 'webgl2')
  await button(page, '放大土面').click()
  await button(page, '平移').click()
  const snap = () => ground.evaluate((c) => (c as HTMLCanvasElement).toDataURL())
  const pan = await ground.boundingBox()
  const trench = page.locator('.trench')
  async function moveOutside(r: NonNullable<typeof pan>, state: () => Promise<unknown>) {
    const y = r.y + r.height * 0.5
    await page.mouse.move(r.x + r.width - 85, y)
    await page.mouse.down()
    const start = await state()
    await page.mouse.move(r.x + r.width - 40, y, { steps: 4 })
    expect(await state()).not.toEqual(start)
    await page.mouse.move(r.x + r.width + 5, y)
    const atEdge = await state()
    await page.mouse.move(r.x + r.width + 60, y + 40, { steps: 3 })
    await page.mouse.move(r.x + r.width - 50, y + 55)
    await page.mouse.up()
    expect(await state()).toEqual(atEdge)
  }
  await moveOutside(pan!, snap)
  await button(page, '放大全景').click()
  await moveOutside((await trench.boundingBox())!, () =>
    page.getByTestId('spot-JD00076').getAttribute('style'),
  )
})
test('清扫到完整出露后越界收笔会保存，模型由自己的下一次点击打开', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 })
  await page.goto('/#field')
  const g = page.getByTestId('macro-surface')
  await expect(g).toHaveAttribute('data-renderer', 'webgl2')
  const surfaces = await (await page.request.get('/cases/h690/surface-map.json')).json()
  const s: Surface = surfaces.JD00076
  let d: Uint8Array = initialDepth(s)
  let trail = guidedTrail(d, s),
    after = strokeField(d, trail, 'broad')
  while (exposurePercent(after, s) !== 100) {
    await button(page, '辅助扫一笔').click()
    d = after
    trail = guidedTrail(d, s)
    after = strokeField(d, trail, 'broad')
  }
  const r = (await g.boundingBox())!,
    scale = Math.max(r.width / 900, r.height / 600)
  function moveToPoint(u: number, v: number) {
    return page.mouse.move(
      r.x + r.width / 2 + (u - 0.5) * 900 * scale,
      r.y + r.height / 2 + (v - 0.5) * 600 * scale,
    )
  }
  await moveToPoint(...trail[0])
  await page.mouse.down()
  for (const point of trail.slice(1)) await moveToPoint(...point)
  await expect(page.getByTestId('visible-soil')).toContainText('100%')
  await page.mouse.move(r.x - 8, r.y + r.height * 0.5)
  await page.mouse.up()
  const open = button(page, '查看陶片 3D 模型')
  await expect(open).toBeVisible()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.reload()
  await expect(open).toBeVisible()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await open.click()
  await expect(page.getByRole('dialog', { name: 'JD00076 · 陶片三维模型' })).toBeVisible()
})
