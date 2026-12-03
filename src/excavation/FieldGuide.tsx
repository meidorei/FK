import { useEffect, useRef, useState } from 'react'
import { CASE_ROOT, layers, layerNames, partName, type CaseData, type Layer, type Specimen } from '../case'
import { Icon } from '../icons'
import { Modal } from '../ui'
import { specimenNotes } from './specimenNotes'
import './fieldGuide.css'

const pitStudy = 'https://klast.sdu.edu.cn/info/1026/2238.htm'
const museum = 'https://museum.sdu.edu.cn/info/1009/6366.htm'

export function SpecimenProfile({ s }: { s: Specimen }) {
  const [side, setSide] = useState<'exterior' | 'interior'>('exterior')
  const note = specimenNotes[s.id],
    face = side === 'exterior' ? '外壁' : '内壁'
  return (
    <div className="guide-spread">
      <figure className="specimen-figure">
        <div className="specimen-plate">
          <span className="plate-id">{s.id}</span>
          <img
            src={CASE_ROOT + 'surface/' + s.id + '-' + side + '.webp'}
            alt={s.id + ' ' + face + '标本轮廓'}
          />
          <div className="plate-faces" aria-label="标本照片面向">
            {(['exterior', 'interior'] as const).map((key) => (
              <button key={key} aria-pressed={side === key} onClick={() => setSide(key)}>
                {key === 'exterior' ? '外壁' : '内壁'}
              </button>
            ))}
          </div>
        </div>
        <figcaption>
          <span>{face} · 原照裁出</span>
          <a href={CASE_ROOT + s[side]} target="_blank" rel="noreferrer">
            看含标尺原照 ↗
          </a>
        </figcaption>
      </figure>
      <section className="guide-copy">
        <div className="guide-kicker">济南大辛庄 · H690 灰坑</div>
        <h3>{note.title}</h3>
        <div className="specimen-facts">
          <div>
            <span>档案部位</span>
            <b>{partName(s.part)}</b>
          </div>
          <div>
            <span>整器类型</span>
            <b>{s.vessel === 'Li' ? '陶鬲（lì）' : s.vessel || '未著录'}</b>
          </div>
          <div>
            <span>原档层位</span>
            <b>H690 · 第 {s.archiveLayer} 层</b>
          </div>
          <div>
            <span>教学探点</span>
            <b>
              第 {s.spot.layer} 层 · {s.spot.grid}
            </b>
          </div>
        </div>
        <h4>{face}观察</h4>
        <p>{note[side]}</p>
        <div className="guide-exercise">
          <h4>
            <Icon name="target" size={15} />
            试着观察
          </h4>
          <p>{note.exercise}</p>
        </div>
        {s.vessel === 'Li' && (
          <a className="guide-source" href={museum} target="_blank" rel="noreferrer">
            延伸阅读 · 山东大学博物馆的大辛庄陶鬲 ↗
          </a>
        )}
      </section>
    </div>
  )
}

export function SherdGuide({
  data,
  current,
  onClose,
}: {
  data: CaseData
  current: Specimen
  onClose: () => void
}) {
  const [id, setId] = useState(current.id)
  const s = data.specimens.find((item) => item.id === id)!
  return (
    <Modal title="陶片图鉴" wide appearance="guide" onClose={onClose}>
      <div className="guide-picker">
        <label htmlFor="guide-specimen">选择标本</label>
        <select id="guide-specimen" value={id} onChange={(e) => setId(e.target.value)}>
          {layers.map((layer) => (
            <optgroup key={layer} label={'教学第 ' + layer + ' 层'}>
              {data.specimens
                .filter((item) => item.spot.layer === layer)
                .map((item) => (
                  <option value={item.id} key={item.id}>
                    {item.id} · {partName(item.part)} · {item.spot.grid}
                  </option>
                ))}
            </optgroup>
          ))}
        </select>
        <span>收录 {data.specimens.length} 件</span>
      </div>
      <SpecimenProfile key={id} s={s} />
      <footer className="guide-credits">
        标本摄影与编号取自季德庆、薛天扬等人的 Daxinzhuang-18K 数据集。
        <a href={data.source.doi} target="_blank" rel="noreferrer">
          数据集 ↗
        </a>
        <a href={data.source.licenseUrl} target="_blank" rel="noreferrer">
          CC BY 4.0 ↗
        </a>
      </footer>
    </Modal>
  )
}

