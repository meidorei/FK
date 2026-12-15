import { expect, test, type Page } from '@playwright/test'
import { mkdir } from 'node:fs/promises'
import { resolve } from 'node:path'

const button = (p: Page, name: string) => p.getByRole('button', { name, exact: true })
const nav = (p: Page) => p.getByRole('navigation', { name: '主导航' })
async function capture(p: Page, name: string) {
  const dir = resolve('specs/dazuizi/evidence')
  await mkdir(dir, { recursive: true })
  await p.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }))
  await p.screenshot({ path: resolve(dir, name + '.png'), animations: 'disabled' })
}
function withoutGpu() {
  const get = HTMLCanvasElement.prototype.getContext
  Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {
    value: function (this: HTMLCanvasElement, ...args: Parameters<typeof get>) {
      return args[0].includes('webgl') ? null : Reflect.apply(get, this, args)
    },
  })
  Object.defineProperty(window, 'indexedDB', {
    get() {
      throw Error('测试后备存储')
    },
  })
}
for (const [width, height, renderer] of [
  [1366, 768, 'webgl'],
  [1440, 900, 'software'],
] as const) {
  test('概览入口、文物对照、现场笔记和原位返回 · ' + width, async ({ page }) => {
    test.setTimeout(90000)
    const errors: string[] = []
    page.on('pageerror', (e) => errors.push(e.message))
    if (renderer === 'software') await page.addInitScript(withoutGpu)
    await page.setViewportSize({ width, height })
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto('/?case=dazuizi#archive')
    await expect(nav(page).getByRole('link')).toHaveText(['探方概览', '遗址全景', '文物观察', '调查案卷'])
    await expect(page.locator('.archive-evidence li')).toHaveCount(0)
    await nav(page).getByRole('link', { name: '文物观察' }).click()
    await expect(page.getByLabel('选择文物').getByRole('link')).toHaveCount(12)
    await page.getByRole('button', { name: /我的出土物/ }).click()
    await expect(page.getByRole('heading', { name: '从出土位置开始' })).toBeVisible()
    await button(page, '先看看参考标本').click()
    await expect(page.getByText('图录参考标本', { exact: true })).toBeVisible()
    await expect(page.getByLabel('我的器物观察')).toHaveCount(0)
    await page.getByRole('button', { name: /同尺度对照.*F27/ }).click()
    const pair = page.getByRole('group', { name: '同尺度文物对照台' }),
      cells = pair.locator('.specimen-cell')
    await expect(cells).toHaveCount(2)
    for (const el of await cells.all()) await expect(el).toHaveAttribute('data-renderer', renderer)
    const bars = cells.locator('.specimen-ruler i'),
      first = (await bars.nth(0).boundingBox())!.width
    expect(Math.abs(first - (await bars.nth(1).boundingBox())!.width)).toBeLessThan(0.5)
    const front = await pair.screenshot()
    await button(page, '翻看另一面').click()
    expect((await pair.screenshot()).equals(front)).toBe(false)
    await pair.focus()
    await pair.press('+')
    await expect.poll(async () => (await bars.nth(1).boundingBox())!.width).toBeGreaterThan(first)
    await button(page, '恢复观察角度').click()
    if (renderer === 'webgl') await capture(page, 'specimen-whorls-1366')
    const references = page.getByRole('group', { name: '资料出处' })
    for (const color of ['红', '白']) {
      await page.getByLabel('选择文物').getByRole('link', { name: 'F35 ' + color + '色颜料石砚' }).click()
      await expect(references.getByRole('link').first()).toHaveAttribute('href', /content\.php\?id=488416$/)
      await expect(references.getByText(/韩国东北亚历史财团据大连发掘报告编录/)).toBeVisible()
      await expect(page.getByRole('button', { name: /我的出土物/ })).toHaveText(/我的出土物\s*0/)
    }
    await page.getByRole('link', { name: 'F36 陶器座', exact: true }).click()
    await expect(references.getByRole('link', { name: /原报告书目/ })).toHaveAttribute('href', /alma991012614599703407/)
    await expect(references.getByRole('link', { name: /F35/ })).toHaveCount(0)
    await button(page, '看腰孔与凸棱').click()
    if (renderer === 'software') await capture(page, 'specimen-stand-1440')
    await page.getByRole('link', { name: /前往出土位置.*F36/ }).click()
    await expect(page.getByRole('heading', { name: 'F34 原位清理' })).toBeVisible()
    await expect(page.getByText(/F36 位于下方/)).toBeVisible()
    await nav(page).getByRole('link', { name: '调查案卷' }).click()
    await expect(page.locator('.archive-evidence li')).toHaveCount(0)
    await nav(page).getByRole('link', { name: '遗址全景' }).click()
    await button(page, '定位 F11').click()
    await button(page, '红褐色露头').click()
    const pct = page.getByRole('progressbar')
    for (let i = 0; i < 40 && !(await button(page, '登记原位发现').isVisible()); i++) {
      const before = await pct.getAttribute('value')
      await button(page, '沿线索清理一笔').click()
      await expect(pct).not.toHaveAttribute('value', before!)
    }
    await page.getByRole('link', { name: '拿到文物台观察' }).click()
    await expect(page.getByText('现场已出露', { exact: true })).toBeVisible()
    await button(page, '登记原位发现').click()
    await expect(page.getByText('已登记出土物', { exact: true })).toBeVisible()
    await button(page, '在模型上标一处').click()
    const model = page.getByLabel('可旋转的十字刻槽陶网坠教学模型')
    await model.click({ position: { x: 6, y: 6 } })
    await expect(page.getByText(/这里是空处/)).toBeVisible()
    await model.focus()
    await model.press('ArrowRight')
    await model.press('Enter')
    await expect(page.getByLabel('我标出的观察部位')).toBeVisible()
    await page.getByLabel('我的器物观察').fill('两道刻槽在红褐色陶面上相交。')
    await button(page, '保存器物观察').click()
    await expect(page.getByText('观察已记入调查案卷。', { exact: true })).toBeVisible()
    await page.reload()
    await expect(page.getByLabel('我标出的观察部位')).toBeVisible()
    await expect(page.getByLabel('我的器物观察')).toHaveValue(/两道刻槽/)
    await nav(page).getByRole('link', { name: '调查案卷' }).click()
    await expect(nav(page).getByRole('link')).toHaveText(['探方概览', '遗址全景', '文物观察', '调查案卷'])
    const record = page.locator('.archive-evidence li')
    await expect(record).toHaveCount(1)
    await expect(record).toContainText('两道刻槽')
    await page.getByRole('checkbox', { name: /F11.*刻槽/ }).check()
    await page.getByRole('textbox').fill('刻槽可能帮助绳索固定网坠，我还要查渔网的其他线索。')
    await button(page, '保存用途推测').click()
    await expect(page.getByText('已保存，可随新发现修订。')).toBeVisible()
    await record.getByRole('link', { name: '回到原位' }).click()
    await expect(page.getByRole('heading', { name: '十字刻槽陶网坠' })).toBeVisible()
    await page.goBack()
    await record.getByRole('link', { name: '观察文物' }).click()
    await page.getByLabel('我的器物观察').fill('翻面后仍能追踪沟槽。')
    await button(page, '保存器物观察').click()
    await nav(page).getByRole('link', { name: '调查案卷' }).click()
    await page.reload()
    await expect(record).toContainText('翻面后仍能追踪沟槽')
    await expect(page.getByRole('textbox')).toHaveValue(/固定网坠/)
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    expect(errors).toEqual([])
  })
}
test.describe('触屏文物台', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } })
  test('横向选件、触摸翻面和双指缩放', async ({ page }) => {
    await page.addInitScript(withoutGpu)
    await page.goto('/?case=dazuizi#lab/reference/F35/redPalette')
    await expect(page.getByRole('heading', { name: '红色颜料石砚' })).toBeVisible()
    const model = page.getByRole('group', { name: '可旋转的文物观察台' }),
      ruler = model.locator('.specimen-ruler i')
    await model.scrollIntoViewIfNeeded()
    const orig = await model.screenshot(),
      box = (await model.boundingBox())!
    const client = await page.context().newCDPSession(page),
      x = box.x + box.width / 2,
      y = box.y + box.height / 2
    await client.send('Input.dispatchTouchEvent', {
      type: 'touchStart',
      touchPoints: [
        { x: x - 25, y, id: 1 },
        { x: x + 25, y, id: 2 },
      ],
    })
    const w = (await ruler.boundingBox())!.width
    await client.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [
        { x: x - 43, y, id: 1 },
        { x: x + 43, y, id: 2 },
      ],
    })
    await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    await expect.poll(async () => (await ruler.boundingBox())!.width).toBeGreaterThan(w + 3)
    await button(page, '翻看另一面').tap()
    expect((await model.screenshot()).equals(orig)).toBe(false)
    await page.getByRole('link', { name: 'F37 双面凹窝石饼', exact: true }).tap()
    await expect(page.getByRole('heading', { name: '双面凹窝石饼' })).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  })
})
