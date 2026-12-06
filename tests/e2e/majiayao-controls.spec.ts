import { expect, test, type Page } from '@playwright/test'
import { approachSeam, excavatedJournal, savedJournal, seedTable, visibleTable } from './majiayao-table'
import { defaultPose, homeView, outline, pickPiece, transform, type TablePose, type ViewAngle } from '../../src/majiayao/table'
import { centroid, rotate, type Vec3 } from '../../src/majiayao/vessel'

test.use({ hasTouch: true })
const axes: Vec3[] = [[1, 0, 0], [0, 1, 0], [0, 0, 1]]

function expectTurn(from: TablePose, to: TablePose, view: ViewAngle, angles: Vec3) {
  for (const axis of axes) {
    const screen = (pose: TablePose) => rotate(rotate(axis, pose.yaw, pose.pitch, pose.roll), view.yaw, view.pitch)
    const expected = rotate(screen(from), ...angles)
    screen(to).forEach((v, i) => expect(v).toBeCloseTo(expected[i], 5))
  }
}

// 直接沿屏幕上实际画出的椭圆拖动，角度预期按取整后的指针位置独立计算。
async function ringPath(page: Page, axis: 'X' | 'Y' | 'Z', delta: number) {
  const ring = page.locator('.mj-ring[data-axis=' + axis + '] .mj-ring-hit')
  // SVG 元素的 DOMRect 对应描边中心线，Playwright 的 boundingBox 还会计入透明触摸区。
  const box = await ring.evaluate((el) => {
    const { x, y, width, height } = el.getBoundingClientRect()
    return { x, y, width, height }
  })
  const rx = box.width / 2, ry = box.height / 2, cx = box.x + rx, cy = box.y + ry
  const start = axis === 'X' ? 0 : axis === 'Y' ? Math.PI / 2 : -2.65
  const points = Array.from({ length: 6 }, (_, i) => {
    const phase = start + i * delta / 5
    return { x: Math.round(cx + rx * Math.cos(phase)), y: Math.round(cy + ry * Math.sin(phase)) }
  })
  const phase = ({ x, y }: typeof points[number]) => Math.atan2((y - cy) / ry, (x - cx) / rx)
  const difference = phase(points[5]) - phase(points[0])
  return { points, angle: Math.atan2(Math.sin(difference), Math.cos(difference)) * (axis === 'X' ? 1 : -1) }
}

async function readPreview(page: Page) {
  return page.locator('canvas.mj-fit-preview').evaluate((canvas: HTMLCanvasElement) => {
    const { width, height } = canvas, density = width / canvas.parentElement!.clientWidth
    const { data } = canvas.getContext('2d')!.getImageData(0, 0, width, height)
    const points = []
    let gold = 0
    function fillAt(i: number) {
      return data[i + 1] > data[i] + 15 && data[i + 2] > data[i] + 8 && data[i + 3] > 90 && data[i + 3] < 140
    }
    for (let py = 4; py < height - 1; py += 9) {
      for (let px = 4; px < width - 1; px += 9) {
        const i = (py * width + px) * 4
        const r = data[i], g = data[i + 1], b = data[i + 2], a = data[i + 3]
        // Ray-test the center of a pixel. Ignore antialiased boundaries and the gold strokes.
        const neighbors = [i, i - 4, i + 4, i - width * 4, i + width * 4]
        const filled = neighbors.every(fillAt)
        if (filled || neighbors.every((n) => data[n + 3] === 0))
          points.push({ x: (px + 0.5) / density, y: (py + 0.5) / density, filled })
        if (r > 220 && g > 175 && b < g - 35 && a > 200) gold++
      }
    }
    return { points, gold }
  })
}

