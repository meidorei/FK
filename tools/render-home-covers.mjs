// node tools/render-home-covers.mjs [directory with an existing Playwright installation]
import { readFile, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../', import.meta.url))
const installed = createRequire(join(resolve(process.argv[2] || root), 'package.json'))
const { chromium } = installed('@playwright/test')
const cases = join(root, 'public', 'cases')
const { museum } = JSON.parse(await readFile(join(cases, 'majiayao/case.json'), 'utf8'))
const photograph = await readFile(join(cases, 'majiayao/photos', museum.photos[0] + '.jpg'))
const { plan } = JSON.parse(await readFile(join(cases, 'dazuizi/case.json'), 'utf8'))

function photographPlate(ctx, image) {
  // Extend only the studio backdrop. The vessel, ear openings and its real shadow stay in the photograph.
  const width = 960, height = width * image.height / image.width
  const x = 832, y = -178
  ctx.drawImage(image, 0, 0, 3, image.height, 0, y, x, height)
  ctx.drawImage(image, x, y, width, height)
  ctx.drawImage(image, image.width - 3, 0, 3, image.height, x + width, y, 1920 - x - width, height)
  const shade = ctx.createLinearGradient(0, 0, 1920, 0)
  shade.addColorStop(0, '#171916')
  shade.addColorStop(0.22, '#171916')
  shade.addColorStop(0.35, '#171916d6')
  shade.addColorStop(0.48, '#17191600')
  shade.addColorStop(0.94, '#17191600')
  shade.addColorStop(1, '#17191648')
  ctx.fillStyle = shade
  ctx.fillRect(0, 0, 1920, 1080)
}

function surveyPlate(ctx, plan) {
  const wall = ctx.createRadialGradient(1240, 450, 12, 1240, 450, 1060)
  wall.addColorStop(0, '#686756')
  wall.addColorStop(0.61, '#363b32')
  wall.addColorStop(1, '#171916')
  ctx.fillStyle = wall
  ctx.fillRect(0, 0, 1920, 1080)
  ctx.translate(1273, 528)
  ctx.rotate(-0.043)
  ctx.translate(-495, -447)
  ctx.shadowColor = '#090c09a0'
  ctx.shadowBlur = 45
  ctx.shadowOffsetY = 22
  const paper = ctx.createLinearGradient(0, 0, 990, 894)
  paper.addColorStop(0, '#e7dcc1')
  paper.addColorStop(0.6, '#d8cbaa')
  paper.addColorStop(1, '#c6b898')
  ctx.fillStyle = paper
  ctx.fillRect(0, 0, 990, 894)
  ctx.shadowColor = 'transparent'
  ctx.strokeStyle = '#8b7e61'
  ctx.lineWidth = 1
  ctx.strokeRect(23, 23, 944, 848)
  function line(x1, y1, x2, y2) {
    ctx.beginPath()
    ctx.moveTo(x1, y1)
    ctx.lineTo(x2, y2)
    ctx.stroke()
  }
  function note(text, x, y, font = '20px serif') {
    ctx.font = font
    ctx.fillStyle = '#403f34'
    ctx.fillText(text, x, y)
  }
  note('大嘴子遗址　房址平面与剖面', 52, 68, '28px "SimSun", serif')
  note('F3', 867, 72, '46px Georgia, serif')
  line(51, 91, 939, 91)
  ctx.save()
  ctx.translate(92, 107)
  ctx.scale(0.90, 0.90)
  const metre = plan.metreBarPx[1] - plan.metreBarPx[0]
  ctx.strokeStyle = '#766e5335'
  ctx.lineWidth = 0.7
  for (let x = plan.originPx[0] % (metre / 2); x < 840; x += metre / 2) line(x, 5, x, 774)
  for (let y = plan.originPx[1] % (metre / 2); y < 774; y += metre / 2) line(38, y, 835, y)
  ctx.beginPath()
  plan.outlinePx.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))
  ctx.closePath()
  ctx.fillStyle = '#b19d662b'
  ctx.fill()
  ctx.lineWidth = 2.8
  ctx.strokeStyle = '#645b43'
  ctx.stroke()
  ctx.setLineDash([8, 5, 2, 5])
  ctx.lineWidth = 1.2
  const [a, b] = plan.sectionLinePx
  line(...a, ...b)
  ctx.setLineDash([])
  note('A', a[0] - 18, a[1] + 4)
  note('A′', b[0] + 5, b[1] + 4)
  const offsets = [[8,-5],[-19,-7],[6,-7],[-17,-7],[8,11],[8,7],[-20,4],[-18,-6],[9,-4],[8,8],
    [8,12],[-29,-7],[-4,22],[3,20],[-27,-4]]
  for (const { id, pixel: [x, y] } of plan.finds) {
    ctx.fillStyle = '#795032'
    ctx.beginPath()
    ctx.arc(x, y, 3.8, 0, 2 * Math.PI)
    ctx.fill()
    const [dx, dy] = offsets[id - 1]
    note(String(id), x + dx, y + dy, '15px Georgia, serif')
  }
  for (const { id, pixel: [x, y], radiusPx } of plan.postholes) {
    ctx.beginPath()
    ctx.arc(x, y, radiusPx, 0, 2 * Math.PI)
    ctx.fillStyle = '#aca387'
    ctx.fill()
    ctx.lineWidth = 1.7
    ctx.stroke()
    note(String(id), x + radiusPx + 4, y - 3, '15px Georgia, serif')
  }
  note('N', 821, 50)
  ctx.fillStyle = '#4b493a'
  ctx.beginPath()
  ctx.moveTo(827, 59)
  ctx.lineTo(821, 86)
  ctx.lineTo(833, 86)
  ctx.closePath()
  ctx.fill()
  line(827, 82, 827, 107)
  ctx.restore()
  ctx.fillStyle = ctx.strokeStyle = '#574e39'
  const bar = metre * 0.90
  ctx.fillRect(52, 820, bar / 2, 5)
  ctx.strokeRect(52, 820, bar, 5)
  note('0', 51, 813, '16px Georgia')
  note('1 m', 52 + bar - 14, 813, '16px Georgia')
  note('A—A′', 294, 830, '17px Georgia')
  ctx.beginPath()
  plan.sectionProfilePx.forEach(([x, y], i) => {
    const px = 360 + (x - 72) * 0.76, py = 814 + (y - 905) * 0.76
    if (i) ctx.lineTo(px, py)
    else ctx.moveTo(px, py)
  })
  ctx.lineWidth = 2.1
  ctx.stroke()
}

const browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL || 'msedge' })
try {
  const page = await browser.newPage()
  await page.addScriptTag({ content: photographPlate.toString() + '\n' + surveyPlate.toString() })
  for (const id of ['majiayao', 'dazuizi']) {
    const url = await page.evaluate(async ({ id, source, plan }) => {
      const canvas = document.createElement('canvas')
      canvas.width = 1920
      canvas.height = 1080
      const ctx = canvas.getContext('2d')
      if (id === 'majiayao') {
        const image = new Image()
        image.src = source
        await image.decode()
        ctx.imageSmoothingQuality = 'high'
        window.photographPlate(ctx, image)
      } else {
        window.surveyPlate(ctx, plan)
      }
      return canvas.toDataURL('image/webp', 0.95)
    }, { id, plan, source: id === 'majiayao' ? 'data:image/jpeg;base64,' + photograph.toString('base64') : '' })
    if (!url.startsWith('data:image/webp;base64,')) throw Error('浏览器无法编码 WebP')
    const image = Buffer.from(url.split(',')[1], 'base64')
    await writeFile(join(cases, id, 'cover.webp'), image)
    console.log(id, '1920 × 1080', image.byteLength, 'bytes')
  }
} finally {
  await browser.close()
}
