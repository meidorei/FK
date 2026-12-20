import { expect, test } from '@playwright/test'

const cover = (page: import('@playwright/test').Page) => page.locator('section[aria-label="封面"]')
const portal = (page: import('@playwright/test').Page) => page.locator('.portal')

test.describe('封面入场页', () => {
  test('首访展示封面，SiteHome 不出现', async ({ page }) => {
    await page.goto('/')
    await expect(cover(page)).toBeVisible()
    await expect(portal(page)).toHaveCount(0)
    await expect(page.getByRole('heading', { name: '探方', exact: true })).toBeVisible()
    await expect(page.getByText('探赜索隐')).toBeVisible()
    await expect(page.getByText('方寸之间')).toBeVisible()
  })

  test('点击印章进入首页', async ({ page }) => {
    await page.goto('/')
    await page.getByRole('button', { name: '进入探方首页' }).click()
    await expect(portal(page)).toBeVisible()
    await expect(cover(page)).toHaveCount(0)
  })

  test('同会话刷新不再拦截', async ({ page }) => {
    await page.goto('/')
    await page.getByRole('button', { name: '进入探方首页' }).click()
    await expect(portal(page)).toBeVisible()
    await page.reload()
    await expect(portal(page)).toBeVisible()
    await expect(cover(page)).toHaveCount(0)
  })

  test('深链直达，点站点标志回到目录', async ({ page }) => {
    await page.goto('/?case=liangzhu')
    await expect(cover(page)).toHaveCount(0)
    await expect(page.locator('.lz-app')).toBeVisible()
    await page.getByRole('link', { name: '探方首页' }).click()
    await expect(portal(page)).toBeVisible()
    await expect(cover(page)).toHaveCount(0)
  })

  test('首页返回封面并再次进入', async ({ page }) => {
    await page.goto('/')
    await page.getByRole('button', { name: '进入探方首页' }).click()
    await page.getByRole('button', { name: '返回封面' }).click()
    await expect(cover(page)).toBeVisible()
    await page.getByRole('button', { name: '进入探方首页' }).click()
    await expect(portal(page)).toBeVisible()
  })

  test('键盘可进入', async ({ page }) => {
    await page.goto('/')
    const button = page.getByRole('button', { name: '进入探方首页' })
    await button.focus()
    await page.keyboard.press('Enter')
    await expect(portal(page)).toBeVisible()
  })

  test('减少动态效果下无 CSS 动画', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto('/')
    const animation = await page.locator('.cover-l0').evaluate((el) => getComputedStyle(el).animationName)
    expect(animation).toBe('none')
    await expect(page.getByRole('button', { name: '进入探方首页' })).toBeVisible()
  })

  for (const size of [{ width: 1366, height: 768 }, { width: 1440, height: 900 }, { width: 375, height: 667 }]) {
    test(`无横向滚动 ${size.width}x${size.height}`, async ({ page }) => {
      await page.setViewportSize(size)
      await page.goto('/')
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      )
      expect(overflow).toBeLessThanOrEqual(0)
    })
  }
})