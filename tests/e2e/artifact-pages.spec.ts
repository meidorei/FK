import { expect, test } from '@playwright/test'

for (const [width, height] of [[1366, 768], [390, 844]]) {
  test.describe('器物操作 · ' + width, () => {
    const touch = width === 390
    test.use({ viewport: { width, height }, hasTouch: touch, reducedMotion: 'reduce' })

    test('青花按画布实际尺寸落笔，烧成后显示自己的纹样', async ({ page }) => {
      await page.goto('/?case=blue-white-vase#lab')
      const canvas = page.getByTestId('bw-paint-canvas')
      const layers = page.getByRole('group', { name: '画笔分区' })
      const product = page.getByTestId('blue-white-plate-3d')
      const fire = page.getByRole('button', { name: /入窑烧成/ })
      await expect(product).toHaveAttribute('data-renderer', /.+/)
      if (!touch) {
        await expect(canvas).toBeInViewport({ ratio: 1 })
        await expect(fire).toBeInViewport({ ratio: 1 })
      }
      const previews = page.getByRole('group', { name: '传统样式' }).locator('canvas')
      await expect(previews).toHaveCount(4)
      const samples = await previews.evaluateAll(items => items.map(el => (el as HTMLCanvasElement).toDataURL()))
      expect(new Set(samples).size).toBe(4)
      const blank = await product.screenshot()
      const ink = (radius: number) => canvas.evaluate((el: HTMLCanvasElement, r) => {
        const [red, , blue] = el.getContext('2d')!.getImageData(256 + r, 256, 1, 1).data
        return blue > red
      }, radius)
      async function paint(radius: number) {
        const { width, height } = await canvas.evaluate(el => el.getBoundingClientRect().toJSON())
        const position = { x: width * (256 + radius) / 512, y: height / 2 }
        if (touch) await canvas.tap({ position })
        else await canvas.click({ position })
      }
      await expect(layers.getByRole('button', { name: /盘心/ })).toHaveAttribute('aria-pressed', 'true')
      await paint(0)
      expect(await ink(0)).toBe(true)
      await paint(220)
      expect(await ink(220)).toBe(false)
      const guides = page.getByRole('button', { name: '分区线' })
      const drawing = () => canvas.evaluate((el: HTMLCanvasElement) => el.toDataURL())
      const beforeToggle = await drawing()
      await expect(guides).toHaveAttribute('aria-pressed', 'true')
      await guides.click()
      await expect(guides).toHaveAttribute('aria-pressed', 'false')
      await expect(page.locator('.bw-paint-guide')).toHaveCount(0)
      await guides.click()
      await expect(page.locator('.bw-paint-guide')).toBeVisible()
      expect(await drawing()).toBe(beforeToggle)
      const density = page.getByRole('slider', { name: '分水浓淡' })
      await density.press('End')
      await expect(density).toHaveAttribute('aria-valuetext', '第 5 档，共 5 档')
      await layers.getByRole('button', { name: /内壁/ }).click()
      await paint(150)
      expect(await ink(150)).toBe(true)
      await layers.getByRole('button', { name: /口沿/ }).click()
      await paint(220)
      expect(await ink(220)).toBe(true)
      await page.getByRole('button', { name: '清空' }).click()
      for (const r of [0, 150, 220]) expect(await ink(r)).toBe(false)
      await page.getByRole('button', { name: '宝相莲' }).click()
      await paint(220)
      await expect(page.getByText('已落笔 1 下', { exact: true })).toBeVisible()
      await fire.click()
      await expect(product).toHaveAttribute('data-renderer', /.+/)
      await expect(product).toBeInViewport()
      await expect(page.locator('#bw-product')).toContainText('这就是你绘制的青花盘')
      expect((await product.screenshot()).equals(blank)).toBe(false)
      await product.press('ArrowLeft')
      await expect(product).toBeFocused()
    })
  })
}

