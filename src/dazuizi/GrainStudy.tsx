import { useState } from 'react'
import { Button } from '../ui'
import { Exhibit } from './Exhibit'
import { catalog, type Observation, type Survey } from './record'

function GrainReference() {
  const { grain, spikelet, sourceUrl, photoUrl } = catalog.riceStudy
  return (
    <section className="dz-note">
      <h3>一粒稻米有多大？</h3>
      <p>
        谷物受热后，部分成分分解，留下发黑、富含碳的残体，这个过程叫炭化。有些谷粒仍保留原来的轮廓，有些会膨胀变形。比较大小前，要先认清测量对象。
        小穗带有包住籽粒的稃壳，量到的长度会把外壳也算进去。表内分别列出两组样本的平均长宽。
      </p>
      <table className="dz-grain-table">
        <caption>大嘴子稻作样本 · 单位 mm</caption>
        <thead>
          <tr>
            <th scope="col">测量对象</th>
            <th scope="col">记录号</th>
            <th scope="col">长 × 宽</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <th scope="row">稻米籽粒</th>
            <td>{grain.context}</td>
            <td>
              {grain.lengthMm.toFixed(1)} × {grain.widthMm.toFixed(1)}
            </td>
          </tr>
          <tr>
            <th scope="row">稻小穗</th>
            <td>{spikelet.context}</td>
            <td>
              {spikelet.lengthMm.toFixed(1)} × {spikelet.widthMm.toFixed(1)}
            </td>
          </tr>
        </tbody>
      </table>
      <p>
        模型长宽取自籽粒一行，厚度和表面纹理为教学估算。{spikelet.context} 记录了 {spikelet.count}{' '}
        个小穗，这张研究表没有给出对应的平面图号。
      </p>
      <div className="dz-study-links">
        <a className="dz-text" href={sourceUrl} target="_blank" rel="noreferrer">
          查看研究表 1 ↗
        </a>
        <a className="dz-text" href={photoUrl} target="_blank" rel="noreferrer">
          对照稻米原照 15 ↗
        </a>
      </div>
    </section>
  )
}
export function GrainStudy({
  jar,
  survey,
  save,
  writeObservation,
}: {
  jar: number
  survey: Survey
  save: (action: Observation) => Promise<Survey | undefined>
  writeObservation?: () => void
}) {
  const [grain, setGrain] = useState(false),
    [draft, setDraft] = useState('')
  const located = survey.jars.includes(jar),
    filed = survey.samples.includes(jar)
  return (
    <div className="grain-study">
      <Exhibit
        key={grain ? 'grain' : 'jar'}
        scale={grain ? 'grain' : 'jar'}
        jar={jar}
        openGrain={() => setGrain(true)}
      />
      <div className="grain-toolbar">
        <div className="site-switch">
          <button aria-pressed={!grain} onClick={() => setGrain(false)}>
            破罐近观
          </button>
          <button aria-pressed={grain} onClick={() => setGrain(true)}>
            放大谷粒
          </button>
        </div>
        {grain && writeObservation && (
          <button className="site-text-action" onClick={writeObservation}>写下谷粒观察 →</button>
        )}
        <label>
          当前观察容器{' '}
          <select
            value={jar}
            onChange={(e) => {
              location.hash = 'lab/F3/grain/' + (Number(e.target.value) + 1)
              setDraft('')
            }}
          >
            {catalog.jars.map((j, i) => (
              <option key={j.label} value={i}>
                {j.label}
                {survey.jars.includes(i) ? ' · 已标图号' : ''}
              </option>
            ))}
          </select>
        </label>
      </div>
      {grain ? (
        <GrainReference />
      ) : (
        <p className="grain-source-note">
          {catalog.fieldAccount} 六处教学摆位借用发掘图号，各罐的物种和样品编号仍待核对。
        </p>
      )}
      {grain && located && (
        <div className="grain-observation">
          <label>
            容器观察手记
            <input
              maxLength={180}
              value={filed ? (survey.sampleNotes?.[jar] ?? '') : draft}
              readOnly={filed}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="记下这个教学点上的谷粒形态"
            />
          </label>
          <Button
            icon="save"
            disabled={filed || !draft.trim()}
            onClick={() => void save({ kind: 'sample', index: jar, detail: draft })}
          >
            {filed ? '已记录样品观察' : '记录样品观察'}
          </Button>
        </div>
      )}
    </div>
  )
}
