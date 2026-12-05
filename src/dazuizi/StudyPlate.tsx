import { useEffect, useRef, useState } from 'react'
import { catalog } from './plan'
import type { Study } from './studies'

const { houses, palettes, sinker, excavations, sites } = catalog.settlement
type Pen = CanvasRenderingContext2D

function dimension(pen: Pen, x: number, y: number, length: number, text: string) {
  pen.save()
  pen.strokeStyle = '#66513c'
  pen.fillStyle = '#4a3829'
  pen.lineWidth = 1.3
  pen.beginPath()
  pen.moveTo(x, y)
  pen.lineTo(x + length, y)
  for (const end of [x, x + length]) {
    pen.moveTo(end, y - 5)
    pen.lineTo(end, y + 5)
  }
  pen.stroke()
  pen.textAlign = 'center'
  pen.font = '15px monospace'
  pen.fillText(text, x + length / 2, y - 8)
  pen.restore()
}

function trace(pen: Pen, points: number[][]) {
  pen.beginPath()
  for (const [i, [x, y]] of points.entries()) {
    if (i === 0) pen.moveTo(x, y)
    else pen.lineTo(x, y)
  }
}

function drawHouse(pen: Pen, upper: boolean, measure: boolean) {
  const house = upper ? houses.upper : houses.lower
  const metre = 40
  const scale = metre * house.scaleBarM / (house.scaleBarPx[1] - house.scaleBarPx[0])
  const planPoint = ([x, y]: number[]) => [158 + (x - house.originPx[0]) * scale, 137 + (y - house.originPx[1]) * scale]
  const rim = house.outlinePx.map(planPoint)
  const left = Math.min(...rim.map(([x]) => x)), right = Math.max(...rim.map(([x]) => x))
  const top = Math.min(...rim.map(([, y]) => y)), bottom = Math.max(...rim.map(([, y]) => y))
  pen.fillStyle = '#cdbd9c'
  pen.strokeStyle = '#655b43'
  pen.lineWidth = 1.8
  trace(pen, rim)
  pen.closePath()
  pen.fill()
  pen.stroke()
  if (house.floorPx.length) {
    trace(pen, house.floorPx.map(planPoint))
    pen.closePath()
    pen.fillStyle = '#e4d7bd'
    pen.fill()
    pen.stroke()
  }
  const cut = planPoint([0, house.sectionY])[1]
  pen.setLineDash([4, 4])
  trace(pen, [[left - 9, cut], [right + 9, cut]])
  pen.stroke()
  pen.setLineDash([])
  pen.fillStyle = '#5c4b35'
  pen.font = '15px monospace'
  pen.textAlign = 'center'
  pen.fillText(house.id, 158, cut - 8)
  pen.fillText('A', left - 16, cut + 5)
  pen.fillText('A′', right + 20, cut + 5)
  pen.fillText('北 ↑', 28, 48)
  dimension(pen, 28, 239, metre, '1 m')
  if (measure) {
    dimension(pen, left, top - 7, right - left, (upper ? house.widthM : house.lengthM).toFixed(2) + ' m')
    pen.save()
    pen.translate(right + 34, top)
    pen.rotate(Math.PI / 2)
    dimension(pen, 0, 0, bottom - top, (upper ? house.lengthM : house.widthM).toFixed(2) + ' m')
    pen.restore()
  }
  const profile = house.profilePx.map(([x, y]) => [
    422 + (x - house.originPx[0]) * scale, 121 + (y - house.profilePx[0][1]) * scale * 3,
  ])
  const start = profile[0], end = profile[profile.length - 1]
  trace(pen, [...profile, [end[0], 188], [start[0], 188]])
  pen.closePath()
  pen.fillStyle = '#bfae8f'
  pen.fill()
  trace(pen, profile)
  pen.stroke()
  pen.fillStyle = '#5c4b35'
  pen.fillText('A', start[0], start[1] - 7)
  pen.fillText('A′', end[0], end[1] - 7)
  pen.font = '15px sans-serif'
  pen.fillText('A—A′ 剖面', 422, 78)
  pen.fillText('纵向放大 3 倍', 422, 213)
}

