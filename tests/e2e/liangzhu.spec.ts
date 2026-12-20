import { test, expect } from '@playwright/test'
import { openDirectory } from './case-catalog'

test('良渚玉璧：直达、三维观察、记录与案卷', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(String(e)))

  await page.goto('/?case=liangzhu#home')
  await expect(page.getByRole('heading', { name: '良渚玉璧' }).first()).toBeVisible()

  await page.goto('/?case=liangzhu#lab')
  await expect(page.getByTestId('liangzhu-3d').or(page.getByTestId('liangzhu-photo')).first()).toBeVisible()
  await expect(page.locator('.lz-zone')).toHaveCount(8)

  await page.locator('.lz-zone').nth(2).click()
  await page.locator('.lz-field textarea').first().fill('上节刻有两只圆眼与獠牙')
  await page.locator('.lz-field textarea').nth(1).fill('可能是沟通天地的神徽')
  await page.getByRole('button', { name: /保存记录/ }).click()

  await page.goto('/?case=liangzhu#archive')
  await expect(page.getByText('上节刻有两只圆眼与獠牙')).toBeVisible()

  expect(errors).toEqual([])
})

test('首页出现第四探方且标签不为 undefined', async ({ page }) => {
  await openDirectory(page)
  await expect(page.getByText('第四探方', { exact: false })).toBeVisible()
  await expect(page.getByText('undefined', { exact: false })).toHaveCount(0)
})

test('无 WebGL 时同屏磨璧，工序可续做，形制计数独立于记录分区', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.addInitScript(() => {
    const getContext = HTMLCanvasElement.prototype.getContext
    Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {
      value(this: HTMLCanvasElement, ...args: Parameters<typeof getContext>) {
        return args[0].includes('webgl') ? null : Reflect.apply(getContext, this, args)
      },
    })
  })
  await page.goto('/?case=liangzhu#lab')
  const viewer = page.getByTestId('liangzhu-3d')
  const craft = page.getByTestId('craft-game')
  const shape = page.getByTestId('shape-game')
  await expect(viewer).toHaveAttribute('data-renderer', 'software')
  await expect(viewer).toBeInViewport({ ratio: 1 })
  await expect(craft).toBeInViewport({ ratio: 1 })
  await craft.getByRole('button', { name: '普通石灰岩' }).click()
  await expect(craft.getByRole('status')).toBeVisible()
  await expect(craft.locator('[aria-current=step]')).toContainText('选料')
  await craft.getByRole('button', { name: /透闪石软玉/ }).click()
  await page.reload()
  await expect(craft.locator('[aria-current=step]')).toContainText('切割成圆')
  for (const name of [/用线切割/, /竹管蘸解玉砂/, /由粗到细逐级加水慢磨/]) {
    await craft.getByRole('button', { name }).click()
  }
  await craft.getByRole('button', { name: /去看成品玉璧/ }).click()
  await expect(viewer).toBeFocused()
  await expect(viewer).toHaveAttribute('data-angle', /.+/)
  const initial = await viewer.getAttribute('data-angle')
  await viewer.press('ArrowRight')
  await expect(viewer).not.toHaveAttribute('data-angle', initial!)
  await page.locator('.lz-zones').getByRole('button', { name: '外缘' }).click()
  await expect(viewer).toHaveAttribute('data-focus', '2')
  await expect(shape.getByRole('status')).toHaveText('已认识 0 / 8')
  await shape.getByRole('button', { name: '外缘' }).dblclick()
  await expect(shape.getByRole('status')).toHaveText('已认识 1 / 8')
  for (const part of await shape.getByRole('button').all()) await part.click()
  await expect(page.getByTestId('shape-done')).toBeVisible()
  await expect(viewer).toBeInViewport({ ratio: 1 })
  await page.reload()
  await expect(page.getByTestId('craft-done')).toBeVisible()
  await expect(shape.getByRole('status')).toHaveText('已认识 0 / 8')
})
