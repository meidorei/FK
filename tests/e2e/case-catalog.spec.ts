import { expect, test, type Page } from '@playwright/test'
import { openDirectory } from './case-catalog'

const directory = (page: Page) => page.getByRole('navigation', { name: '选择探方' })
const title = (page: Page) => page.getByRole('heading', { level: 1 })

for (const [width, height] of [[1366, 768], [1440, 900]]) {
  test('静态首页的十处入口与来源 · ' + width, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await page.emulateMedia({ reducedMotion: 'reduce' })
    const requests: string[] = []
    page.on('request', (r) => requests.push(new URL(r.url()).pathname))
    await openDirectory(page)
    await expect(page).toHaveURL('/')
    await expect(page).toHaveTitle('探方')
    await expect(title(page)).toHaveText('半山彩陶壶')
    const cards = directory(page).getByRole('link')
    await expect(cards).toHaveCount(10)
    await expect(cards.nth(0)).toHaveAccessibleName(/第一探方 · 马家窑.*半山彩陶壶复原/)
    await expect(cards.nth(1)).toHaveAccessibleName(/第二探方 · 大连大嘴子.*大嘴子聚落调查/)
    await expect(cards.nth(2)).toHaveAccessibleName(/第三探方 · 广东阳江.*南海Ⅰ号沉船调查/)
    await expect(cards.nth(3)).toHaveAccessibleName(/第四探方 · 浙江余杭.*良渚玉璧/)
    await expect(cards.nth(4)).toHaveAccessibleName(/第五探方 · 江西景德镇.*青花瓷盘/)
    await expect(cards.nth(5)).toHaveAccessibleName(/第六探方 · 汉 · 中原.*中国铜镜/)
    await expect(cards.nth(6)).toHaveAccessibleName(/第七探方 · 湖北随州.*编钟听辨/)
    await expect(cards.nth(7)).toHaveAccessibleName(/第八探方 · 甘肃敦煌.*藻井复原/)
    await expect(cards.nth(8)).toHaveAccessibleName(/第九探方 · 额济纳河流域.*汉简编联/)
    await expect(cards.nth(9)).toHaveAccessibleName(/第十探方 · 商代酒器.*青铜爵部位观察/)
    await expect(cards.nth(0).getByText(/黄河上游的新石器时代陶工/)).toBeVisible()
    await expect(cards.nth(1).getByText(/39 座房址/)).toBeVisible()
    await expect(cards.last()).toBeInViewport({ ratio: 1 })
    for (const card of await cards.all()) {
      await card.scrollIntoViewIfNeeded()
      await expect(card).toBeInViewport({ ratio: 1 })
    }
    const images = page.locator('.portal-plate')
    const dimensions = await images.evaluateAll(async (items) => Promise.all(items.map(async (element) => {
      const img = element as HTMLImageElement
      await img.decode()
      return [img.naturalWidth, img.naturalHeight]
    })))
    expect(dimensions).toEqual(Array.from({ length: 10 }, () => [1920, 1080]))
    await expect(page.locator('canvas')).toHaveCount(0)
    await expect(page.getByText('大都会艺术博物馆藏 · 1992.165.9')).toBeVisible()
    expect(requests.filter((p) => /\/cases\/h690\/|\/(nanhai|bianzhong|dunhuang|juyan)\/(ct|hull|sample|bell|lotus|strip[0-4])\.webp|\.(glb|gltf)$|\/assets\/(Majiayao|Dazuizi|H690|Nanhai|Study|render)-/.test(p))).toEqual([])
    await cards.nth(1).locator('img').click()
    await expect(page).toHaveURL('/?case=dazuizi#intro')
    await expect(title(page)).toHaveText('大嘴子聚落')
    await expect(page.getByLabel('大嘴子鸟瞰模型')).toHaveCount(0)
    await page.getByRole('link', { name: '进入第二探方' }).click()
    await expect(page).toHaveURL('/?case=dazuizi#home')
    await expect(page.getByLabel('大嘴子鸟瞰模型')).toBeVisible()
    await expect(directory(page)).toHaveCount(0)
    await page.goBack()
    await expect(page).toHaveURL('/?case=dazuizi#intro')
    await expect(title(page)).toHaveText('大嘴子聚落')
    await page.goBack()
    await expect(cards).toHaveCount(10)
    await cards.nth(0).getByText('半山彩陶壶复原').click()
    await expect(page).toHaveURL('/?case=majiayao#home')
    await page.getByRole('link', { name: '探方首页' }).click()
    await expect(directory(page)).toBeVisible()
  })
}