function drawPalettes(pen: Pen) {
  palettes.forEach((stone, i) => {
    const center = 145 + 270 * i, width = stone.lengthCm * 10
    pen.fillStyle = '#a89b83'
    pen.strokeStyle = '#6c634f'
    pen.lineWidth = 2
    pen.beginPath()
    pen.roundRect(center - width / 2, 88, width, 70, 12)
    pen.fill()
    pen.stroke()
    pen.fillStyle = i === 0 ? '#f6eed7' : '#a14c35'
    pen.beginPath()
    pen.arc(center, 123, 21, 0, Math.PI * 2)
    pen.fill()
    pen.fillStyle = '#9a8c75'
    pen.fillRect(center - width / 2, 175, width, stone.thicknessCm * 10)
    dimension(pen, center - width / 2, 70, width, stone.lengthCm.toFixed(1) + ' cm')
    pen.textAlign = 'center'
    pen.fillStyle = '#5c503c'
    pen.font = '15px sans-serif'
    pen.fillText(stone.color + '色残迹 · 厚 ' + stone.thicknessCm.toFixed(1) + ' cm', center, 218)
  })
}

function drawSinker(pen: Pen, trace: boolean) {
  const width = sinker.diameterCm * 49, height = sinker.lengthCm * 49
  pen.translate(281, 140)
  const clay = pen.createRadialGradient(-22, -27, 2, 10, 12, 102)
  clay.addColorStop(0, '#bb8263')
  clay.addColorStop(0.68, '#9a6047')
  clay.addColorStop(1, '#734632')
  pen.fillStyle = clay
  pen.strokeStyle = '#634733'
  pen.lineWidth = 2
  pen.beginPath()
  pen.moveTo(-12, -height / 2)
  pen.quadraticCurveTo(8, -height / 2 - 3, 15, -height / 2)
  pen.bezierCurveTo(33, -67, width / 2, -19, width / 2, 0)
  pen.bezierCurveTo(width / 2, 19, 30, 77, 15, height / 2)
  pen.quadraticCurveTo(0, height / 2 + 3, -15, height / 2)
  pen.bezierCurveTo(-32, 73, -width / 2, 16, -width / 2, 0)
  pen.bezierCurveTo(-width / 2, -17, -33, -63, -12, -height / 2)
  pen.closePath()
  pen.fill()
  pen.stroke()
  pen.save()
  pen.clip()
  for (let i = 0; i < 260; i++) {
    pen.fillStyle = i % 3 === 0 ? '#ecd4ae66' : '#50342250'
    pen.fillRect((i * 67 % 173) - 86, (i * 97 % 179) - 90, 1.7, 1.2)
  }
  pen.strokeStyle = trace ? '#ffe4a1' : '#734831'
  pen.lineWidth = trace ? 3.5 : 2
  pen.beginPath()
  pen.moveTo(0, -height / 2)
  pen.bezierCurveTo(-12, -25, -10, 49, 0, height / 2)
  pen.moveTo(-width / 2, 0)
  pen.quadraticCurveTo(0, 23, width / 2, 0)
  pen.stroke()
  pen.restore()
  dimension(pen, -width / 2, -height / 2 - 12, width, sinker.diameterCm.toFixed(1) + ' cm')
  dimension(pen, -225, 98, 49, '1 cm')
}