for (const [width, height] of [[1100, 780], [390, 844]]) {
  test('器物操作、知识与案卷沿用练习台标题和深色背景 · ' + width, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await page.emulateMedia({ reducedMotion: 'reduce' })
    const title = page.locator('.work-heading h1')
    const headingStyle = () => title.evaluate(el => {
      const { fontFamily, fontSize, color, colorScheme } = getComputedStyle(el)
      return { fontFamily, fontSize, color, colorScheme }
    })
    await page.goto('/?case=bianzhong#home')
    const shared = await headingStyle()
    expect(shared.colorScheme).toBe('dark')
    async function checkHeading(text: string) {
      await expect(title).toHaveText(text)
      expect(await headingStyle()).toEqual(shared)
      await expect(page.locator('.work-links')).toBeVisible()
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
    }
    for (const [id, name] of [['liangzhu', '磨璧观察'], ['blue-white-vase', '绘青花'], ['bronze-mirror', '磨镜成鉴']]) {
      await page.goto('/?case=' + id + '#lab')
      await checkHeading(name)
      await expect(page.locator('.lz-craft, .bw-studio')).toHaveCSS('background-color', 'rgb(36, 40, 33)')
      await page.getByRole('link', { name: /我的案卷 · 0/ }).click()
      await checkHeading('观察案卷')
      await expect(page.locator('.lz-paper')).toHaveCSS('color-scheme', 'light')
      await page.goto('/?case=' + id + '#knowledge')
      const jump = page.getByRole('button', { name: '知识小测 · 6 题' })
      await expect(jump).toBeVisible()
      await checkHeading('文物知识')
      await expect(page.locator('.lz-card')).toHaveCount(6)
      await jump.click()
      const quiz = page.getByRole('region', { name: '知识小测' })
      await expect(quiz).toBeFocused()
      await expect(quiz).toBeInViewport()
      await expect(quiz).toHaveCSS('background-color', 'rgb(36, 40, 33)')
      await expect(page).toHaveURL('/?case=' + id + '#knowledge')
    }
  })
}

test('三件器物只在画布内响应滚轮缩放，画布外仍能滚动页面', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 })
  for (const id of ['liangzhu', 'blue-white-vase', 'bronze-mirror']) {
    await page.goto('/?case=' + id + '#lab')
    const canvas = page.locator('.lz-3d canvas')
    await expect(canvas).toHaveAttribute('data-renderer', /.+/)
    await canvas.evaluate(el => el.scrollIntoView({ block: 'center' }))
    await canvas.hover()
    const before = await canvas.screenshot()
    const top = await page.evaluate(() => window.scrollY)
    await page.mouse.wheel(0, 120)
    await expect.poll(async () => !(await canvas.screenshot()).equals(before)).toBe(true)
    expect(await page.evaluate(() => window.scrollY)).toBe(top)
    await page.mouse.move(8, 300)
    await page.mouse.wheel(0, 120)
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(top)
  }
})

test('知识数据与图片可分别重试，小测保留六题和重做入口', async ({ page }) => {
  let requests = 0
  await page.route('**/cases/liangzhu/knowledge.json', route => {
    requests++
    if (requests === 1) return route.fulfill({ status: 503 })
    if (requests === 2) return route.fulfill({ json: [] })
    return route.continue()
  })
  await page.route('**/cases/liangzhu/bi-front.jpg', route => route.abort(), { times: 1 })
  await page.goto('/?case=liangzhu#knowledge')
  const retry = page.getByRole('button', { name: '重新读取' })
  await expect(page.getByRole('alert')).toContainText('知识数据加载失败')
  await retry.click()
  await expect(page.getByRole('alert')).toContainText('知识数据格式不正确')
  await retry.click()
  await expect(page.getByRole('article')).toHaveCount(6)
  await page.getByRole('button', { name: /图片暂不可用/ }).click()
  const photo = page.getByRole('article').first().locator('img')
  await expect.poll(() => photo.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0)
  const questions = page.locator('.lz-q')
  const submit = page.getByRole('button', { name: /提交/ })
  await expect(questions).toHaveCount(6)
  for (const question of await questions.all()) {
    await expect(submit).toBeDisabled()
    await question.getByRole('radio').first().check()
  }
  await submit.click()
  await expect(page.locator('.lz-q-explain')).toHaveCount(6)
  await page.getByRole('button', { name: /重做/ }).click()
  await expect(page.getByRole('radio', { checked: true })).toHaveCount(0)
  await expect(submit).toBeDisabled()
})