test('操作台封面与目录链接一致，窄屏下署名避开轮播按钮', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await openDirectory(page)
  const controls = page.getByRole('group', { name: '轮播控制' })
  const right = await controls.evaluate(el => el.getBoundingClientRect().right)
  const cards = directory(page).getByRole('link')
  const actions = ['开始听辨', '开始复原', '开始编联']
  for (let i = 0; i < 10; i++) {
    const slide = page.getByRole('article')
    const credit = slide.locator('.portal-credit')
    expect(await credit.evaluate(el => el.getBoundingClientRect().left)).toBeGreaterThan(right)
    await expect(cards.nth(i)).toHaveAttribute('aria-current', 'true')
    const entry = slide.getByRole('link')
    await expect(entry).toHaveAttribute('href', (await cards.nth(i).getAttribute('href'))!)
    if (i >= 6 && i < 9) await expect(entry).toHaveAccessibleName(actions[i - 6])
    if (i === 9) await expect(entry).toHaveAccessibleName('查看探方概览')
    await controls.getByRole('button', { name: '下一张' }).click()
  }
  await expect(title(page)).toHaveText('半山彩陶壶')
})

test('更改开放顺序后，操作台与器物概览按目录编号', async ({ page }) => {
  const ids = ['juyan', 'blue-white-vase', 'bronze-mirror', 'liangzhu', 'bronze-jue']
  await page.route('**/cases/index.json', route => route.fulfill({ json: ids }))
  await openDirectory(page)
  await page.getByRole('link', { name: '开始编联' }).click()
  await expect(page).toHaveURL('/?case=juyan#intro')
  await expect(page.locator('.overview-kicker')).toContainText('第一探方')
  await page.getByRole('link', { name: '进入第一探方' }).click()
  await expect(page.locator('.study-head')).toContainText('第一探方')
  for (const [i, id] of ids.entries()) {
    if (i === 0) continue
    await page.goto('/?case=' + id + '#home')
    await expect(page.locator('.lz-kicker').first()).toContainText('第' + '一二三四五'[i] + '探方')
  }
})

test('十案先看概览，标题和正文沿用半山的字体与配色，案卷可直接打开', async ({ page }) => {
  await openDirectory(page)
  const urls = await directory(page).getByRole('link').evaluateAll(links => links.map(el => el.getAttribute('href')))
  const titles = ['半山彩陶壶', '大嘴子聚落', '南海Ⅰ号沉船', '良渚玉璧', '青花瓷盘', '中国铜镜', '曾侯乙编钟', '敦煌藻井', '居延汉简', '青铜爵']
  await expect(urls).toHaveLength(titles.length)
  let reference
  for (const [index, url] of urls.entries()) {
    await page.goto('/' + url)
    const main = page.getByRole('main')
    await expect(title(page)).toHaveText(titles[index])
    await expect(main.locator('canvas')).toHaveCount(0)
    await expect(main.locator('img').first()).toBeVisible()
    await expect(main.locator('.overview-facts > div, .lz-facts > div')).toHaveCount(4)
    const theme = await main.evaluate(el => ['h1', 'p', '.overview-actions .primary', '.overview-facts small', '.case-reading h2', '.case-reading p'].map(selector => {
      const { fontFamily, fontSize, color, backgroundColor, minHeight } = getComputedStyle(el.querySelector(selector)!)
      return { fontFamily, fontSize, color, backgroundColor, minHeight }
    }))
    if (index === 0) reference = theme
    else expect(theme).toEqual(reference)
    const active = page.getByRole('navigation', { name: '主导航' }).locator('[aria-current=page]')
    await expect(active).toContainText('概览')
    await main.getByRole('link', { name: '查看案卷' }).click()
    await expect(page).toHaveURL(/#archive$/)
    await expect(active).toContainText('案卷')
    await page.getByRole('navigation', { name: '主导航' }).getByRole('link', { name: /概览/ }).click()
    await expect(page).toHaveURL('/' + url)
    await expect(title(page)).toHaveText(titles[index])
  }
})

test('十案的现场、器物和练习台共用深色操作面板', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const routes = [
    ['majiayao#field', '.mj-find'],
    ['dazuizi#home', '.site-side'],
    ['dazuizi#lab', '.specimen-label'],
    ['nanhai#dive', '.nh-workbook'],
    ['liangzhu#lab', '.lz-craft'],
    ['blue-white-vase#lab', '.bw-studio'],
    ['bronze-mirror#lab', '.bw-studio'],
    ['bianzhong#home', '.field-panel'],
    ['dunhuang#home', '.field-panel'],
    ['juyan#home', '.field-panel'],
    ['bronze-jue#lab', '.jue-game'],
  ]
  for (const [route, selector] of routes) {
    await page.goto('/?case=' + route)
    const tools = page.locator(selector)
    await expect(tools, route).toBeVisible()
    await expect(tools, route).toHaveCSS('color-scheme', 'dark')
    await expect(tools, route).toHaveCSS('background-color', 'rgb(36, 40, 33)')
  }
})

test('窄屏主导航可用键盘打开、退出和切换页面', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/?case=liangzhu#archive')
  const menu = page.getByRole('button', { name: '页面导航' })
  const nav = page.getByRole('navigation', { name: '主导航' })
  await menu.press('Enter')
  await expect(menu).toHaveAttribute('aria-expanded', 'true')
  await expect(nav.getByRole('link').first()).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(nav).toBeHidden()
  await expect(menu).toBeFocused()
  await menu.press('Enter')
  await page.keyboard.press('Tab')
  await page.keyboard.press('Tab')
  await expect(nav.getByRole('link', { name: '文物知识' })).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL('/?case=liangzhu#knowledge')
  await expect(title(page)).toHaveText('文物知识')
  await expect(nav).toBeHidden()
})

