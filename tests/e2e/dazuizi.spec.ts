import { expect, test, type Page } from '@playwright/test'
import { openDirectory } from './case-catalog'
import { mkdir } from 'node:fs/promises'
import { resolve } from 'node:path'
import { floorPoint } from '../../src/dazuizi/geometry'
import { cameraFor, project } from '../../src/dazuizi/scene'
import { catalog } from '../../src/dazuizi/record'
const evidence = resolve('specs/dazuizi/evidence')
const button = (p: Page, name: string) => p.getByRole('button', { name, exact: true })
async function shot(page: Page, name: string) {
  await mkdir(evidence, { recursive: true })
  await page.screenshot({ path: resolve(evidence, name + '.png'), animations: 'disabled' })
}
function withoutGpu() {
  const get = HTMLCanvasElement.prototype.getContext
  Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {
    value: function (this: HTMLCanvasElement, ...args: Parameters<typeof get>) {
      return String(args[0]).includes('webgl') ? null : Reflect.apply(get, this, args)
    },
  })
  Object.defineProperty(window, 'indexedDB', {
    get() {
      throw Error('课堂浏览器禁用数据库')
    },
  })
}
for (const [width, height, software] of [
  [1366, 768, false],
  [1440, 900, true],
] as const) {
  test('房址、容器、谷粒与案卷 · ' + width + (software ? ' 软件' : ' WebGL'), async ({ page }) => {
    test.setTimeout(90000)
    const errors: string[] = []
    page.on('pageerror', (e) => errors.push(e.message))
    if (software) await page.addInitScript(withoutGpu)
    await page.setViewportSize({ width, height })
    await openDirectory(page)
    await page.getByRole('link', { name: /第二探方.*大嘴子聚落调查/ }).click()
    await expect(page).toHaveURL('/?case=dazuizi#intro')
    await page.getByRole('link', { name: '进入第二探方' }).click()
    await expect(page.getByLabel('大嘴子鸟瞰模型')).toBeVisible()
    await page.goto('/?case=dazuizi#field')
    await expect(page).toHaveURL(/#settlement\/F3$/)
    const nav = page.getByRole('navigation',{name:'主导航'})
    await expect(nav.getByRole('link')).toHaveText(['探方概览','遗址全景','文物观察','调查案卷'])
    await expect(nav.getByRole('link',{name:'遗址全景'})).toHaveAttribute('aria-current','page')
    await page.getByRole('link', {name:'观察建筑复原'}).click()
    const view = page.locator('.dz-exhibit')
    await expect(view).toHaveAttribute('data-renderer', software ? 'software' : 'webgl')
    const background = page.getByRole('region', { name: '大嘴子遗址与房内遗物' })
    await expect(background.getByText(/两次发掘共发现 51 座房址/)).toBeVisible()
    await expect(background.getByText(/F3 是这座房址的发掘编号/)).toBeVisible()
    await button(page, '阅读遗址档案').click()
    const credit = page.getByRole('dialog')
    await expect(credit.getByRole('link', { name: /1987年发掘报告.*书目/ })).toHaveAttribute('href', /alma991012614599703407/)
    await expect(credit.getByRole('link', { name: /大连地区考古学史研究/ })).toHaveAttribute('href', /dl-library\.net\.cn\/publication\//)
    await expect(credit.getByText(/《考古》1996 年第 2 期/)).toBeVisible()
    await expect(credit.getByText(/逐件对应尚待核对/)).toBeVisible()
    await expect(credit.getByRole('link', { name: /F3 房址平面图/ })).toHaveAttribute(
      'href',
      /sk\.d_0001_0080_0010_0030_0150/,
    )
    await expect(credit.getByRole('link', { name: /大嘴子遗址出土文物展/ })).toHaveAttribute(
      'href',
      /dl-library/,
    )
    await button(page, '关闭窗口').click()
    await page.getByRole('link', {name:'发掘图点位'}).click()
    const planSheet = page.getByRole('group', { name: 'F3 发掘图点位' })
    await expect(planSheet.getByRole('button')).toHaveCount(20)
    await expect(page.getByRole('img', { name: /东侧 19 号柱洞/ })).toBeVisible()
    await expect(page.getByRole('link', { name: /查看原始图版/ })).toHaveAttribute('href', /sk_0013982\.jpg/)
    await button(page, '原图 16 号柱洞').click()
    await expect(page.getByRole('heading', { name: '图上 16 号 · 柱洞' })).toBeVisible()
    await expect(page.getByText(/图上的圆圈标出了柱脚的位置/)).toBeVisible()
    await expect(page.getByText(/向东 1.46 米、向北 0.35 米/)).toBeVisible()
    await button(page, '原图 8 号遗物点').click()
    await expect(page.getByText(/判断盛粮需要再对照样品登记/)).toBeVisible()
    if (!software) await shot(page, 'source-plan-1366')
    await button(page, '在三维现场查看此观察点').click()
    await expect(button(page, '定位陶罐 05')).toHaveAttribute('aria-pressed', 'true')
    await expect(page.getByText(/练习位置为图上 8 号/)).toBeVisible()
    await button(page, '定位陶罐 01').click()
    const ground = page.getByLabel('F3 房址三维教学模型')
    const size = await ground.boundingBox()
    if (!size) throw Error('房址观察台不可见')
    const camera = cameraFor('room', size.width / size.height, 0, -0.48, 0, 1, 1)
    const edge = project(floorPoint(0.125), camera, size.width, size.height)
    const firstMark = button(page, '标记房址边界 1')
    const beforeMark = await firstMark.getAttribute('style')
    await ground.click({ position: { x: edge[0], y: edge[1] } })
    await expect(firstMark).toHaveAttribute('aria-pressed', 'true')
    await expect(firstMark).not.toHaveAttribute('style', beforeMark!)
    for (let i = 2; i <= 4; i++) await button(page, '标记房址边界 ' + i).click()
    await expect(page.locator('.dz-trace polyline')).toHaveCount(4)
    await button(page, '登记 陶罐 01').click()
    await button(page, '选择陶罐 03').click()
    await button(page, '登记 陶罐 03').click()
    const original = await ground.screenshot()
    await page.getByLabel('建筑复原程度').press('End')
    await expect(view.getByText('半透明 · 建筑推测')).toBeVisible()
    await expect(page.getByText(/木椽承托草泥屋顶/)).toBeVisible()
    expect(original.equals(await ground.screenshot())).toBe(false)
    if (!software) await shot(page, 'room-reconstruction-1366')
    await page.getByLabel('建筑复原程度').press('Home')
    if (!software) await shot(page, 'floor-records-1366')
    if (software) {
      await button(page, '靠近观察这只罐').click()
    } else {
      const j = catalog.jars[2]
      const body = project([j.x, j.size * 0.37, j.z], camera, size.width, size.height)
      await ground.click({ position: { x: body[0], y: body[1] + 7 }, timeout: 7000 })
    }
    await expect(page.getByLabel('当前观察容器')).toHaveValue('2')
    await expect(page.getByLabel('陶罐 03三维教学模型')).toBeVisible()
    await expect(page.getByText(/出土时陶罐已被压碎/)).toBeVisible()
    await button(page, '从罐口观察谷粒').click()
    await expect(page.getByLabel('炭化稻米形态参照三维教学模型')).toBeVisible()
    await expect(page.getByRole('row', { name: /稻米籽粒 F3 4.5 × 2.4/ })).toBeVisible()
    await expect(page.getByText(/量到的长度会把外壳也算进去/)).toBeVisible()
    await expect(page.getByRole('row', { name: /稻小穗 F3:14 6.9 × 3.0/ })).toBeVisible()
    await expect(page.getByText(/记录了 42 个小穗/)).toBeVisible()
    const grainTable = page.locator('.dz-grain-table')
    const textColor = await grainTable.evaluate(el => getComputedStyle(el).color)
    await expect(grainTable.getByRole('columnheader', { name: '测量对象' })).toHaveCSS('color', textColor)
    await expect(grainTable.getByRole('rowheader', { name: '稻小穗' })).toHaveCSS('color', textColor)
    await expect(page.getByRole('link', { name: /查看研究表 1/ })).toHaveAttribute(
      'href',
      'https://doi.org/10.1177/0959683607085121',
    )
    const ruler = page.getByLabel('谷粒中心平面 1 毫米比例尺').locator('i')
    await expect(page.getByRole('link', { name: /对照稻米原照 15/ })).toHaveAttribute(
      'href',
      /KJ00004130990\.pdf#page=12/,
    )
    const initialWidth = (await ruler.boundingBox())!.width
    await view.focus()
    await view.hover()
    await page.mouse.wheel(0, -180)
    await expect.poll(async () => (await ruler.boundingBox())!.width).toBeGreaterThan(initialWidth)
    const before = await view.screenshot()
    await view.press('ArrowRight')
    expect(before.equals(await view.screenshot())).toBe(false)
    await page.getByLabel('容器观察手记').fill('沿长轴观察到一条纵沟')
    await button(page, '记录样品观察').click()
    if (!software) await shot(page, 'grain-study-1366')
    await nav.getByRole('link',{name:'调查案卷'}).click()
    await page.getByText('查看图版练习和既有手记',{exact:true}).click()
    await expect(page.getByText(/陶罐 03 · 沿长轴观察到一条纵沟/)).toBeVisible()
    await expect(page.getByText(/陶罐 03（图上 3 号教学点）/)).toBeVisible()
    await expect(nav.getByRole('link')).toHaveText(['探方概览','遗址全景','文物观察','调查案卷'])
    await expect(page.getByRole('radio')).toHaveCount(0)
    await nav.getByRole('link',{name:'遗址全景'}).click()
    await button(page,'定位 F3').click()
    await page.getByRole('link',{name:'观察建筑复原'}).click()
    await page.getByText('回顾这组图版练习的判断',{exact:true}).click()
    await page.getByLabel('整间房是专用粮仓').check()
    await button(page, '保存调查结论').click()
    await expect(page.locator('.f3-interpretation').getByRole('status')).toContainText('还需对照')
    await page.getByLabel('房内存在储粮活动').check()
    await page.getByLabel('判断依据').fill('罐、谷物和房址须共同解释')
    await button(page, '保存调查结论').click()
    await expect(page.locator('.f3-interpretation').getByRole('status')).toContainText('已保存')
    await page.reload()
    await page.getByText('回顾这组图版练习的判断',{exact:true}).click()
    await expect(page.getByLabel('判断依据')).toHaveValue('罐、谷物和房址须共同解释')
    await expect(page.getByLabel('房内存在储粮活动')).toBeChecked()
    await page.getByText('图版练习 · 对照边界与陶罐',{exact:true}).click()
    await expect(page.locator('.dz-margin.done')).toHaveCount(4)
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    expect(errors).toEqual([])
  })

  test('聚落与邻址调查、材料误读及引用归档 · ' + width, async ({ page }) => {
    await page.setViewportSize({ width, height })
    const errors: string[] = []
    page.on('pageerror', (e) => errors.push(e.message))
    if (software) {
      await page.addInitScript(withoutGpu)
      await page.addInitScript(() => {
        const key = 'tanfang-dazuizi-f3-v1'
        if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify({
          margins: [], jars: [0], samples: [0], sampleNotes: { 0: '旧案谷粒观察' }, note: '保留原手记', conclusion: 'insufficient',
        }))
      })
    }
    // An existing bookmark still opens the earlier comparison material and its saved work.
    await page.goto('/?case=dazuizi#settlement/houses')
    await expect(page).toHaveURL(/#settlement\/F34\/reference$/)
    const topics = page.getByRole('navigation', { name: '聚落调查主题' })
    const file = button(page, '收入案卷')
    const status = page.getByRole('status')
    await file.click()
    await expect(status).toContainText('请填写')
    await button(page, '揭看下层').click()
    await button(page, '标出长宽').click()
    await expect(page.getByRole('img', { name: /F35.*3.10 米.*2.60 米/ })).toBeVisible()
    await expect(page.getByRole('link', { name: /F35 房址及其与 F34/ })).toHaveAttribute('href', /_1100$/)
    await expect(page.getByRole('link', { name: '查看 F35 原图 ↗' })).toHaveAttribute('href', /sk_0014090\.jpg/)
    if (!software) await shot(page, 'settlement-f35-1366')
    await button(page, '对照石砚').click()
    await expect(page.getByRole('img', { name: /白色残迹.*20.0.*红色残迹.*19.6/ })).toBeVisible()
    await page.getByLabel('先使用哪一座房？').selectOption('F34')
    await page.getByLabel('哪方石砚更厚？').selectOption('留红色颜料的石砚')
    await file.click()
    await expect(status).toContainText('叠压关系')
    await page.getByLabel('先使用哪一座房？').selectOption('F35')
    await page.getByLabel('调查手记（选填）').fill('上下两座房依次使用。')
    await file.click()
    await expect(status).toContainText('已收入')
    await topics.getByRole('link', { name: '渔具与渔获' }).click()
    await button(page, '标出十字刻槽').click()
    await expect(button(page, '标出十字刻槽')).toHaveAttribute('aria-pressed', 'true')
    if (software) await shot(page, 'settlement-fishing-1440')
    await button(page, '罐内的鱼骨').click()
    await page.getByLabel('哪条记录可以归入 F11 的渔具栏？').selectOption('陶网坠')
    await page.getByLabel('装鱼陶罐可以登记到哪里？').selectOption('F11 房内')
    await file.click()
    await expect(status).toContainText('最小出土范围')
    await page.getByLabel('装鱼陶罐可以登记到哪里？').selectOption('大嘴子房址，具体房号待查')
    await file.click()
    await expect(status).toContainText('已收入')
    await topics.getByRole('link', { name: '聚落石墙' }).click()
    await expect(page.getByText('此份回访未列数')).toBeVisible()
    await button(page, '两次发掘合计').click()
    await page.getByLabel('两次合计的房址数（座）').fill('51')
    await page.getByLabel('两次合计的石墙数（道）').fill('4')
    await file.click()
    await expect(status).toContainText('已收入')
    await topics.getByRole('link', { name: '邻址对读' }).click()
    await button(page, '双砣子档案').click()
    await expect(page.getByRole('table').getByRole('columnheader', { name: '双砣子' })).toBeVisible()
    await expect(page.getByRole('link', { name: /双砣子遗址 ↗/ })).toHaveAttribute('href', /whly\.ln\.gov\.cn/)
    await page.getByLabel('两处遗址都记录了哪类遗迹？').selectOption('房址')
    await page.getByLabel('最厚约 6 米的文化层出自哪里？').selectOption('双砣子')
    await file.click()
    await expect(status).toContainText('已收入')
    await page.reload()
    await expect(page.getByLabel('最厚约 6 米的文化层出自哪里？')).toHaveValue('双砣子')
    await button(page, '写聚落小结 →').click()
    await expect(page.getByRole('heading', { name: '聚落小结', exact: true })).toBeFocused()
    await expect(page.getByText('4 / 4 项已归档')).toBeVisible()
    await expect(page.getByText('上下两座房依次使用。')).toBeVisible()
    await page.getByRole('checkbox', { name: '房址叠压' }).check()
    await page.getByLabel('我的聚落小结').fill('建房有先后，渔获也有各自的出土背景。')
    await expect(button(page, '保存聚落小结')).toBeDisabled()
    await page.getByRole('checkbox', { name: '渔具与渔获' }).check()
    await button(page, '保存聚落小结').click()
    await expect(page.getByText('聚落小结与引用的记录已保存。')).toBeVisible()
    await page.reload()
    await button(page, '修订聚落小结 →').click()
    await expect(page.getByRole('checkbox', { name: '渔具与渔获' })).toBeChecked()
    await expect(page.getByLabel('我的聚落小结')).toHaveValue('建房有先后，渔获也有各自的出土背景。')
    if (software) {
      await expect(page.getByRole('checkbox', { name: 'F3 房址与谷物' })).toBeVisible()
    }
    await page.getByRole('link', { name: '查看案卷' }).click()
    const latest = page.locator('.archive-legacy article').filter({ hasText: '邻址对读' })
    await expect(latest).toBeFocused()
    await expect(latest).toBeInViewport()
    await latest.getByRole('link', { name: '回看对照资料' }).click()
    await page.getByRole('navigation',{name:'主导航'}).getByRole('link',{name:'调查案卷'}).click()
    await page.getByText('查看图版练习和既有手记',{exact:true}).click()
    await expect(page.getByText('建房有先后，渔获也有各自的出土背景。',{exact:true})).toBeVisible()
    if (software) {
      await expect(page.getByText(/陶罐 01 · 旧案谷粒观察/)).toBeVisible()
      await expect(page.getByText('保留原手记',{exact:true})).toBeVisible()
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    expect(errors).toEqual([])
  })
}
