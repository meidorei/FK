import type { Page } from '@playwright/test'

// 从首访封面进入。已在案例中的返回操作仍由各场景直接检查。
export async function openDirectory(page: Page, url = '/') {
  await page.goto(url)
  await page.getByRole('button', { name: '进入探方首页' }).click()
  await page.getByRole('navigation', { name: '选择探方' }).waitFor()
}

// Exercise the original case and its saves against the catalogue used before it was taken offline.
export async function withH690(page: Page) {
  const path = '**/cases/index.json'
  await page.route(path, (route) => route.fulfill({ json: ['h690', 'majiayao', 'dazuizi'] }))
  return () => page.unroute(path)
}