function Drawing({ material }: { material: string }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const [marked, setMarked] = useState(false)
  const house = material === 'upper' || material === 'lower' ? houses[material] : null
  const isNet = material === 'sinker'
  useEffect(() => {
    const pen = ref.current?.getContext('2d')
    if (!pen) return
    pen.setTransform(2, 0, 0, 2, 0, 0)
    pen.clearRect(0, 0, 560, 258)
    pen.save()
    if (house) drawHouse(pen, material === 'upper', marked)
    else if (isNet) drawSinker(pen, marked)
    else drawPalettes(pen)
    pen.restore()
  }, [house, isNet, marked, material])
  const description = house
    ? `${house.id} · ${house.shape}，长 ${house.lengthM.toFixed(2)} 米，宽 ${house.widthM.toFixed(2)} 米，残深 ${house.depthM.toFixed(2)} 米`
    : isNet
      ? `${sinker.color}${sinker.material}，长 ${sinker.lengthCm} 厘米，直径 ${sinker.diameterCm} 厘米，表面有${sinker.surface}。`
      : palettes.map((p) => `${p.color}色残迹 · 长 ${p.lengthCm.toFixed(1)} 厘米，厚 ${p.thicknessCm} 厘米`).join('。')
  return (
    <figure className="dz-drawing">
      <span className="dz-figure-note">{house ? '据发掘图转绘 · 两座房址的平面同尺' : isNet ? '器形与刻槽 · 教学示意' : '颜料残迹与尺寸 · 教学示意'}</span>
      <canvas ref={ref} width={1120} height={516} role="img" aria-label={description + (house ? '。左侧为平面，右侧为 A—A′ 剖面，剖面纵向放大三倍。' : '')} />
      {(house || isNet) && <button type="button" className="dz-figure-control" aria-pressed={marked} onClick={() => setMarked(!marked)}>
        {isNet ? '标出十字刻槽' : '标出长宽'}
      </button>}
      <figcaption>{description}</figcaption>
    </figure>
  )
}

function Counts({ both }: { both: boolean }) {
  const log = excavations[both ? 1 : 0]
  return (
    <figure className="dz-tallies">
      <figcaption>{log.scope} · 遗迹登记</figcaption>
      <dl>
        {([['房址', log.houses, '座'], ['灰坑', log.pits, '个'], ['石墙', log.walls, '道']] as const).map(([label, count, unit]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{count === null ? '此份回访未列数' : <><b>{count}</b> {unit}</>}</dd>
            <dd aria-hidden="true" className="dz-tally-marks">
              {Array.from({ length: count ?? 0 }, (_, i) => <i key={i} />)}
            </dd>
          </div>
        ))}
      </dl>
    </figure>
  )
}

function SiteComparison({ regional }: { regional: boolean }) {
  const selected = regional ? 1 : 0
  return (
    <table className="dz-site-compare">
      <caption>辽南两处遗址的发掘记录</caption>
      <thead><tr><td />{sites.map((s, i) => <th key={s.name} scope="col" className={i === selected ? 'chosen' : ''}>{s.name}</th>)}</tr></thead>
      <tbody>
        {([['位置', 'shore'], ['发掘年份', 'fieldwork'], ['遗迹', 'remains'], ['可追溯的记录', 'record']] as const).map(([label, key]) => (
          <tr key={key}><th scope="row">{label}</th>{sites.map((s, i) => <td key={s.name} className={i === selected ? 'chosen' : ''}>{s[key]}</td>)}</tr>
        ))}
      </tbody>
    </table>
  )
}

export function StudyPlate({ study }: { study: Study }) {
  const [selected, setSelected] = useState(0)
  const sheet = study.materials[selected]
  const sources = sheet.sources.map((id) => catalog.sources.find((s) => s.id === id)!)
  const house = sheet.id === 'upper' || sheet.id === 'lower' ? houses[sheet.id] : null
  return (
    <section className="dz-folio" aria-label="调查材料">
      <div className="dz-slip-tabs" role="group" aria-label="切换材料">
        {study.materials.map((m, i) => <button key={m.id} aria-pressed={selected === i} onClick={() => setSelected(i)}>{m.label}</button>)}
      </div>
      <div className="dz-sheet">
        {study.id === 'walls' ? <Counts both={selected === 1} />
          : study.id === 'region' ? <SiteComparison regional={selected === 1} />
          : sheet.id === 'fish-pot' ? (
            <figure className="dz-context-figure">
              <figcaption>装鱼陶罐的出土记录</figcaption>
              <div>大嘴子遗址的房址<div>陶罐内<div>鱼头、鱼骨</div></div></div>
            </figure>
          ) : <Drawing key={sheet.id} material={sheet.id} />}
      </div>
      <div className="dz-sheet-caption" aria-live="polite">
        <p>{sheet.caption}</p>
        <div className="dz-study-links">
          {house && <a href={house.plateUrl} target="_blank" rel="noreferrer">查看 {house.id} 原图 ↗</a>}
          {sources.map((s) => <a key={s.url} href={s.url} target="_blank" rel="noreferrer">{s.title} ↗</a>)}
        </div>
      </div>
    </section>
  )
}
