import { test, expect } from '@playwright/test'
import { withH690 } from './case-catalog'

test('从盘中拖换实物、标记三维断缘，档案按原位证据回放', async ({ page }) => {
  await withH690(page)
  await page.addInitScript(() => {
    Object.defineProperty(window, 'indexedDB', {
      get() {
        throw Error('本机存档切换到 localStorage')
      },
    })
    if (localStorage.getItem('tanfang-h690-v1')) return
    const entries: { uid: string; time: number; action: Record<string, unknown> }[] = []
    const entry = (action: Record<string, unknown>) =>
      entries.push({ uid: String(entries.length + 1), time: Date.now(), action })
    for (const [id, layer] of [
      ['JD00076', 1],
      ['JD13918', 3],
      ['JD02017', 3],
    ]) {
      for (let i = 0; i < 6; i++) entry({ type: 'brush', id })
      entry({ type: 'record', id, layer, note: '保存原位' })
      entry({ type: 'take', id })
    }
    localStorage.setItem(
      'tanfang-h690-v1',
      JSON.stringify({ active: 'field', runs: [{ id: 'field', started: 1, entries }] }),
    )
  })
  await page.goto('/#lab')
  const board = page.getByLabel('三维陶片对照台', { exact: true }),
    canvas = board.locator('canvas')
  await expect(canvas).toHaveAttribute('data-renderer', 'webgl')
  await page
    .getByRole('button', { name: '选取标本 JD02017' })
    .dragTo(board, { targetPosition: { x: 75, y: 100 } })
  await expect(board).toContainText('A · JD02017')
  await expect(canvas).toHaveAttribute('data-renderer', 'webgl')
  await page
    .getByRole('button', { name: '选取标本 JD00076' })
    .dragTo(board, { targetPosition: { x: 85, y: 110 } })
  await expect(board).toContainText('A · JD00076')
  await expect(canvas).toHaveAttribute('data-renderer', 'webgl')
  await page.getByRole('button', { name: /标记疑似断缘/ }).click()
  const points = await canvas.evaluate((el) => {
    const c = el as HTMLCanvasElement,
      tmp = document.createElement('canvas')
    tmp.width = c.width
    tmp.height = c.height
    const ctx = tmp.getContext('2d')!
    ctx.drawImage(c, 0, 0)
    const data = ctx.getImageData(0, 0, c.width, c.height).data
    return [0, 1].map((slot) => {
      const y = Math.floor(c.height * 0.5)
      for (let x = Math.floor((slot * c.width) / 2); x < ((slot + 1) * c.width) / 2; x++) {
        if (data[(y * c.width + x) * 4 + 3] > 180)
          return { x: ((x + 1) * c.clientWidth) / c.width, y: (y * c.clientHeight) / c.height }
      }
      throw Error('当前行没有陶片')
    })
  })
  for (const point of points) await board.click({ position: point })
  await expect(board.locator('.edge-pin')).toHaveCount(2)
  await page.getByRole('button', { name: '提交拼合判断' }).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog.getByTestId('replay-link')).toBeVisible()
  const link = dialog.getByTestId('replay-link'),
    before = await link.getAttribute('d')
  await dialog.getByRole('slider').press('End')
  await expect(link).not.toHaveAttribute('d', before!)
  await dialog.getByRole('button', { name: /B · JD13918/ }).click()
  await expect(dialog).toContainText('下层灰褐土')
  await page.reload()
  await expect(board.locator('.edge-pin')).toHaveCount(2)
  await page.getByRole('link', { name: '调查案卷', exact: true }).click()
  await expect(page.getByText(/学生标记疑似断缘/)).toBeVisible()
})