for (const width of [1366, 1440]) for (const software of [false, true]) {
  const renderer = software ? 'software' : 'webgl'
  test(`陶片下方三轴环拖动、取消与重载 ${width} ${renderer}`, async ({ page, context }) => {
    await page.setViewportSize({ width, height: width === 1366 ? 768 : 900 })
    const ids = [0, 1], joined = { x: 0, y: 0, yaw: 0, pitch: 0, roll: 0 }
    const record = excavatedJournal([2, 4, 0, 1], [
      { type: 'join', anchor: 1, moving: 0, pose: joined },
      { type: 'table-drop', ids, pose: defaultPose(ids) },
    ])
    await seedTable(page, record, software)
    await page.goto('/?case=majiayao#lab')
    const stage = page.getByLabel('三维断口拼合工作台')
    await expect(stage).toHaveAttribute('data-renderer', renderer)
    const rotateButton = page.getByRole('button', { name: '旋转', exact: true })
    const rings = page.getByRole('group', { name: '旋转方向' })
    const angle = page.getByLabel('本次转角')
    const desk = await visibleTable(page)
    const grip = desk.grab(desk.groups.find((g) => g.ids.includes(4))!)
    await page.mouse.click(grip.x, grip.y)
    await expect(page.locator('.mj-piece-tag.active')).toContainText('BS05')
    expect((await rotateButton.boundingBox())!.y).toBeGreaterThan(grip.y)
    await rotateButton.click()
    await expect(rings.getByRole('button')).toHaveCount(3)
    for (let i = 0; i < 5; i++) await page.getByRole('button', { name: '放大拼合台' }).click()
    await expect(page.getByLabel('桌面缩放')).toHaveText('225%')
    const outer = await page.locator('.mj-ring[data-axis=Z] .mj-ring-hit').evaluate((el) => {
      const { left, right, top, bottom } = el.getBoundingClientRect()
      return { left, right, top, bottom }
    })
    expect(outer.left).toBeGreaterThan(desk.box.x)
    expect(outer.top).toBeGreaterThan(desk.box.y)
    expect(outer.right).toBeLessThan(desk.box.x + desk.box.width)
    expect(outer.bottom).toBeLessThan(desk.box.y + desk.box.height)
    await expect(page.getByRole('button', { name: '收起旋转' })).toBeInViewport({ ratio: 1 })
    await page.keyboard.press('Escape')
    await expect(rings).toHaveCount(0)
    await page.getByRole('button', { name: '全桌视角' }).click()
    await rotateButton.click()
    await page.getByRole('button', { name: '收起旋转' }).click()
    await expect(rings).toHaveCount(0)
    await rotateButton.click()
    await page.mouse.click(desk.box.x + 8, desk.box.y + 8)
    await expect(rings).toHaveCount(0)
    await rotateButton.tap()
    await page.getByRole('button', { name: /选中 BS01/ }).tap()
    await expect(rings).toHaveCount(0)
    await rotateButton.tap()
    await expect(page.locator('.mj-piece-tag.active')).toContainText('BS01 +1')
    const cdp = await context.newCDPSession(page)
    const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd' | 'touchCancel', p?: { x: number; y: number }) =>
      cdp.send('Input.dispatchTouchEvent', { type, touchPoints: p ? [{ ...p, id: 3 }] : [] })
    let pose = defaultPose(ids), count = record.entries.length
    for (const [axis, index, delta] of [['X', 1, 0.76], ['Y', 0, 0.68], ['Z', 2, -1.01]] as const) {
      const { points, angle: expected } = await ringPath(page, axis, delta)
      const [first, ...rest] = points
      if (software) {
        await touch('touchStart', first)
        for (const p of rest) await touch('touchMove', p)
      } else {
        await page.mouse.move(first.x, first.y)
        await page.mouse.down()
        for (const p of rest) await page.mouse.move(p.x, p.y)
      }
      await expect(angle).toHaveText(Math.round(expected * 180 / Math.PI) + '°')
      await expect(page.locator('.mj-ring.active')).toHaveAttribute('data-axis', axis)
      await expect(page.locator('.mj-fit-preview')).toHaveCount(0)
      expect((await savedJournal(page)).entries).toHaveLength(count)
      if (software) await touch('touchEnd')
      else await page.mouse.up()
      count++
      await expect.poll(async () => (await savedJournal(page)).entries.length).toBe(count)
      const action = (await savedJournal(page)).entries.at(-1)!.action
      if (action.type !== 'table-drop') throw Error('拖环松手应保存一次片组朝向')
      expect(action.ids).toEqual(ids)
      expect(action.fit).toBeUndefined()
      const angles: Vec3 = [0, 0, 0]
      angles[index] = expected
      expectTurn(pose, action.pose, homeView, angles)
      for (const i of [0, 2])
        expect(transform(centroid(ids), action.pose)[i]).toBeCloseTo(transform(centroid(ids), pose)[i], 6)
      pose = action.pose
      await expect(rings).toBeVisible()
    }
    const { points } = await ringPath(page, 'X', -0.8)
    await touch('touchStart', points[0])
    await touch('touchMove', points[5])
    await expect(angle).toBeVisible()
    await touch('touchCancel')
    await expect(angle).toHaveCount(0)
    await page.mouse.move(points[0].x, points[0].y)
    await page.mouse.down()
    await page.mouse.move(points[5].x, points[5].y)
    await expect(angle).toBeVisible()
    await page.keyboard.press('Escape')
    await page.mouse.up()
    await expect(rings).toHaveCount(0)
    expect((await savedJournal(page)).entries).toHaveLength(count)
    await page.reload()
    const restored = await visibleTable(page)
    expect(restored.groups.find((g) => g.ids.includes(0))!.pose).toEqual(pose)
    expect(restored.state.joins).toHaveLength(1)
    await expect(rings).toHaveCount(0)
  })

  test(`绕桌微调、触屏取消与片组落位 ${width} ${renderer}`, async ({ page, context }) => {
    await page.setViewportSize({ width, height: width === 1366 ? 768 : 900 })
    const ids = [0, 1], targetIds = [2, 3], joined = { x: 0, y: 0, yaw: 0, pitch: 0, roll: 0 }
    const record = excavatedJournal([...ids, ...targetIds], [
      { type: 'join', anchor: 1, moving: 0, pose: joined },
      { type: 'join', anchor: 2, moving: 3, pose: joined },
      { type: 'table-drop', ids, pose: defaultPose(ids) },
      { type: 'table-drop', ids: targetIds, pose: defaultPose(targetIds) },
    ])
    await seedTable(page, record, software)
    await page.goto('/?case=majiayao#lab')
    const stage = page.getByLabel('三维断口拼合工作台'), ghost = page.locator('.mj-fit-preview')
    const button = (name: string) => page.getByRole('button', { name, exact: true })
    await expect(stage).toHaveAttribute('data-renderer', renderer)
    await expect(page.locator('.mj-aside').getByText('调整朝向')).toHaveCount(0)
    await expect(button('旋转')).toBeInViewport({ ratio: 1 })
    await expect(button('摆正陶片')).toHaveCount(0)
    const take = async (action: () => Promise<unknown>) => {
      const before = (await savedJournal(page)).entries.length
      await action()
      await expect.poll(async () => (await savedJournal(page)).entries.length).toBe(before + 1)
      const last = (await savedJournal(page)).entries.at(-1)!.action
      if (last.type !== 'table-drop') throw Error('调整或放下片组应当记录位置与朝向')
      expect(last.ids).toEqual(ids)
      return last
    }
    await page.getByRole('button', { name: /选中 BS01/ }).tap()
    const moved = (await take(() => stage.press('ArrowDown'))).pose
    const { box } = await visibleTable(page)
    const x = Math.ceil(box.x + 12), y = Math.ceil(box.y + 13)
    await page.mouse.move(x, y)
    await page.mouse.down()
    await page.mouse.move(x + 432, y, { steps: 6 })
    await page.mouse.up()
    const view = { ...homeView, yaw: homeView.yaw + 432 * 0.007 }
    const side = await visibleTable(page, view), grip = side.grab(side.groups.find((g) => g.ids.includes(0))!)
    let pose = (await take(async () => {
      const x = Math.round(grip.x), y = Math.round(grip.y)
      await page.mouse.move(x, y)
      await page.mouse.down({ button: 'right' })
      await page.mouse.move(x + 28, y - 16, { steps: 3 })
      await page.mouse.up({ button: 'right' })
    })).pose
    expectTurn(moved, pose, view, [28 * 0.008, -16 * 0.008, 0])
    await button('旋转').tap()
    await expect(button('摆正陶片')).toBeInViewport({ ratio: 1 })
    for (const [axis, name, key] of [[0, '左右转', 'a'], [1, '前后翻', 'w'], [2, '面内旋转', 'q']] as const) {
      await button(name).tap()
      const step: Vec3 = [0, 0, 0]
      step[axis] = Math.PI / 12
      const plus = (await take(() => button(name + '增加 15°').tap())).pose
      expectTurn(pose, plus, view, step)
      const minus = (await take(() => button(name + '减少 15°').click())).pose
      expectTurn(pose, minus, view, [0, 0, 0])
      pose = (await take(() => button(name + '减少 15°').press(key))).pose
      step[axis] *= -1
      expectTurn(minus, pose, view, step)
    }
    const flipped = (await take(() => button('翻面 180°').tap())).pose
    expectTurn(pose, flipped, view, [0, Math.PI, 0])
    const back = (await take(() => button('翻面 180°').click())).pose
    expectTurn(pose, back, view, [0, 0, 0])
    const reset = (await take(() => button('摆正陶片').tap())).pose
    expectTurn(defaultPose([1]), reset, view, [0, 0, 0])
    await page.keyboard.press('Escape')
    await expect(page.getByRole('group', { name: '旋转方向' })).toHaveCount(0)
    const center = centroid(ids)
    for (const p of [pose, flipped, back, reset])
      for (const axis of [0, 2]) expect(transform(center, p)[axis]).toBeCloseTo(transform(center, moved)[axis], 6)
    await button('全桌视角').click()

    const mouse = await approachSeam(page, 0, 2)
    await page.mouse.move(mouse.start.x, mouse.start.y)
    await expect(ghost).toHaveCount(0)
    expect((await take(() => page.mouse.up())).fit).toBeUndefined()
    await approachSeam(page, 0, 2)
    expect((await take(() => stage.press('Escape'))).fit).toBeUndefined()
    await expect(ghost).toHaveCount(0)
    await page.mouse.up()
    await page.getByRole('button', { name: /选中 BS01/ }).click()
    for (let i = 0; i < 10; i++) await stage.press('ArrowLeft')
    const cdp = await context.newCDPSession(page)
    const contact = (type: 'touchStart' | 'touchMove', x: number, y: number) =>
      cdp.send('Input.dispatchTouchEvent', { type, touchPoints: [{ x, y, id: 1 }] })
    const finger = {
      press: async (x: number, y: number) => { await contact('touchStart', x, y) },
      move: async (x: number, y: number) => { await contact('touchMove', x, y) },
    }
    const first = await approachSeam(page, 0, 2, finger)
    const canceled = await take(() => cdp.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] }))
    expect(canceled.fit).toBeUndefined()
    await expect(ghost).toHaveCount(0)
    await expect(page.locator('.mj-count')).toContainText(first.count + ' 次拼合')
    await page.reload()
    // Move the group aside, then approach with the finger again from a clearly separate position.
    await page.getByRole('button', { name: /选中 BS01/ }).tap()
    for (let i = 0; i < 10; i++) await stage.press('ArrowLeft')
    const held = await approachSeam(page, 0, 2, finger)
    const preview = await readPreview(page)
    expect(preview.gold).toBeGreaterThan(0)
    expect(preview.points.filter((p) => p.filled).length).toBeGreaterThan(30)
    await expect(page.locator('.mj-count')).toContainText(held.count + ' 次拼合')
    const release = await take(() => cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }))
    const desk = await visibleTable(page)
    expect(release.fit?.target).toEqual(targetIds)
    expect(release.fit!.tolerance! * desk.camera.scale * desk.pixels.h).toBeCloseTo(56, 1)
    expect(desk.state.joins).toHaveLength(held.count + 1)
    const merged = desk.groups.find((g) => g.ids.includes(0))!
    expect(merged.ids).toEqual([...ids, ...targetIds])
    await expect(ghost).toHaveCount(0)
    const vertices = ids.flatMap((id) => outline(id).map((p) => desk.project(transform(p, merged.pose))))
    const bounds = [0, 1].map((axis) => {
      const values = vertices.map((p) => p[axis])
      return [Math.min(...values) - 10, Math.max(...values) + 10]
    })
    // Compare the translucent area sampled before release to ray hits on the actual saved group pose.
    const differences = []
    for (const { x, y, filled } of preview.points) {
      if (!filled && (x < bounds[0][0] || x > bounds[0][1] || y < bounds[1][0] || y > bounds[1][1])) continue
      const hit = pickPiece([{ ids, pose: merged.pose }], desk.camera, desk.pixels.w, desk.pixels.h, x, y)
      if (filled !== (hit !== undefined)) differences.push({ x, y, filled, hit })
    }
    expect(differences).toEqual([])
    await page.reload()
    expect((await visibleTable(page)).groups).toEqual(desk.groups)
  })
}
