import { expect, test } from '@playwright/test'
import { openDirectory } from './case-catalog'

test('青铜爵实物模型加载后可标注六处，入卷与重新观察各自保留记录', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await openDirectory(page)
  await page.getByRole('link', { name: /青铜爵部位观察/ }).click()
  await expect(page).toHaveURL('/?case=bronze-jue#home')
  await expect(page.locator('.overview-kicker')).toContainText('第十探方')
  await page.getByRole('link', { name: '开始观察' }).click()
  const canvas = page.getByTestId('jue-3d')
  await expect(canvas).toHaveAttribute('data-model', 'real', { timeout: 30000 })
  const save = page.getByRole('button', { name: '写入案卷' })
  await expect(save).toBeDisabled()
  // 以初始视角的画布中心为原点，用画布高度换算屏幕偏移。
  const points = [
    ['流', -0.220, -0.218], ['尾', 0.161, -0.234], ['鋬', 0.139, 0],
    ['柱', 0.044, -0.297], ['三足', 0.112, 0.281], ['纹饰带', 0.017, 0.011],
  ] as const
  const { width, height } = await canvas.evaluate(el => el.getBoundingClientRect().toJSON())
  for (const [part, dx, dy] of points) {
    await canvas.click({ position: { x: width / 2 + dx * height, y: height * (0.5 + dy) } })
    await expect(page.locator('.jue-part-detail h3')).toHaveText(part)
  }
  await expect(page.getByTestId('jue-complete')).toBeVisible()
  await page.getByLabel('观察：你看到什么').fill('口沿有两根柱。')
  await expect(save).toBeDisabled()
  await page.getByLabel('推测：你怎么解释').fill('三足可能有助于站稳。')
  await save.click()
  await expect(page).toHaveURL('/?case=bronze-jue#archive')
  await page.reload()
  const record = page.locator('tbody tr')
  await expect(record).toHaveCount(1)
  await expect(record).toContainText('流、尾、鋬、柱、三足、纹饰带（6/6）')
  await expect(record).toContainText('口沿有两根柱。')
  await expect(record).toContainText('三足可能有助于站稳。')
  await page.getByRole('link', { name: '部位观察' }).click()
  await page.getByRole('button', { name: /前部槽形倾注口/ }).click()
  await page.getByRole('button', { name: '重新观察' }).click()
  await expect(page.locator('.jue-count')).toHaveText('已识别 0/6')
  await page.getByRole('link', { name: '观察案卷' }).click()
  await expect(record).toHaveCount(1)
})

test('触屏关闭 WebGL 时可在照片上标注，写入失败保留两栏文字', async ({ browser, baseURL }) => {
  const page = await browser.newPage({ baseURL, viewport: { width: 390, height: 844 }, hasTouch: true })
  try {
    await page.addInitScript(() => {
      const getContext = HTMLCanvasElement.prototype.getContext
      Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {
        value(this: HTMLCanvasElement, type: string, ...args: unknown[]) {
          return type.includes('webgl') ? null : Reflect.apply(getContext, this, [type, ...args])
        },
      })
      const set = Storage.prototype.setItem
      Storage.prototype.setItem = function (key, value) {
        if (key === 'tanfang-bronze-jue-v2') throw new DOMException('存储已满', 'QuotaExceededError')
        set.call(this, key, value)
      }
    })
    await page.goto('/?case=bronze-jue#lab')
    const photo = page.getByTestId('jue-3d')
    await expect(photo).toHaveAttribute('data-degraded', 'true')
    await expect(photo.locator('img')).toHaveJSProperty('naturalWidth', 717)
    for (const name of ['流', '尾', '鋬', '柱', '三足', '纹饰带']) {
      await photo.getByRole('button', { name, exact: true }).tap()
    }
    await expect(page.locator('.jue-count')).toHaveText('已识别 6/6')
    const inputs = page.getByRole('textbox')
    await inputs.first().fill('三足')
    await inputs.last().fill('支撑')
    await page.getByRole('button', { name: '写入案卷' }).tap()
    await expect(page.getByText(/浏览器未能保存案卷/)).toBeVisible()
    await expect(inputs.first()).toHaveValue('三足')
    await expect(inputs.last()).toHaveValue('支撑')
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390)
  } finally {
    await page.context().close()
  }
})

test('青铜爵六张知识卡配图与小测答案可用', async ({ page }) => {
  await page.goto('/?case=bronze-jue#knowledge')
  const images = page.locator('.lz-card img')
  await expect(images).toHaveCount(6)
  await images.evaluateAll(els => Promise.all(els.map(img => (img as HTMLImageElement).decode())))
  for (const name of [/三足、前有流/, /外范与内范芯之间/, /范缝与榫卯记号/, /^足端$/, /^柱$/, /刻在外范内壁上/]) {
    await page.getByRole('radio', { name }).check()
  }
  await page.getByRole('button', { name: /提交（已答 6\/6/ }).click()
  await expect(page.locator('.lz-score')).toHaveText('得分 6 / 6')
  await expect(page.locator('.lz-q-explain.ok')).toHaveCount(6)
})
