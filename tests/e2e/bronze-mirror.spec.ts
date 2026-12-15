import { expect, test } from '@playwright/test'

test('铜镜年代与馆藏记录一致，按年代答题可得分', async ({ page }) => {
  const period = '公元 9 年至 23 年'
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  const cover = page.getByRole('article', { name: '中国铜镜' })
  const previous = page.getByRole('button', { name: '上一张' })
  for (const name of ['居延汉简', '莲花藻井', '一钟双音', '中国铜镜']) {
    await previous.click()
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(name)
  }
  await expect(cover).toContainText(period)
  await cover.getByRole('link', { name: '查看探方概览' }).click()
  await expect(page).toHaveURL('/?case=bronze-mirror#home')
  await expect(page.locator('.lz-facts > div').filter({ hasText: '器物年代' }).locator('b')).toHaveText(period)

  await page.getByRole('main').getByRole('link', { name: '文物知识' }).click()
  await expect(page.locator('.lz-card').filter({ hasText: '1995.298' })).toContainText(period)
  const questions = page.locator('.lz-q')
  const dating = questions.filter({ hasText: '年代' })
  await dating.getByRole('radio', { name: period, exact: true }).check()
  for (const question of await questions.filter({ hasNotText: '年代' }).all()) {
    await question.getByRole('radio').first().check()
  }
  await page.getByRole('button', { name: /提交/ }).click()
  await expect(dating.locator('.lz-q-explain.ok')).toContainText('1995.298')
  await expect(dating.locator('.lz-q-explain.ok')).toContainText(period)
})