const layerNotes = [
  '沿浅色填土的下界从左向右看。界面在不同位置起伏，同一高度可能遇到不同的填土。记录时要同时标明层位和探点。',
  '红褐色填土夹在上下两层之间。顺着它的顶界走到坑边，可以观察这一层在哪里逐渐变薄、在哪里终止。',
  '灰褐色填土紧贴坑底。观察它与坑外土体相接的弧线，区分填土之间的分界和灰坑本身的边界。',
]
// The section is a teaching drawing with three fills, independent of the H690 survey.
function TeachingSection({ layer }: { layer: Layer }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    let active = true
    const el = canvas.current!,
      ctx = el.getContext('2d')
    if (!ctx) return
    const soil = new Image()
    function paint(c: CanvasRenderingContext2D) {
      const w = 720,
        h = 420
      c.clearRect(0, 0, w, h)
      const section = (top: number) => {
        const p = new Path2D()
        p.moveTo(25, 94)
        p.bezierCurveTo(65, 97, 76, 121, 102, 166)
        p.bezierCurveTo(162, 270, 226, 336, 370, 348)
        p.bezierCurveTo(475, 354, 558, 310, 634, 187)
        p.bezierCurveTo(661, 139, 670, 109, 698, 95)
        if (top === 0) p.bezierCurveTo(530, 102, 189, 87, 25, 94)
        if (top === 1) {
          p.bezierCurveTo(667, 101, 660, 147, 625, 167)
          p.bezierCurveTo(490, 205, 407, 162, 308, 182)
          p.bezierCurveTo(209, 201, 139, 155, 103, 153)
          p.bezierCurveTo(76, 130, 60, 100, 25, 94)
        }
        if (top === 2) {
          p.bezierCurveTo(660, 115, 638, 196, 565, 248)
          p.bezierCurveTo(511, 283, 455, 252, 365, 273)
          p.bezierCurveTo(254, 290, 195, 254, 151, 225)
          p.bezierCurveTo(89, 170, 70, 103, 25, 94)
        }
        p.closePath()
        return p
      }
      const earth = new Path2D()
      earth.moveTo(0, 92)
      earth.bezierCurveTo(185, 85, 465, 104, w, 93)
      earth.lineTo(w, h)
      earth.lineTo(0, h)
      earth.closePath()
      const sky = c.createLinearGradient(0, 0, 0, 110)
      sky.addColorStop(0, '#2a3029')
      sky.addColorStop(1, '#393c30')
      c.fillStyle = sky
      c.fillRect(0, 0, w, h)
      c.fillStyle = '#514a38'
      c.fill(earth)
      const tones = ['#af8c5a', '#986449', '#68665b']
      for (let i = 0; i < 3; i++) {
        c.fillStyle = tones[i]
        c.fill(section(i))
      }
      if (soil.complete && soil.naturalWidth) {
        c.save()
        c.clip(earth)
        c.globalCompositeOperation = 'soft-light'
        c.globalAlpha = 0.7
        c.drawImage(soil, 0, 30, w, h)
        c.restore()
      }
      c.save()
      c.clip(earth)
      c.strokeStyle = '#d8c39b2c'
      c.lineWidth = 1
      for (let x = 30; x < w; x += 44) {
        c.beginPath()
        c.moveTo(x, 92)
        c.lineTo(x, h)
        c.stroke()
      }
      c.restore()
      for (let i = 0; i < 3; i++) {
        const p = section(i)
        c.strokeStyle = '#e1c6a355'
        c.lineWidth = 1
        c.stroke(p)
      }
      const spots = [
        [353, 135],
        [388, 222],
        [359, 310],
      ]
      for (let i = 0; i < 3; i++) {
        const [x, y] = spots[i],
          chosen = i + 1 === layer
        c.fillStyle = chosen ? '#f3e6c9' : '#342f26dc'
        c.beginPath()
        c.arc(x, y, 18, 0, Math.PI * 2)
        c.fill()
        c.strokeStyle = chosen ? '#fff5d7' : '#dfcfab'
        c.stroke()
        c.font = 'bold 17px Consolas, monospace'
        c.textAlign = 'center'
        c.textBaseline = 'middle'
        c.fillStyle = chosen ? '#302c23' : '#f0dcbc'
        c.fillText(String(i + 1), x, y + 1)
      }
    }
    paint(ctx)
    soil.onload = () => {
      if (active) paint(ctx)
    }
    soil.src = './art/soil.webp'
    return () => {
      active = false
      soil.onload = null
    }
  }, [layer])
  return (
    <canvas
      className="section-drawing"
      ref={canvas}
      width={720}
      height={420}
      role="img"
      aria-label={
        '教学灰坑剖面，三层填土沿坑壁逐渐变薄。当前选中第 ' + layer + ' 层，' + layerNames[layer - 1] + '。'
      }
    />
  )
}

export function PitGuide({ current, onClose }: { current: Layer; onClose: () => void }) {
  const [layer, setLayer] = useState(current)
  return (
    <Modal title="H690 灰坑介绍" wide appearance="guide" onClose={onClose}>
      <div className="guide-spread pit-spread">
        <figure className="specimen-figure">
          <div className="section-plate">
            <TeachingSection layer={layer} />
            <span className="plate-id">H690 / 教学剖面示意</span>
          </div>
          <div className="section-layers" aria-label="选择剖面土层">
            {layers.map((n) => (
              <button aria-pressed={n === layer} key={n} onClick={() => setLayer(n)}>
                第 {n} 层
              </button>
            ))}
          </div>
          <figcaption className="section-caption">
            <b>{layerNames[layer - 1]}</b>
            <span>{layerNotes[layer - 1]}</span>
          </figcaption>
        </figure>
        <section className="guide-copy">
          <div className="guide-kicker">山东济南 · 大辛庄遗址</div>
          <h3>陶片离开灰坑之前，先留下位置</h3>
          <p>
            考古人员把这座坑状遗迹编号为 H690。坑内出土了约 1.8
            万片陶片，给研究者提供了一个难得的机会，可以检验散落在不同位置的碎片能否重新拼合。
          </p>
          <h4>为什么要分层记录？</h4>
          <p>
            两块陶片的断面如果能够接合，就能把它们的两个发现位置联系起来。H690
            的研究在整批材料中实物核验了 251 对拼合，其中 93 对跨层。本案选取 15 件真实标本和 3 对已核验关系。要解释碎片怎样进入坑中，还要查两件标本各自的出土记录。
          </p>
          <div className="guide-exercise">
            <h4>
              <Icon name="layers" size={15} />
              在模拟器中读剖面
            </h4>
            <p>
              这里将填土简化为三层供练习。图鉴里的“原档层位”保留研究者记录的层号，“教学探点”对应你正在清扫的位置。
            </p>
          </div>
        </section>
      </div>
      <footer className="guide-credits">
        遗址研究与实测图由山东大学团队发表。
        <a href={pitStudy} target="_blank" rel="noreferrer">
          查看原文、实测平面与剖面 ↗
        </a>
      </footer>
    </Modal>
  )
}
