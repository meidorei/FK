import { expect, test } from '@playwright/test'
import { openDirectory } from './case-catalog'

test('铜镜年代与馆藏记录一致，按年代答题可得分', async ({ page }) => {
  const period = '公元 9 年至 23 年'
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await openDirectory(page)
  const cover = page.getByRole('article', { name: '中国铜镜' })
  const previous = page.getByRole('button', { name: '上一张' })
  for (const name of ['青铜爵', '居延汉简', '莲花藻井', '一钟双音', '中国铜镜']) {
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

test('磨镜进度、翻面和照镜开关，切到案卷会停止视频', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.addInitScript(() => {
    let requests = 0
    Object.defineProperty(navigator, 'mediaDevices', {
      value: {
        async getUserMedia() {
          document.body.dataset.videoRequests = String(++requests)
          if (requests === 1) throw new DOMException('模拟拒绝', 'NotAllowedError')
          const canvas = document.createElement('canvas')
          const stream = canvas.captureStream()
          canvas.getContext('2d')!.fillRect(0, 0, canvas.width, canvas.height)
          return stream
        },
      },
    })
  })
  await page.goto('/?case=bronze-mirror#lab')
  const surface = page.getByTestId('bm-polish-canvas')
  const progress = page.getByRole('progressbar')
  const finish = page.getByRole('button', { name: /镜成 ·/ })
  const camera = page.getByTestId('bm-camera-toggle')
  await expect(camera).toBeDisabled()
  await expect(progress).toHaveJSProperty('value', 0)
  await expect(finish).toBeDisabled()
  await expect(surface).toBeInViewport({ ratio: 1 })
  const { x, y, width, height } = (await surface.boundingBox())!
  await page.mouse.move(x + width * 0.2, y + height * 0.2)
  await page.mouse.down()
  for (let row = 0; row <= 8; row++) {
    await page.mouse.move(x + width * (row % 2 ? 0.2 : 0.8), y + height * (0.2 + row * 0.075), { steps: 10 })
    const value = await progress.evaluate((el: HTMLProgressElement) => el.value)
    await expect(progress).toHaveAccessibleName('已擦亮 ' + Math.floor(value * 100) + '%')
    await expect(finish).toBeEnabled({ enabled: value >= 0.55 })
  }
  await page.mouse.up()
  await expect(finish).toBeEnabled()
  expect(await progress.evaluate((el: HTMLProgressElement) => el.value)).toBeGreaterThanOrEqual(0.55)
  await finish.click()
  await expect(page.getByRole('button', { name: '背面 · 纹饰' })).toHaveAttribute('aria-pressed', 'true')
  await expect(camera).toBeEnabled()
  expect(await page.locator('body').getAttribute('data-video-requests')).toBeNull()
  await camera.click()
  await expect(page.getByText(/没有摄像头权限/)).toBeVisible()
  for (const leave of [false, true]) {
    await camera.click()
    await expect(camera).toHaveText('关闭照镜')
    const track = await page.evaluateHandle(() => (document.querySelector('video')!.srcObject as MediaStream).getVideoTracks()[0])
    expect(await track.evaluate(t => t.readyState)).toBe('live')
    if (leave) await page.getByRole('link', { name: '观察案卷' }).click()
    else await camera.click()
    await expect.poll(() => track.evaluate(t => t.readyState)).toBe('ended')
  }
})
