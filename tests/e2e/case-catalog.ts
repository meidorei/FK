import type { Page } from '@playwright/test'

// Exercise the original case and its saves against the catalogue used before it was taken offline.
export async function withH690(page: Page) {
  const path = '**/cases/index.json'
  await page.route(path, (route) => route.fulfill({ json: ['h690', 'majiayao', 'dazuizi'] }))
  return () => page.unroute(path)
}