test('手册与署名关闭后焦点回到打开弹窗的按钮', async ({ page }) => {
  await page.goto('/?case=liangzhu#home')
  const manual = page.getByRole('button', { name: '操作手册' })
  const credit = page.getByRole('button', { name: '数据来源与署名' })
  const dialog = page.getByRole('dialog')
  await manual.press('Enter')
  await expect(dialog).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(dialog).toHaveCount(0)
  await expect(manual).toBeFocused()
  await credit.press('Enter')
  await dialog.getByRole('button', { name: '关闭窗口' }).click()
  await expect(dialog).toHaveCount(0)
  await expect(credit).toBeFocused()
})

async function setClock(page: Page) {
  await page.clock.install({ time: new Date('2026-01-01T12:00:00Z') })
  await page.clock.pauseAt(new Date('2026-01-01T12:00:01Z'))
}

test('七秒换图，手动停留，键盘与页面可见性控制播放', async ({ page }) => {
  await setClock(page)
  await openDirectory(page, '/#home')
  await expect(title(page)).toHaveText('半山彩陶壶')
  await page.clock.fastForward(6999)
  await expect(title(page)).toHaveText('半山彩陶壶')
  await page.clock.fastForward(1)
  await expect(title(page)).toHaveText('大嘴子聚落')
  await page.getByRole('button', { name: '上一张' }).click()
  await page.clock.fastForward(42000)
  await expect(title(page)).toHaveText('半山彩陶壶')
  await page.getByRole('button', { name: '播放轮播' }).click()
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, value: true })
    document.dispatchEvent(new Event('visibilitychange'))
  })
  await page.clock.fastForward(21000)
  await expect(title(page)).toHaveText('半山彩陶壶')
  await page.evaluate(() => {
    Reflect.deleteProperty(document, 'hidden')
    document.dispatchEvent(new Event('visibilitychange'))
  })
  await page.clock.fastForward(7000)
  await expect(title(page)).toHaveText('大嘴子聚落')
  await page.getByRole('link', { name: '探方首页' }).focus()
  await page.keyboard.press('Tab')
  await expect(page.getByRole('button', { name: '返回封面' })).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(page.getByRole('link', { name: '查看探方概览' })).toBeFocused()
  await expect(page.getByRole('button', { name: '播放轮播' })).toBeVisible()
  await page.clock.fastForward(14000)
  await expect(title(page)).toHaveText('大嘴子聚落')
  await page.keyboard.press('ArrowRight')
  await expect(title(page)).toHaveText('南海Ⅰ号沉船')
  await page.keyboard.press('ArrowRight')
  await expect(title(page)).toHaveText('良渚玉璧')
  await page.keyboard.press('ArrowLeft')
  await expect(title(page)).toHaveText('南海Ⅰ号沉船')
})

test('减少动态效果时手动翻页，关闭 WebGL 也可从旧链接进入', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await setClock(page)
  await page.addInitScript(() => {
    const getContext = HTMLCanvasElement.prototype.getContext
    Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {
      value: function (this: HTMLCanvasElement, ...args: Parameters<typeof getContext>) {
        return args[0].includes('webgl') ? null : Reflect.apply(getContext, this, args)
      },
    })
  })
  await page.goto('/?case=h690&spot=JD00076&view=section#archive')
  await expect(page).toHaveURL('/#home')
  await page.clock.fastForward(42000)
  await expect(title(page)).toHaveText('半山彩陶壶')
  await page.getByRole('button', { name: '下一张' }).click()
  await expect(title(page)).toHaveText('大嘴子聚落')
  await expect(page.getByText('据《大嘴子》1987 年发掘分布图转绘')).toBeVisible()
  await page.clock.resume()
  await page.reload()
  await expect(directory(page).getByRole('link')).toHaveCount(10)
  await page.goto('/#field')
  await expect(page.getByLabel('半山探方清扫土面')).toHaveAttribute('data-ready', 'true')
  await expect(page).toHaveURL(/case=majiayao.*#field$/)
  await page.getByRole('link', { name: '探方概览' }).click()
  await expect(page).toHaveURL(/case=majiayao.*#home$/)
})

test('仅开放一案及封面读取失败时仍可点名称进入', async ({ page }) => {
  await page.route('**/cases/index.json', (r) => r.fulfill({ json: ['dazuizi'] }))
  await page.route('**/cover.webp', (r) => r.abort())
  await openDirectory(page)
  await expect(title(page)).toHaveText('大嘴子聚落')
  await expect(page.getByRole('group', { name: '轮播控制' })).toHaveCount(0)
  await expect(directory(page).getByRole('link')).toHaveCount(1)
  await directory(page).getByText('大嘴子聚落调查').click()
  await expect(page.getByText('图片暂不可用')).toBeVisible()
  await page.getByRole('link', { name: '进入第一探方' }).click()
  await expect(page.getByLabel('大嘴子鸟瞰模型')).toBeVisible()
})
