import { expect, test } from '@playwright/test'
import { withH690 } from './case-catalog'

const cases = [
  {
    name: '大辛庄',
    url: '/#field',
    ground: /^清扫 .+ 的土面$/,
    start: '探点 B2 JD00076',
    east: '探点 D1 JD01256',
    last: '探点 C1 JD00217',
    count: 5,
    assist: '辅助扫一笔',
  },
  {
    name: '半山',
    url: '/?case=majiayao&spot=BS05#field',
    ground: /^半山探方清扫土面$/,
    start: '探点 C1 BS05',
    east: '探点 B4 BS04',
    last: '探点 A2 BS03',
    count: 8,
    assist: '辅助清扫',
  },
]

test('H690 可在全景翻层后取消，也可选中同一网格的下层陶片', async ({ page }) => {
  await withH690(page)
  await page.goto('/#field')
  const mini = page.getByRole('group', { name: '立体布方记录' })
  const open = page.getByRole('button', { name: '放大全景' })
  const dialog = page.getByRole('dialog', { name: 'H690 灰坑全景' })
  const tag = page.locator('.macro-tag')
  await expect(page.getByTestId('macro-surface')).toHaveAttribute('data-ready', 'true')
  await open.click()
  await dialog.getByRole('button', { name: '第 2 层' }).click()
  await expect(dialog.getByRole('button', { name: '探点 B2 JD02083' })).toBeVisible()
  await expect(tag).toContainText('JD00076')
  await page.keyboard.press('Escape')
  await expect(mini.getByRole('button', { name: '探点 B2 JD00076' })).toHaveAttribute('aria-pressed', 'true')
  await open.click()
  await dialog.getByRole('button', { name: '第 2 层' }).click()
  await dialog.getByRole('button', { name: '探点 B2 JD02083' }).click()
  await expect(page.locator('.field-camera')).toHaveAttribute('aria-busy', 'true')
  await expect(page.getByTestId('macro-surface')).toHaveAttribute('data-ready', 'true')
  await expect(tag).toContainText('JD02083')
  await expect(mini.getByRole('button', { name: '探点 B2 JD02083' })).toHaveAttribute('aria-pressed', 'true')
})

for (const site of cases) {
  test(site.name + '从全景平移到土面，途中改点并保留原笔迹', async ({ page }) => {
    if (site.name === '大辛庄') await withH690(page)
    await page.setViewportSize({ width: 1366, height: 768 })
    await page.goto(site.url)
    const map = page.getByRole('group', { name: '立体布方记录' })
    const surface = page.getByLabel(site.ground)
    const stage = page.locator('.field-camera')
    const meter = page.getByRole('progressbar')
    await expect(surface).toHaveAttribute('data-ready', 'true')
    await expect(map.getByRole('button')).toHaveCount(site.count)
    await page.getByRole('button', { name: site.assist }).click()
    await expect(map.getByRole('button', { name: site.start })).toHaveAttribute('aria-description', '清扫中')
    const saved = await meter.getAttribute('value')

    // Track where the centre of the departing piece is actually drawn in the viewport.
    await page.evaluate(() => {
      const canvas = document.querySelector<HTMLCanvasElement>('.field-camera-flight')!
      const ctx = canvas.getContext('2d')!
      let first: HTMLCanvasElement | undefined
      const values: number[] = []
      Object.assign(window, { cameraCentre: values })
      ctx.drawImage = new Proxy(ctx.drawImage, {
        apply(fn, receiver, args) {
          const [image, x, y] = args
          if (image instanceof HTMLCanvasElement) {
            first ??= image
            if (image === first) {
              const centre = ctx
                .getTransform()
                .transformPoint({ x: x + image.width / 2, y: y + image.height / 2 })
              values.push(centre.x / canvas.width)
            }
          }
          return Reflect.apply(fn, receiver, args)
        },
      })
    })
    await page.getByRole('button', { name: '放大全景' }).click()
    await page.getByRole('dialog').getByRole('button', { name: site.east }).click()
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await expect(map.getByRole('button', { name: site.east })).toHaveAttribute('aria-pressed', 'true')
    await expect(stage).toHaveAttribute('aria-busy', 'false')
    const centres = await page.evaluate(() => (window as Window & { cameraCentre: number[] }).cameraCentre)
    expect(centres.length).toBeGreaterThan(4)
    expect(centres[0]).toBeCloseTo(0.5, 2)
    expect(Math.min(...centres)).toBeLessThan(0.32)

    await map.getByRole('button', { name: site.start }).click()
    await expect(stage).toHaveAttribute('aria-busy', 'true')
    await map.getByRole('button', { name: site.last }).click()
    const bounds = (await stage.boundingBox())!
    await page.mouse.click(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2)
    await expect(surface).toHaveAttribute('data-ready', 'true')
    await expect(map.getByRole('button', { name: site.last })).toHaveAttribute('aria-description', '未清扫')
    await expect(map.getByRole('button', { name: site.last })).toHaveAttribute('aria-pressed', 'true')
    await expect(page.getByRole('dialog')).toHaveCount(0)

    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.evaluate(() => {
      const overlay = document.querySelector<HTMLCanvasElement>('.field-camera-flight')!
      const observer = new MutationObserver(() => {
        if (!overlay.hidden) overlay.setAttribute('data-displayed', 'true')
      })
      observer.observe(overlay, { attributeFilter: ['hidden'] })
    })
    await map.getByRole('button', { name: site.start }).click()
    await expect(surface).toHaveAttribute('data-ready', 'true')
    await expect(stage).toHaveAttribute('aria-busy', 'false')
    await expect(stage.locator('.field-camera-flight')).not.toHaveAttribute('data-displayed', 'true')
    await expect(meter).toHaveAttribute('value', saved!)
  })
}
