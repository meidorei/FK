import { expect, test, type Page } from '@playwright/test'

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const routes = {
  majiayao: 'field',
  dazuizi: 'home',
  nanhai: 'dive',
}

// 模拟 IndexedDB 不能打开且后备存储已满。会话存储可用，里面还有之前留下的工作。
function storageFull() {
  Object.defineProperty(window, 'indexedDB', { value: undefined })
  sessionStorage.setItem('tanfang-majiayao-v1-pending', JSON.stringify([
    { uid: 'original', time: 1, action: { type: 'sweep', id: 4, paths: [[[0.4, 0.5], [0.6, 0.5]]] } },
  ]))
  sessionStorage.setItem('tanfang-dazuizi-first-survey', 'active')
  sessionStorage.setItem('tanfang-dazuizi-hypothesis-drafts', JSON.stringify({
    F3: { text: '原来的草稿', citations: ['F3/grain'] },
  }))
  sessionStorage.setItem('tanfang-nanhai-slate-choice', JSON.stringify({ task: 'steel', resume: null }))
  sessionStorage.setItem('nanhai-handover-draft', JSON.stringify({ known: '原来的手记' }))
  sessionStorage.setItem('tanfang-nanhai-dive-view-1', 'null')
  const set = Storage.prototype.setItem
  Storage.prototype.setItem = function (key, value) {
    if (this === localStorage) throw new DOMException('storage full', 'QuotaExceededError')
    set.call(this, key, value)
  }
}

for (const [id, route] of Object.entries(routes)) {
  test(id + ' 无法创建本机案卷时明示风险，临时试玩与旧记录隔离', async ({ page }) => {
    await page.addInitScript(storageFull)
    await page.goto('/?case=' + id + '#' + route)
    const failure = page.getByRole('alert')
    await expect(failure).toContainText('无法打开本机案卷')
    await expect(page.getByText(/QuotaExceededError|正在打开|正在调取/)).toHaveCount(0)
    await expect(button(page, '重新读取')).toBeVisible()
    const original = () => page.evaluate(() => ({ ...sessionStorage }))
    const previous = await original()
    await button(page, '临时试玩').click()
    const banner = page.getByRole('note').filter({ hasText: '临时试玩' })
    await expect(banner).toContainText('刷新或离开本案后会丢失')
    const archive = page.getByRole('navigation', { name: '主导航' }).getByRole('link', { name: /案卷/ })
    if (id === 'majiayao') {
      await expect(page.getByRole('progressbar', { name: '陶面出露' })).toHaveAttribute('value', '0')
      const progress = page.locator('progress[aria-label="陶面出露"]')
      for (let i = 0; i < 32 && await progress.getAttribute('value') !== '100'; i++)
        await button(page, '辅助清扫').click()
      await button(page, '返回探方').click()
      await button(page, '登记出土位置').click()
      await button(page, '提取陶片').click()
      await expect(page.getByText('1 / 8 已提取')).toBeVisible()
      await archive.click()
      await expect(page.getByRole('row').filter({ hasText: 'BS05' })).toContainText('已提取')
    } else if (id === 'dazuizi') {
      await page.getByRole('link', { name: '去 F3 看破罐里留下了什么' }).click()
      const register = button(page, '登记原位发现')
      for (let i = 0; i < 40 && !(await register.isVisible()); i++) await button(page, '沿线索清理一笔').click()
      await register.click()
      await archive.click()
      const note = page.getByLabel('这些发现让你怎样解释这里？')
      await expect(note).toHaveValue('')
      await page.getByRole('checkbox', { name: /破罐与炭化谷物/ }).check()
      await note.fill('临时判断')
      await button(page, '保存用途推测').click()
      await expect(page.getByRole('paragraph').filter({ hasText: '临时判断' })).toBeVisible()
    } else {
      const board = page.getByLabel('潜水手板')
      await expect(board).toHaveAttribute('data-step', 'zero')
      await page.getByRole('button', { name: /^任务清单/ }).click()
      await page.getByRole('button', { name: /^断木定位/ }).click()
      await expect(board).toHaveAttribute('data-step', 'woodHook')
      await archive.click()
      await page.getByRole('link', { name: '回到海床' }).click()
      await expect(board).toHaveAttribute('data-step', 'woodHook')
      await archive.click()
    }
    await expect(page.getByRole('link', { name: '返回探方列表' })).toBeVisible()
    await expect(banner).toBeVisible()
    expect(await original()).toEqual(previous)
    expect(await page.evaluate(() => localStorage.length)).toBe(0)
    await page.reload()
    await expect(failure).toContainText('无法打开本机案卷')
    await expect(banner).toHaveCount(0)
  })
}
