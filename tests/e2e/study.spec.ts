import { expect, test, type Page } from '@playwright/test'

async function visit(page: Page, id: string, width: number, height: number) {
  await page.setViewportSize({ width, height })
  await page.goto('/?case=' + id + '#home')
  await expect(page.locator('.study-grid')).toBeVisible()
  await page.locator('.study-grid img').evaluateAll(images => Promise.all(images.map(el => (el as HTMLImageElement).decode())))
  await expect(page.getByRole('button', {name: '写入案卷'})).toBeDisabled()
  expect(await page.evaluate(() => document.body.scrollWidth <= window.innerWidth)).toBe(true)
  if (process.env.TANFANG_SHOTS) await page.screenshot({ path: process.env.TANFANG_SHOTS + '/' + id + '-' + width + '.png' })
}

async function saveAndRestore(page: Page) {
  const save = page.getByRole('button', { name: '写入案卷' })
  await expect(save).toBeEnabled()
  await page.reload()
  await save.click()
  const commit = page.getByRole('button', {name:'保存并查看案卷'})
  await page.getByLabel('观察到的现象').fill('已经观察到接续的证据')
  await expect(commit).toBeDisabled()
  await page.getByLabel('我的推测').fill('还需要结合原始记录')
  await commit.click()
  await expect(page).toHaveURL(/#archive$/)
  await expect(page.getByText('已经观察到接续的证据')).toBeVisible()
  await page.reload()
  await expect(page.getByText('还需要结合原始记录')).toBeVisible()
  await page.getByRole('link', { name: '返回操作台' }).click()
  await page.getByRole('button', {name:'重新练习'}).click()
  await page.getByRole('button', {name:'确认重新练习'}).click()
  await expect(save).toBeDisabled()
  await expect(page.getByText('我的案卷 · 1')).toBeVisible()
}

for (const [w,h] of [[1366,768],[1440,900]]) {
  test('六处测音、播放、错误复奏、键盘和入卷 ' + w, async ({page}) => {
    await visit(page,'bianzhong',w,h)
    for (const name of ['甲','乙','丙']) for (const pos of ['正鼓','侧鼓'])
      await page.getByRole('button', {name:name+'钟'+pos}).click()
    await expect(page.getByText('6 / 6')).toBeVisible()
    await page.getByRole('button',{name:'听示范'}).click()
    await expect(page.locator('.sounding')).toHaveCount(1)
    await expect(page.getByRole('button',{name:'听示范'})).toBeEnabled()
    await page.keyboard.press('6')
    await expect(page.getByText(/再试一次/)).toBeVisible()
    for (const n of '1325') await page.keyboard.press(n)
    await saveAndRestore(page)
  })
  test('核对参考纹样，微调三圈，保存复原案卷 ' + w, async ({page}) => {
    await visit(page,'dunhuang',w,h)
    await page.getByText('查看参考图').click()
    await expect(page.getByText('右转一格')).toBeDisabled()
    await page.getByRole('button', {name: '返回复原'}).click()
    for (const [i,steps] of [-3,2,-2].entries()) {
      await page.locator('.layer-picks button').nth(i).click()
      for(let k=0;k<Math.abs(steps);k++) await page.getByText(steps < 0 ? '左转一格':'右转一格').click()
    }
    await saveAndRestore(page)
  })
  test('简序校验、拖放换位、结余与入卷 ' + w, async ({page}) => {
    await visit(page,'juyan',w,h)
    const check = page.getByText('核对简序并编联')
    await check.click()
    await expect(page.getByText(/最右边要先放/)).toBeVisible()
    const slot = (i: number) => page.locator('[data-slot="' + i + '"]')
    await slot(1).dragTo(slot(0))
    await expect(slot(0)).toHaveAccessibleName(/丙简/)
    for (const [i,j] of [[1,3],[2,3],[3,4]]) {
      await slot(i).click()
      await slot(j).click()
      await expect(slot(i)).toHaveAccessibleName(new RegExp('^' + '丙戊甲丁乙'[i] + '简'))
    }
    await check.click()
    await expect(page.getByText('已编联', { exact: true })).toBeVisible()
    await page.getByText('廿 · 20').click()
    await expect(page.getByText(/再核一遍/)).toBeVisible()
    await page.getByText('卅 · 30').click()
    await saveAndRestore(page)
  })
}

test('拖动藻井外圈，刷新后保留局部进度', async ({page}) => {
  await page.goto('/?case=dunhuang#home')
  const box = await page.locator('.lotus').boundingBox()
  if (!box) throw Error('未找到纹样')
  const x = box.x + box.width / 2, y = box.y + box.height / 2, r = .33 * box.width
  const angle = -3 * Math.PI / 32
  await page.mouse.move(x + r, y)
  await page.mouse.down()
  await page.mouse.move(x + r * Math.cos(angle), y + r * Math.sin(angle), { steps: 10 })
  await page.mouse.up()
  const first = page.locator('.layer-picks button').first()
  await expect(first).toContainText('已对齐')
  await page.reload()
  await expect(first).toContainText('已对齐')
  await expect(page.getByRole('button', {name: '写入案卷'})).toBeDisabled()
})

test('写入尚未提交时保持记录框，提交后立即刷新仍有完整案卷', async ({page}) => {
  await page.goto('/?case=dunhuang#home')
  const lotus = page.locator('.lotus')
  for (const [i, steps] of [-3, 2, -2].entries()) {
    await page.locator('.layer-picks button').nth(i).click()
    for (let n = 0; n < Math.abs(steps); n++) await lotus.press(steps < 0 ? 'ArrowLeft' : 'ArrowRight')
  }
  await page.getByRole('button', {name: '写入案卷'}).click()
  await page.getByLabel('观察到的现象').fill('莲瓣线条已接合')
  await page.getByLabel('我的推测').fill('纹样可能有八个重复单元')
  // Block the next write behind an actual IndexedDB transaction until the UI has acknowledged the wait.
  await page.evaluate(() => new Promise<void>((resolve, reject) => {
    const request = indexedDB.open('tanfang-dunhuang-v1')
    request.onerror = () => reject(request.error)
    request.onsuccess = () => {
      const db = request.result
      const blocker = db.transaction('notebook', 'readwrite')
      let held = true
      window.addEventListener('release-transaction', () => { held = false }, {once:true})
      blocker.oncomplete = () => db.close()
      function retain() {
        if (!held) return
        blocker.objectStore('notebook').get('state').onsuccess = retain
      }
      retain()
      resolve()
    }
  }))
  await page.getByRole('button',{name:'保存并查看案卷'}).click()
  await expect(page.getByRole('button',{name:'正在保存…'})).toBeDisabled()
  await expect(page).toHaveURL(/#home$/)
  await page.evaluate(() => window.dispatchEvent(new Event('release-transaction')))
  await expect(page).toHaveURL(/#archive$/)
  await page.reload()
  await expect(page.getByText('纹样可能有八个重复单元')).toBeVisible()
})

test('手机宽度与无 WebGL 的操作入口', async ({ page }) => {
  await page.addInitScript(() => {
    const get = HTMLCanvasElement.prototype.getContext
    Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {
      value: function (this: HTMLCanvasElement, ...args: Parameters<typeof get>) {
        return args[0].includes('webgl') ? null : Reflect.apply(get, this, args)
      },
    })
  })
  for(const id of ['bianzhong','dunhuang','juyan']) {
    await visit(page,id,390,844)
    await page.getByRole('button', { name:'操作手册' }).click()
    await expect(page.getByRole('dialog')).toBeVisible()
    await page.keyboard.press('Escape')
  }
})
