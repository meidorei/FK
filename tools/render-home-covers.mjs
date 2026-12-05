// node tools/render-home-covers.mjs [existing Playwright project] [case to render]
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
const atlas = JSON.parse(await readFile(join(cases, 'dazuizi/landscape.json'), 'utf8'))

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

function surveyPlate(ctx, atlas) {
  const backdrop = ctx.createRadialGradient(1380, 510, 50, 1350, 530, 1120)
  backdrop.addColorStop(0, '#69715a')
  backdrop.addColorStop(.66, '#3b4438')
  backdrop.addColorStop(1, '#171916')
  ctx.fillStyle = backdrop
  ctx.fillRect(0, 0, 1920, 1080)
  ctx.translate(1300, 535)
  ctx.rotate(-.042)
  ctx.translate(-444, -478)
  ctx.shadowColor = '#11160fc0'
  ctx.shadowBlur = 35
  ctx.shadowOffsetY = 13
  const paper = ctx.createLinearGradient(0, 0, 888, 956)
  paper.addColorStop(0, '#eae0c3')
  paper.addColorStop(1, '#c7b998')
  ctx.fillStyle = paper
  ctx.fillRect(0, 0, 888, 956)
  ctx.shadowColor = 'transparent'
  ctx.strokeStyle = '#8e856b'
  ctx.strokeRect(23, 23, 842, 910)
  ctx.fillStyle = '#3d4235'
  ctx.font = '29px SimSun, serif'
  ctx.fillText('大嘴子遗址　发掘分布图', 54, 77)
  ctx.font = '17px Georgia, serif'
  ctx.fillText('1987', 781, 75)
  ctx.fillRect(52, 94, 784, 1)
  ctx.save()
  ctx.translate(37, 109)
  ctx.scale(.78, .72)
  ctx.strokeStyle = '#a99e81'
  ctx.lineWidth = .8
  for (let x = 13; x < 950; x += 71) {
    ctx.beginPath(); ctx.moveTo(x, 22); ctx.lineTo(x, 934); ctx.stroke()
  }
  for (let y = 22; y < 945; y += 71) {
    ctx.beginPath(); ctx.moveTo(13, y); ctx.lineTo(954, y); ctx.stroke()
  }
  for (const l of atlas.locations) {
    if (l.trace) {
      l.trace.slice(1).forEach(([x,z], i) => {
        if (l.id === 'WA' && i === 7) return
        const [u,v] = l.trace[i], length = Math.hypot(x-u,z-v), count = Math.ceil(length/4)
        for (let j=0; j<count; j++) {
          const t = j/count
          for (let side=-1; side<=1; side+=2) {
            const shift = side*(2.4 + 1.7*Math.sin(j*13+i))
            ctx.beginPath()
            ctx.ellipse(u+(x-u)*t-(z-v)/length*shift,v+(z-v)*t+(x-u)/length*shift,3.5,2.3,i+j,0,Math.PI*2)
            ctx.fillStyle = '#817959'; ctx.fill()
          }
        }
      })
      continue
    }
    const [x,y] = l.p, [w,h] = l.size.map(m=>m*atlas.scalePixelsPerTenMetres/10)
    ctx.strokeStyle = l.id.startsWith('H') ? '#76694f' : '#4f5442'
    ctx.fillStyle = l.id.startsWith('H') ? '#a999756e' : '#89906b4a'
    ctx.lineWidth = l.shape?.startsWith('stone') ? 3.3 : 1.6
    ctx.setLineDash(l.under ? [4,3] : [])
    ctx.beginPath()
    if (/rect/i.test(l.shape || '')) ctx.roundRect(x-w/2,y-h/2,w,h,Math.min(w,h)*.22)
    else ctx.ellipse(x,y,w/2,h/2,0,0,Math.PI*2)
    ctx.fill();ctx.stroke()
    ctx.setLineDash([])
    if (!['F5','F14','F18','F19','F21','F26','F27','F35','F36','F38','F39','H4'].includes(l.id)) {
      ctx.fillStyle = '#454838';ctx.font = 'bold 16px Georgia';ctx.textAlign = 'center';ctx.fillText(l.id,x,y+5)
    }
  }
  ctx.font = '18px SimSun, serif';ctx.textAlign = 'left'
  ctx.fillText('Ⅰ 区', 768, 876);ctx.fillText('Ⅱ 区', 288, 1010)
  ctx.fillText('N ↑', 82, 48)
  ctx.fillText('0', 733, 1004);ctx.fillText('10 m', 851, 1004)
  ctx.fillRect(736, 1015, 71, 4);ctx.strokeRect(736,1015,142,4)
  ctx.restore()
  ctx.font = '16px SimSun, serif';ctx.fillText('大连湾　／　房址、坑迹与残存石墙', 55, 901)
}

const browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL || 'msedge' })
try {
  const page = await browser.newPage()
  await page.addScriptTag({ content: photographPlate.toString() + '\n' + surveyPlate.toString() })
  for (const id of ['majiayao', 'dazuizi']) {
    if (process.argv[3] && id !== process.argv[3]) continue
    const url = await page.evaluate(async ({ id, source, atlas }) => {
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
        window.surveyPlate(ctx, atlas)
      }
      return canvas.toDataURL('image/webp', 0.95)
    }, { id, atlas, source: id === 'majiayao' ? 'data:image/jpeg;base64,' + photograph.toString('base64') : '' })
    if (!url.startsWith('data:image/webp;base64,')) throw Error('浏览器无法编码 WebP')
    const image = Buffer.from(url.split(',')[1], 'base64')
    await writeFile(join(cases, id, 'cover.webp'), image)
    console.log(id, '1920 × 1080', image.byteLength, 'bytes')
  }
} finally {
  await browser.close()
}
