import { useState } from 'react'
import { layerNames, type CaseData } from '../case'
import { replayPoints, type Comparison, type Result } from '../investigation'
import { Button, Modal } from '../ui'

const soils = [
  ['#b49a73', '#9c805d', '#806748'],
  ['#9a7555', '#815c42', '#674e38'],
  ['#837668', '#6d6054', '#554c40'],
]
export function Replay({
  pair,
  result,
  data,
  onClose,
}: {
  pair: Comparison
  result: Result
  data: CaseData
  onClose: () => void
}) {
  const [spread, setSpread] = useState(50),
    [selected, setSelected] = useState(0),
    [again, setAgain] = useState(0)
  const pts = replayPoints(result, pair)
  // One oblique projection for the layer faces, their grid, and the original survey points.
  const project = (x: number, z: number, layer: number, below = 0) => [
    319 + 65 * x - 25 * z,
    52 +
      7 * x +
      13 * z +
      (layer - 1) * (32 + 0.34 * spread) +
      below +
      2.8 * Math.sin(1.2 * x + 0.8 * z + layer) +
      1.5 * Math.cos(2.7 * x - 0.4 * z),
  ]
  const line = (p: number[][]) => p.map((v) => v.join(',')).join(' ')
  const xy = pts.map(({ spot }) => spot && project(spot.x, spot.z, spot.layer))
  const linked = pair.verified && xy[0] && xy[1]
  const point = pts[selected],
    find = result.finds[point.id]
  return (
    <Modal wide title="出土位置回放" onClose={onClose}>
      <p>
        {linked
          ? '两处原位登记把这组拼合带回了教学剖面。'
          : '剖面仅显示提取前登记的发现点，事后补记保留在记录卡里。'}
      </p>
      <div className="replay-stage">
        <svg
          viewBox="0 0 640 266"
          className="replay-block"
          role="img"
          aria-label={linked ? '两个现场记录点之间的拼合连线' : '原始发现点缺失的剖面'}
        >
          <defs>
            <pattern id="section-grain" width="145" height="96" patternUnits="userSpaceOnUse">
              <image
                href="./art/soil.webp"
                width="145"
                height="96"
                preserveAspectRatio="xMidYMid slice"
                opacity=".46"
              />
            </pattern>
          </defs>
          {[3, 2, 1].map((l) => {
            const [a, b, c, d] = [
              [-2.7, -1.8],
              [2.7, -1.8],
              [2.7, 1.8],
              [-2.7, 1.8],
            ].map(([x, z]) => project(x, z, l))
            const low = (p: number[]) => [p[0], p[1] + 22]
            const fill = soils[l - 1]
            const front = Array.from({ length: 21 }, (_, i) => project(2.7 - (5.4 * i) / 20, 1.8, l))
            const section = [...front, ...front.map(low).reverse()]
            return (
              <g key={l} stroke="#382d22" strokeWidth="1">
                <polygon points={line([a, b, ...front])} fill={fill[0]} />
                <polygon points={line([a, b, ...front])} fill="url(#section-grain)" stroke="none" />
                <polygon points={line([b, c, low(c), low(b)])} fill={fill[2]} />
                <polygon points={line(section)} fill={fill[1]} />
                <polygon points={line(section)} fill="url(#section-grain)" stroke="none" />
                {[-1.8, -0.9, 0, 0.9, 1.8].map((x) => (
                  <polyline
                    key={x}
                    points={line([project(x, -1.8, l), project(x, 1.8, l)])}
                    fill="none"
                    stroke="#f3dec2"
                    strokeOpacity=".32"
                  />
                ))}
                {[-0.9, 0, 0.9].map((z) => (
                  <polyline
                    key={z}
                    points={line([project(-2.7, z, l), project(2.7, z, l)])}
                    fill="none"
                    stroke="#f3dec2"
                    strokeOpacity=".30"
                  />
                ))}
                <text x="12" y={d[1] + 12} stroke="none" fill="#f0d9b1" fontSize="12">
                  第 {l} 层
                </text>
              </g>
            )
          })}
          {linked && (
            <path
              key={again}
              data-testid="replay-link"
              className="trace-link"
              pathLength="1"
              d={'M' + xy[0]!.join(' ') + ' L' + xy[1]!.join(' ')}
              fill="none"
              stroke="#fff1ba"
              strokeWidth="3"
            />
          )}
          {xy.map(
            (p, i) =>
              p && (
                <g key={pts[i].id} onClick={() => setSelected(i)} style={{ cursor: 'pointer' }}>
                  <circle
                    cx={p[0]}
                    cy={p[1]}
                    r="13"
                    fill="#33291d"
                    stroke="#ffe6a9"
                    strokeWidth={selected === i ? 2.5 : 1}
                  />
                  <text x={p[0]} y={p[1] + 4} fill="#ffe6a9" textAnchor="middle" fontSize="12">
                    {i ? 'B' : 'A'}
                  </text>
                </g>
              ),
          )}
        </svg>
      </div>
      <label className="section-slider">
        拉开教学土层
        <input type="range" min="0" max="100" value={spread} onChange={(e) => setSpread(+e.target.value)} />
      </label>
      <div className="replay-notes">
        {pts.map((p, i) => (
          <button
            className="record-tab"
            key={p.id}
            aria-pressed={selected === i}
            onClick={() => setSelected(i)}
          >
            <b className="mono">
              {i ? 'B' : 'A'} · {p.id}
            </b>
            <span>{p.spot ? '模拟第 ' + p.spot.layer + ' 层 · ' + p.spot.grid : '现场位置缺失'}</span>
          </button>
        ))}
      </div>
      <div className="replay-detail">
        {find.photo && <img src={find.photo} alt={point.id + ' 提取前的现场照片'} />}
        <div>
          <b>
            {point.spot
              ? layerNames[point.spot.layer - 1] + ' · 原位登记'
              : find.record?.late
                ? '补记 · 原位坐标缺失'
                : '缺少原位登记'}
          </b>
          <p>
            {find.record?.note || '这件标本没有附加手记。'} 原档层位为 H690 第{' '}
            {data.specimens.find((s) => s.id === point.id)?.archiveLayer} 层。
          </p>
          {pair.marks?.[point.id] && <small>实验台已标记该片的疑似断缘。</small>}
        </div>
      </div>
      <p className="muted">
        研究人员在整个 H690 材料中实物核验了 251 对拼合，93
        对跨层。要解释不同层的陶片怎样进入坑内，还需结合堆积和其他出土物。{' '}
        <a href="https://klast.sdu.edu.cn/info/1026/2238.htm" target="_blank" rel="noreferrer">
          阅读研究原文 ↗
        </a>
      </p>
      <div className="dialog-actions">
        {linked && (
          <Button icon="rotate" kind="secondary" onClick={() => setAgain((n) => n + 1)}>
            重播连线
          </Button>
        )}
        <Button onClick={onClose}>返回调查</Button>
      </div>
    </Modal>
  )
}