test.describe('器物案卷 · 触屏', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true })

  test('三案从空卷继续，选区、记录、恢复和打印互相独立', async ({ page }) => {
    await page.addInitScript(() => {
      window.print = () => { document.body.dataset.printed = 'true' }
    })
    for (const [id, part, ref] of [
      ['liangzhu', '外缘', '1917.974'],
      ['blue-white-vase', '口沿', '1954.579'],
      ['bronze-mirror', '钮', '1995.298'],
    ]) {
      await page.goto('/?case=' + id + '#archive')
      await page.getByRole('link', { name: '回到观察页' }).tap()
      const zone = page.locator('.lz-zones').getByRole('button', { name: part, exact: true })
      await zone.tap()
      await expect(zone).toHaveAttribute('aria-pressed', 'true')
      const fields = page.getByRole('textbox')
      await expect(fields).toHaveCount(2)
      const note = '观察' + part + ' · ' + 'A'.repeat(60)
      await fields.first().fill(note)
      await expect(fields.first()).toHaveCSS('color', 'rgb(58, 53, 38)')
      await expect(fields.first()).toHaveCSS('caret-color', 'rgb(58, 53, 38)')
      await expect(fields.first()).toHaveCSS('background-color', 'rgb(255, 254, 249)')
      expect(await fields.first().evaluate(el => getComputedStyle(el, '::placeholder').color)).toBe('rgb(117, 104, 80)')
      await fields.last().fill('待比较')
      await page.getByRole('button', { name: /保存记录/ }).tap()
      await expect(fields.first()).toHaveValue('')
      await expect(fields.last()).toHaveValue('')
      await page.getByRole('button', { name: '页面导航' }).tap()
      await page.getByRole('link', { name: '观察案卷' }).tap()
      await expect(page).toHaveURL(/#archive$/)
      await page.reload()
      await expect(page.getByRole('cell')).toHaveText([part, note, '待比较'])
      await expect(page.locator('.lz-source')).toContainText(ref)
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
      await page.getByRole('button', { name: '打印案卷' }).tap()
      await expect(page.locator('body')).toHaveAttribute('data-printed', 'true')
    }
  })

  test('案卷写入失败时换页不丢记录，重试不重复追加', async ({ page }) => {
    await page.goto('/?case=blue-white-vase#lab')
    await page.evaluate(() => {
      const write = Storage.prototype.setItem
      Storage.prototype.setItem = function (key, value) {
        if (key === 'tanfang-blue-white-plate-journal') {
          Storage.prototype.setItem = write
          throw new DOMException('写入失败', 'QuotaExceededError')
        }
        write.call(this, key, value)
      }
    })
    const save = page.getByRole('button', { name: /保存记录/ })
    await page.getByRole('textbox').first().fill('   ')
    await save.tap()
    await expect(save).toContainText('（0）')
    await page.getByRole('textbox').first().fill('中心为团花')
    await save.tap()
    await expect(page.getByRole('alert')).toContainText('未能保存到本机')
    await page.getByRole('link', { name: '查看案卷' }).tap()
    await expect(page.getByRole('cell')).toHaveText(['盘心', '中心为团花', '—'])
    await page.getByRole('button', { name: '重试保存' }).tap()
    await expect(page.getByRole('alert')).toHaveCount(0)
    await page.reload()
    await expect(page.getByRole('cell')).toHaveText(['盘心', '中心为团花', '—'])
  })
})
