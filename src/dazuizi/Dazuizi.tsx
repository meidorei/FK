import { useEffect, useRef, useState } from 'react'
import { CaseLayout, locationPage } from '../CaseLayout'
import { useCaseLabel } from '../caseCatalog'
import { Button, Modal, type Page } from '../ui'
import { Icon } from '../icons'
import { Exhibit } from './Exhibit'
import { PlanSheet, SectionProfile } from './PlanSheet'
import { plan, sitePoint } from './plan'
import { type Scale } from './geometry'
import { catalog, readSurvey, saveObservation, type Observation, type Survey } from './record'
import './dazuizi.css'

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
function Sources() {
  return (
    <div className="dz-sources">
      <p>{catalog.evidence}</p>
      <p>{catalog.fieldAccount}</p>
      {catalog.sources.map((s) => (
        <div key={s.url}>
          <a href={s.url} target="_blank" rel="noreferrer">
            {s.title} ↗
          </a>
          <small>{s.author}</small>
        </div>
      ))}
      <p>{catalog.layoutNote} 所有三维几何均由项目内程序生成。</p>
    </div>
  )
}
function Background({ open }: { open: () => void }) {
  return (
    <section className="case-reading" aria-label="大嘴子遗址与房内遗物">
      <div>
        <h2>海湾边的青铜时代聚落</h2>
        <p>
          大嘴子遗址坐落在伸向大连湾的台地上。1987 年和 1992 年的两次发掘共发现 51 座房址，还发现了石墙、石器毛坯和磨石。
          毛坯是已经打出大致形状、还要继续加工的石料。把它和磨石放在一起看，便能追索聚落里制作石器的活动。
        </p>
      </div>
      <div>
        <h2>六罐谷物出土的那间房</h2>
        <p>
          F3 是这座房址的发掘编号。它的地面浅浅挖入地下，留下一个长 {plan.longAxisM.toFixed(2)} 米、宽 {plan.shortAxisM.toFixed(2)} 米的椭圆形坑。
          今天量到的残深只有 {Math.round(plan.depthM * 100)} 厘米，房内还留下五个柱洞。
        </p>
        <p>
          发掘时，六只陶罐里还装着炭化谷物，其中有稻米。屋内也出土了陶壶和磨石。要理解人们在这里做过什么，既要看罐里装了什么，也要看罐旁边还放着什么。
        </p>
        <button className="dz-text" onClick={open}>
          查阅展览资料与发掘报告 <Icon name="chevron" size={14} />
        </button>
      </div>
    </section>
  )
}
export default function Dazuizi() {
  const label = useCaseLabel('dazuizi')
  const [page, setPage] = useState<Page>(locationPage),
    [survey, setSurvey] = useState<Survey>()
  const [dialog, setDialog] = useState<'manual' | 'sources' | null>(null),
    [error, setError] = useState('')
  const [jar, setJar] = useState(0),
    [lens, setLens] = useState<Scale>('jar'),
    [restore, setRestore] = useState(0)
  const [answer, setAnswer] = useState(''),
    [note, setNote] = useState(''),
    [feedback, setFeedback] = useState('')
  const [sampleNotes, setSampleNotes] = useState<Record<number, string>>({})
  const [showPlan, setShowPlan] = useState(false),
    [selectedMark, setSelectedMark] = useState(1)
  const sourceHole = plan.postholes.find((p) => p.id === selectedMark)
  const sourceMark = sourceHole ?? plan.finds.find((p) => p.id === selectedMark)!
  const sourcePosition = sitePoint(sourceMark.pixel)
  const studyIndex = catalog.jars.findIndex((j) => j.planMark === selectedMark)
  const jarLocated = survey?.jarMarks?.[jar] === catalog.jars[jar].planMark
  const channel = useRef<BroadcastChannel | null>(null),
    live = useRef(true),
    localEdit = useRef(false)
  useEffect(() => {
    live.current = true
    const sync = () =>
      readSurvey()
        .then((s) => {
          if (live.current) {
            setSurvey(s)
            if (!localEdit.current) {
              setNote(s.note)
              setAnswer(s.conclusion || '')
            }
          }
        })
        .catch((e) => {
          if (live.current) setError(String(e))
        })
    const nav = () => {
      setPage(locationPage())
      setFeedback('')
      window.scrollTo(0, 0)
    }
    void sync()
    window.addEventListener('hashchange', nav)
    window.addEventListener('storage', sync)
    if ('BroadcastChannel' in window) {
      channel.current = new BroadcastChannel('tanfang-dazuizi-f3')
      channel.current.onmessage = sync
    }
    return () => {
      live.current = false
      window.removeEventListener('hashchange', nav)
      window.removeEventListener('storage', sync)
      channel.current?.close()
    }
  }, [])
  async function act(action: Observation) {
    try {
      const saved = await saveObservation(action)
      if (live.current) {
        setSurvey(saved)
        setError('')
        channel.current?.postMessage('saved')
      }
      return saved
    } catch (e) {
      if (live.current) setError('案卷读写失败。' + String(e))
      return undefined
    }
  }
  const go = (p: Page) => {
    location.hash = p
  }
  function observeJar() {
    setLens('jar')
    go('lab')
  }
  const restoration = (
    <label className="dz-slider">
      建筑复原{' '}
      <input
        aria-label="建筑复原程度"
        type="range"
        min="0"
        max="100"
        value={restore}
        onChange={(e) => setRestore(+e.target.value)}
      />
      <output>{restore}%</output>
    </label>
  )
  return (
    <CaseLayout
      id="dazuizi"
      page={page}
      onManual={() => setDialog('manual')}
      onCredit={() => setDialog('sources')}
    >
      {error && (
        <p role="alert" className="error-bar">
          {error} <button onClick={() => location.reload()}>重新读取</button>
        </p>
      )}
      {!survey ? (
        <main className="wrap loading">正在调取房址记录…</main>
      ) : (
        <main className="dz-main wrap">
          {page === 'home' && (
            <>
              <div className="dz-hero">
                <div className="dz-intro">
                  <div className="eyebrow">{label}　/　大连大嘴子</div>
                  <h1>
                    一间房，
                    <br />
                    <em>六罐粮。</em>
                  </h1>
                  <p>
                    大连湾的一处房址里，考古人员发现了六罐炭化谷物。从房屋到陶罐，再到一粒稻米，这些发现能告诉我们屋里曾发生过什么？
                  </p>
                  <div className="dialog-actions">
                    <Button icon="compass" onClick={() => go('field')}>
                      调查 F3 房址
                    </Button>
                    <Button kind="quiet" icon="book" onClick={() => setDialog('sources')}>
                      阅读遗址档案
                    </Button>
                  </div>
                </div>
                <div className="dz-hero-plate">
                  <Exhibit scale="room" jar={0} restoration={0.91} cover />
                  <div className="dz-plate-caption">
                    <span>F3 房址与木构假说</span>
                    <span>可拖动旋转</span>
                  </div>
                </div>
              </div>
              <div className="dz-facts">
                <div>
                  <small>遗址位置</small>
                  <b>辽宁 · 大连湾</b>
                </div>
                <div>
                  <small>文化时期</small>
                  <b>青铜时代</b>
                </div>
                <div>
                  <small>文献记录</small>
                  <b>六罐炭化谷物</b>
                </div>
                <div>
                  <small>教学任务</small>
                  <b>判断空间用途</b>
                </div>
              </div>
              <Background open={() => setDialog('sources')} />
            </>
          )}
          {page === 'field' && (
            <>
              <div className="dz-heading">
                <div>
                  <div className="eyebrow">{label}　/　空间调查</div>
                  <h1>F3 房址调查</h1>
                </div>
                <div className="dz-field-actions">
                  <div className="dz-view-switch" role="group" aria-label="房址视图">
                    <button aria-pressed={!showPlan} onClick={() => setShowPlan(false)}>
                      三维现场
                    </button>
                    <button
                      aria-pressed={showPlan}
                      onClick={() => {
                        setSelectedMark(catalog.jars[jar].planMark)
                        setShowPlan(true)
                      }}
                    >
                      发掘图点位
                    </button>
                  </div>
                  <Button kind="secondary" icon="book" onClick={() => setDialog('sources')}>
                    遗址资料
                  </Button>
                </div>
              </div>
              {showPlan ? (
                <div className="dz-work">
                  <section className="dz-plate">
                    <PlanSheet selected={selectedMark} onSelect={setSelectedMark} />
                    <div className="dz-plate-caption">
                      <span>◆ 遗物中心　 ○ 柱洞</span>
                      <span>北向朝上 · 按原图米尺转绘</span>
                    </div>
                  </section>
                  <aside className="dz-side">
                    <section>
                      <span className="eyebrow">1987 年发掘 · 图上编号</span>
                      <h2>
                        图上 {selectedMark} 号 · {sourceHole ? '柱洞' : '遗物点'}
                      </h2>
                      <p>
                        相对图心参考点，约{sourcePosition.x < 0 ? '向西' : '向东'}{' '}
                        {Math.abs(sourcePosition.x).toFixed(2)} 米、{sourcePosition.z < 0 ? '向北' : '向南'}{' '}
                        {Math.abs(sourcePosition.z).toFixed(2)} 米。
                      </p>
                      <p>
                        {sourceHole
                          ? '木柱腐朽或被拔走后，留在地下的洞有时还能从填土中辨认出来。图上的圆圈标出了柱脚的位置。木柱原有多高、屋顶是什么形状，还要另找证据。'
                          : '图号保留这一处遗物的位置。图版未逐件标注容器内容物，判断盛粮需要再对照样品登记。'}
                      </p>
                      {studyIndex >= 0 && (
                        <button
                          className="dz-text"
                          onClick={() => {
                            setJar(studyIndex)
                            setShowPlan(false)
                            setRestore(0)
                          }}
                        >
                          在三维现场查看此观察点 <Icon name="chevron" size={14} />
                        </button>
                      )}
                    </section>
                    <section className="dz-note">
                      <h3>沿 A—A′ 看房址剖面</h3>
                      <SectionProfile />
                      <p>
                        平面图是从上往下看。沿虚线 A—A′ 竖直切过房址，再从侧面看，就得到下方的剖面。
                        找到东侧 19 号柱洞，同一处在平面上是个圈，在剖面上却能看到洞底低于房内地面。房址长轴走向{plan.direction}。
                      </p>
                      <a className="dz-text" href={plan.plateUrl} target="_blank" rel="noreferrer">
                        查看原始图版 ↗
                      </a>
                    </section>
                  </aside>
                </div>
              ) : (
                <div className="dz-work">
                  <section className="dz-plate">
                    <Exhibit
                      key="field"
                      scale="room"
                      jar={jar}
                      restoration={restore / 100}
                      survey={survey}
                      selectJar={setJar}
                      openJar={(i) => {
                        setJar(i)
                        observeJar()
                      }}
                      markMargin={(i, turn) => void act({ kind: 'margin', index: i, turn })}
                    />
                    {restoration}
                    <div className="dz-plate-caption">
                      拉动滑杆，镜头随木架升起而降低。复位视角后，滑杆尽头的观察高度距坑边地面约 1.60 米。
                    </div>
                  </section>
                  <aside className="dz-side">
                    <section>
                      <span className="eyebrow">原位记录</span>
                      <h2>勾出房址，定位陶罐</h2>
                      <p>
                        沿深浅土交界点选四段边缘。选择罐号登记观察点，点罐身可近看。当前陶罐对应的练习位置为图上{' '}
                        {catalog.jars[jar].planMark} 号。
                      </p>
                      <div className="dz-count">
                        <span>
                          已标边界 <b>{survey.planMargins?.length ?? 0} / 4</b>
                        </span>
                        <span>
                          已登记陶罐 <b>{Object.keys(survey.jarMarks ?? {}).length} / 6</b>
                        </span>
                      </div>
                      <div className="dz-jar-list">
                        {catalog.jars.map((j, i) => (
                          <button
                            key={i}
                            aria-label={'定位' + j.label}
                            aria-pressed={jar === i}
                            onClick={() => {
                              setJar(i)
                              setRestore(0)
                            }}
                          >
                            {j.label}
                            {survey.jarMarks?.[i] === j.planMark ? ' ✓' : ''}
                          </button>
                        ))}
                      </div>
                      <Button
                        icon="pin"
                        disabled={jarLocated}
                        onClick={() => void act({ kind: 'jar', index: jar })}
                      >
                        {jarLocated ? '已登记 ' + catalog.jars[jar].label : '登记 ' + catalog.jars[jar].label}
                      </Button>
                      <button className="dz-text" onClick={observeJar}>
                        靠近观察这只罐 <Icon name="chevron" size={15} />
                      </button>
                    </section>
                    <section className="dz-note">
                      <h3>{restore > 40 ? '木架的哪些部分可以复原？' : '从土里的痕迹认出房屋'}</h3>
                      <p>
                        {restore > 40
                          ? '发掘队员描述，大嘴子一些房屋由木椽承托草泥屋顶。F3 图面记录五处柱洞，模型将柱脚落在这五处。柱高、梁架与屋顶形状属于教学推测。'
                          : '这间房的地面曾向下挖过一层。发掘时沿坑内填土与周围土体的交界清理，椭圆形的房屋轮廓才逐渐显出来。这里的边界和五处柱洞按发掘图转绘，六只教学陶罐借用图上的遗物位置，逐罐身份仍待核对。'}
                      </p>
                    </section>
                  </aside>
                </div>
              )}
            </>
          )}
          {page === 'lab' && (
            <>
              <div className="dz-heading">
                <div>
                  <div className="eyebrow">{label}　/　样本观察</div>
                  <h1>从一只罐到一粒米</h1>
                </div>
                <Button kind="secondary" icon="book" onClick={() => setDialog('sources')}>
                  谷物资料
                </Button>
              </div>
              <div className="dz-work">
                <section className="dz-plate">
                  <Exhibit
                    key={lens}
                    scale={lens}
                    jar={jar}
                    restoration={lens === 'room' ? restore / 100 : 0}
                    openGrain={() => setLens('grain')}
                  />
                  <div className="dz-lenses" aria-label="切换观察尺度">
                    {(['room', 'jar', 'grain'] as const).map((s, i) => (
                      <button key={s} aria-pressed={lens === s} onClick={() => setLens(s)}>
                        {['房址全景', '陶罐近观', '谷粒放大'][i]}
                      </button>
                    ))}
                  </div>
                  {lens === 'room' && restoration}
                </section>
                <aside className="dz-side">
                  <section>
                    <span className="eyebrow">
                      {lens === 'grain' ? '植物考古' : lens === 'jar' ? '器内观察' : '空间背景'}
                    </span>
                    <h2>
                      {lens === 'grain'
                        ? '炭化谷粒留下了什么？'
                        : lens === 'jar'
                          ? '沿罐口向里看'
                          : '把陶罐放回房址'}
                    </h2>
                    <p>
                      {lens === 'grain'
                        ? '转动谷粒，沿长轴观察轮廓、纵沟和炭化表面。研究者在这批谷物中鉴定出了稻米。此处为稻米形态示例，各罐的物种对应关系仍留空。'
                        : lens === 'jar'
                          ? '从罐口往里看，有些谷物还能分出一颗颗轮廓，有些已黏成块。先记下它们在罐内的位置，再看颗粒的形状。若只把一粒谷物单独装袋，日后便很难知道它原来盛在哪只罐里。'
                          : '六罐与同一房址的共存见于发掘记载。现场的图上编号可以核对遗物位置，六处练习用罐与实物样品号的对应尚待查证。'}
                    </p>
                    <label className="dz-select">
                      当前观察容器
                      <select value={jar} onChange={(e) => setJar(+e.target.value)}>
                        {catalog.jars.map((j, i) => (
                          <option key={i} value={i}>
                            {j.label}
                            {survey.jars.includes(i) ? ' · 已登记' : ''}
                          </option>
                        ))}
                      </select>
                    </label>
                    {lens === 'grain' && survey.jars.includes(jar) && (
                      <label className="dz-select">
                        观察手记
                        <input
                          maxLength={180}
                          readOnly={survey.samples.includes(jar)}
                          value={survey.sampleNotes?.[jar] ?? sampleNotes[jar] ?? ''}
                          placeholder="记下轮廓、纵沟或表面特征"
                          onChange={(e) => setSampleNotes((old) => ({ ...old, [jar]: e.target.value }))}
                        />
                      </label>
                    )}
                    {lens === 'grain' ? (
                      survey.jars.includes(jar) ? (
                        <Button
                          icon="save"
                          disabled={survey.samples.includes(jar)}
                          onClick={() => void act({ kind: 'sample', index: jar, detail: sampleNotes[jar] })}
                        >
                          {survey.samples.includes(jar) ? '已记录样品观察' : '记录样品观察'}
                        </Button>
                      ) : (
                        <Button
                          icon="pin"
                          onClick={() => {
                            setRestore(0)
                            go('field')
                          }}
                        >
                          回到现场登记这只罐
                        </Button>
                      )
                    ) : (
                      <Button icon="target" onClick={() => setLens(lens === 'jar' ? 'grain' : 'jar')}>
                        {lens === 'jar' ? '放大一粒谷物' : '查看当前陶罐'}
                      </Button>
                    )}
                    <button className="dz-text" onClick={() => go('archive')}>
                      打开调查案卷 <Icon name="chevron" size={15} />
                    </button>
                  </section>
                  {lens === 'grain' ? (
                    <GrainReference />
                  ) : (
                    <section className="dz-note">
                      <h3>{lens === 'jar' ? '陶罐出土时是什么样的？' : '哪些位置有图可查？'}</h3>
                      <p>
                        {lens === 'jar'
                          ? catalog.fieldAccount + ' 眼前这只罐的破口是教学复原。要把某种谷物归到某一只出土陶罐，还需把罐号与采样记录一一对上。'
                          : '发掘图上，1 至 15 号标出遗物的位置，16 至 20 号标出柱洞。把罐的位置放回图中，就能比较它与房屋边缘和其他遗物的距离。六个教学观察点与出土盛粮器的对应关系仍待核对。'}
                      </p>
                    </section>
                  )}
                </aside>
              </div>
            </>
          )}
          {page === 'archive' && (
            <>
              <div className="dz-heading">
                <div>
                  <div className="eyebrow">{label}　/　调查案卷</div>
                  <h1>这间屋子曾用来做什么？</h1>
                </div>
                <Button kind="secondary" icon="book" onClick={() => setDialog('sources')}>
                  研究出处
                </Button>
              </div>
              <div className="dz-report">
                <section>
                  <h2>我的证据</h2>
                  <dl>
                    <dt>房址边界</dt>
                    <dd>
                      {survey.margins.length} / 4 处已标记。其中 {survey.planMargins?.length ?? 0}{' '}
                      处已对照发掘图。
                    </dd>
                    <dt>已登记陶罐</dt>
                    <dd>
                      {survey.jars
                        .map(
                          (i) =>
                            catalog.jars[i].label +
                            (survey.jarMarks?.[i]
                              ? '（图上 ' + survey.jarMarks[i] + ' 号教学点）'
                              : '（旧版教学布置）'),
                        )
                        .join('、') || '尚无现场登记'}
                    </dd>
                    <dt>样品观察</dt>
                    <dd>
                      {survey.samples.length
                        ? survey.samples.map((i) => (
                            <div key={i}>
                              {catalog.jars[i].label} · {survey.sampleNotes?.[i] || '谷粒形态练习'}
                            </div>
                          ))
                        : '尚无样品观察'}
                    </dd>
                    <dt>文献依据</dt>
                    <dd>{catalog.evidence}</dd>
                  </dl>
                  <div className="dialog-actions">
                    <Button kind="secondary" onClick={() => go('field')}>
                      回看房址
                    </Button>
                    <Button kind="quiet" onClick={observeJar}>
                      继续观察样品
                    </Button>
                  </div>
                </section>
                <section>
                  <h2>解释房址用途</h2>
                  <p>先写下你在什么位置看到了什么，再写这条观察能支持哪种解释。从一只罐推到整间房，还需要考虑同屋的其他器物。</p>
                  {(
                    [
                      ['storage', '房内存在储粮活动'],
                      ['granary', '整间房是专用粮仓'],
                      ['insufficient', '本次观察仍不足，暂缓判断'],
                    ] as const
                  ).map(([key, text]) => (
                    <label key={key} className="dz-answer">
                      <input
                        type="radio"
                        name="conclusion"
                        checked={answer === key}
                        onChange={() => {
                          localEdit.current = true
                          setAnswer(key)
                          setFeedback('')
                        }}
                      />
                      {text}
                    </label>
                  ))}
                  <label className="dz-select">
                    判断依据
                    <textarea
                      maxLength={600}
                      value={note}
                      onChange={(e) => {
                        localEdit.current = true
                        setNote(e.target.value)
                      }}
                      placeholder="哪些记录支持你的解释？还需要什么材料？"
                    />
                  </label>
                  <Button
                    icon="save"
                    disabled={!answer}
                    onClick={async () => {
                      if (answer === 'granary') {
                        setFeedback(
                          '六罐能提示储粮。要把整个房间定为专用粮仓，还需对照其他遗物、设施和邻近房址的用途。',
                        )
                        return
                      }
                      if (
                        !survey.samples.length ||
                        (answer === 'storage' && (survey.margins.length < 4 || survey.jars.length < 2))
                      ) {
                        setFeedback(
                          answer === 'storage'
                            ? '请记录四处边界、至少两只陶罐和一次样品观察，再提交这项判断。'
                            : '先留下一次样品观察，再签署自己的判断。',
                        )
                        return
                      }
                      const saved = await act({
                        kind: 'conclude',
                        answer: answer === 'storage' ? 'storage' : 'insufficient',
                        note,
                      })
                      if (saved) {
                        localEdit.current = false
                        setFeedback('本次判断和依据已保存。')
                      }
                    }}
                  >
                    保存调查结论
                  </Button>
                  <p role="status" className="dz-feedback">
                    {feedback ||
                      (survey.conclusion
                        ? '案卷已保存 · ' +
                          (survey.conclusion === 'storage' ? '房内存在储粮活动' : '暂缓判断')
                        : '')}
                  </p>
                </section>
              </div>
            </>
          )}
        </main>
      )}
      {dialog && (
        <Modal
          wide
          title={dialog === 'sources' ? '大嘴子遗址资料与教学复原' : '大嘴子房址调查手册'}
          onClose={() => setDialog(null)}
        >
          {dialog === 'sources' ? (
            <Sources />
          ) : (
            <div className="dz-sources">
              <h3>登记房址与容器</h3>
              <p>进入房址，标记地面四处边界和感兴趣的陶罐。拉动滑杆可以检查推测的建筑结构。</p>
              <h3>观察谷物，写下解释</h3>
              <p>
                从罐口进入谷粒放大视图，记录观察，再到案卷评估储粮证据。拖动或用方向键环绕，点选观察台后可用滚轮缩放。
              </p>
            </div>
          )}
        </Modal>
      )}
    </CaseLayout>
  )
}
