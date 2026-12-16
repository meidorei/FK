import { useEffect, useRef, useState } from 'react'
import { CaseLayout } from '../CaseLayout'
import { caseCards, useCaseLabel } from '../caseCatalog'
import { CaseOverview, OverviewPlate } from '../CaseOverview'
import { Button, Modal } from '../ui'
import { Icon } from '../icons'
import { Exhibit } from './Exhibit'
import { PlanSheet, SectionProfile } from './PlanSheet'
import { plan, sitePoint } from './plan'
import { catalog, notebook, readSurvey, saveObservation, type Observation, type Survey } from './record'
import { NotebookStatus, withNotebook, type Session } from '../NotebookStatus'
import { Settlement } from './Settlement'
import { siteRoute } from './siteRoutes'
import { SpecimenLab } from './SpecimenLab'
import { EvidenceLog, PreviousNotes } from './EvidenceLog'
import { RoomViews } from './RoomViews'
import { SiteSurvey, DigNotes } from './SiteSurvey'
import { atlas, byId } from './landscape'
import { emptyDig } from './digRecord'
import { FirstSurveyGuide, firstSurveyKey } from './FirstSurveyGuide'
import { EvidenceQuestion } from '../EvidenceQuestion'
import { useNoteDrafts } from './useNoteDrafts'
import './dazuizi.css'

function Sources() {
  return (
    <div className="dz-sources">
      <p>1987 年的发掘由大连市文物考古研究所整理成书。模型参照书中的发掘图定位，图版可在韩国东北亚历史财团的在线图录查阅。1992 年的第二次发掘另有发表记录。</p>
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
  const total = catalog.settlement.excavations[1]
  return (
    <section className="case-reading" aria-label="大嘴子遗址与房内遗物">
      <div>
        <h2>海湾边的青铜时代聚落</h2>
        <p>
          大嘴子遗址坐落在伸向大连湾的台地上。1987 年和 1992 年的两次发掘共发现 {total.houses} 座房址、
          {total.pits} 个灰坑和 {total.walls} 道石墙。
          有的房子盖在旧房之上。聚落里还留下了给渔网配重的陶坠和研磨颜料的石砚，可以从不同房址追查这些活动。
        </p>
      </div>
      <div>
        <h2>六罐谷物出土的那间房</h2>
        <p>
          F3 是这座房址的发掘编号。它的地面浅浅挖入地下，留下一个长 {plan.longAxisM.toFixed(2)} 米、宽{' '}
          {plan.shortAxisM.toFixed(2)} 米的椭圆形坑。 今天量到的残深只有 {Math.round(plan.depthM * 100)}{' '}
          厘米，房内还留下五个柱洞。
        </p>
        <p>
          发掘时，六只陶罐里还装着炭化谷物，其中有稻米。屋内也出土了陶壶和磨石。要理解人们在这里做过什么，既要看罐里装了什么，也要看罐旁边还放着什么。
        </p>
        <button className="dz-text" onClick={open}>
          阅读遗址档案 <Icon name="chevron" size={14} />
        </button>
      </div>
    </section>
  )
}
function Overview({ open }: { open: () => void }) {
  const card = caseCards.dazuizi
  const excavation = catalog.settlement.excavations[0]
  return (
    <CaseOverview
      id="dazuizi"
      title={card.headline}
      context={card.context}
      icon="trowel"
      href={card.introTarget}
      introduction={
        <>
          <h2>破罐里的谷物</h2>
          <p>{catalog.evidence}{catalog.fieldAccount}</p>
          <h2>一间房子有几种用途？</h2>
          <p>
            从遗址全景找到 F3，沿着陶片断面清土，在移动破罐前记下它的位置。再把谷粒带到文物台观察。
            如果要判断这间房是否专门用来储粮，你还想看看屋里的哪些地方？
          </p>
        </>
      }
      gallery={
        <OverviewPlate
          heading="遗址分布图"
          src={card.cover}
          alt={card.alt}
          note="图中的 F 代表房址。留意几处轮廓相交的地方，回到现场看看哪一座房子打破了另一座的边界。房址轮廓经过简化，木构和罐内谷粒为教学复原。"
          credit={card.caption}
          source={{ url: atlas.map, title: '查看原始分布图' }}
        />
      }
      facts={[
        ['遗址位置', catalog.place],
        ['1987 年发掘', excavation.houses + ' 座房址'],
        ['F3 遗物', plan.finds.length + ' 处'],
        ['F3 柱洞', plan.postholes.length + ' 个'],
      ]}
    >
      <Background open={open} />
    </CaseOverview>
  )
}

function readRoute() {
  return siteRoute(location.hash)
}
export default withNotebook(notebook, Dazuizi)
function Dazuizi(session: Session) {
  const label = useCaseLabel('dazuizi')
  const [{ page, place, panel, arg, collection, study, redirect }, setRoute] = useState(readRoute),
    [survey, setSurvey] = useState<Survey>()
  const [dialog, setDialog] = useState<'manual' | 'sources' | null>(null),
    [error, setError] = useState('')
  const [jar, setJar] = useState(0),
    [restore, setRestore] = useState(68)
  const [practice, setPractice] = useState(false)
  const noteDrafts = useNoteDrafts()
  const [firstSurvey, setFirstSurvey] = useState(() => {
    try { return notebook.session.getItem(firstSurveyKey) === 'active' } catch { return false }
  })
  function toggleFirstSurvey(enabled: boolean) {
    setFirstSurvey(enabled)
    try {
      if (enabled) notebook.session.setItem(firstSurveyKey, 'active')
      else notebook.session.removeItem(firstSurveyKey)
    } catch { /* The route stays available in memory. */ }
  }
  const [answer, setAnswer] = useState(''),
    [note, setNote] = useState(''),
    [feedback, setFeedback] = useState('')
  const detailed = page === 'settlement' && place === 'F3' && (panel === 'plan' || panel === 'structure')
  const showPlan = panel === 'plan'
  const [selectedMark, setSelectedMark] = useState(1)
  const setShowPlan = (plan: boolean) => {
    location.hash = 'settlement/F3/' + (plan ? 'plan' : 'structure')
  }
  useEffect(() => {
    if (redirect) history.replaceState(history.state, '', redirect)
  }, [redirect])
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
        .catch(() => {
          if (live.current) setError('本机案卷读取失败，请检查浏览器的存储设置。')
        })
    const nav = () => {
      setRoute(readRoute())
      setFeedback('')
      window.scrollTo(0, 0)
    }
    void sync()
    window.addEventListener('hashchange', nav)
    if (!session.temporary) window.addEventListener('storage', sync)
    if (!session.temporary && 'BroadcastChannel' in window) {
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
    } catch {
      if (live.current) setError('本次记录未能写入，请检查浏览器存储后重试。')
      return undefined
    }
  }
  function observeJar(index = jar) {
    location.hash = 'lab/F3/grain/' + (index + 1)
  }
  const fieldSurvey = page === 'home' || (page === 'settlement' && !detailed && !study)
  const overview = fieldSurvey && (page === 'home' || !place || place === 'II')
  const guide = survey && (
    <FirstSurveyGuide
      book={survey.dig ?? emptyDig}
      active={firstSurvey}
      onActive={toggleFirstSurvey}
      view={overview ? 'overview'
        : page === 'archive' ? 'archive'
        : page === 'lab' && place === 'F3' && panel === 'grain' ? 'lab'
        : fieldSurvey && place === 'F3' && panel !== 'building' ? 'field' : 'other'}
    />
  )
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
      <NotebookStatus session={session} error={error} ready={!!survey} />
      {!survey ? (
        !error && <main className="wrap loading">正在调取大嘴子调查记录…</main>
      ) : page === 'intro' ? (
        <Overview open={() => setDialog('sources')} />
      ) : (
        <main className="dz-main wrap">
          {fieldSurvey && (
            <SiteSurvey
              guide={guide}
              noteDrafts={noteDrafts}
              requested={place ? byId.get(place) : undefined}
              initialClue={panel}
              buildingClue={panel === 'building' ? arg : undefined}
              areaView={page === 'home' ? place : place === 'II' ? panel : undefined}
              area={place === 'II' ? 2 : 1}
              survey={survey}
              save={act}
              sources={() => setDialog('sources')}
            />
          )}
          {(detailed || study) && guide}
          {page === 'settlement' && study && <Settlement study={study} survey={survey} save={act} />}
          {page === 'lab' && (
            <SpecimenLab
              guide={guide}
              id={place && panel ? place + '/' + panel : undefined}
              container={arg}
              collection={collection}
              survey={survey}
              save={act}
            />
          )}
          {detailed && (
            <>
              <nav className="site-context-return" aria-label="房址所在位置">
                <a href="#home">遗址全景</a> / <a href="#settlement/F3">F3 原位清理</a> /{' '}
                <span>{showPlan ? '实测图' : '建筑复原'}</span>
              </nav>
              <div className="dz-heading">
                <div>
                  <div className="eyebrow">{label}　/　空间调查</div>
                  <h1>F3 实测与复原</h1>
                </div>
                <div className="dz-field-actions">
                  <Button kind="secondary" icon="book" onClick={() => setDialog('sources')}>
                    遗址资料
                  </Button>
                </div>
              </div>
              <RoomViews
                active={showPlan ? 'plan' : 'structure'}
                onPlan={() => setSelectedMark(catalog.jars[jar].planMark)}
              />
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
                            setPractice(true)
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
                        平面图是从上往下看。沿虚线 A—A′ 竖直切过房址，再从侧面看，就得到下方的剖面。 找到东侧
                        19 号柱洞，同一处在平面上是个圈，在剖面上却能看到洞底低于房内地面。房址长轴走向
                        {plan.direction}。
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
                      survey={practice ? survey : undefined}
                      selectJar={setJar}
                      openJar={(i) => {
                        setJar(i)
                        observeJar(i)
                      }}
                      markMargin={
                        practice ? (i, turn) => void act({ kind: 'margin', index: i, turn }) : undefined
                      }
                    />
                    {restoration}
                    <div className="dz-plate-caption">
                      拉动滑杆，镜头随木架升起而降低。复位视角后，滑杆尽头的观察高度距坑边地面约 1.60 米。
                    </div>
                  </section>
                  <aside className="dz-side">
                    <section className="dz-note">
                      <h2>五个柱洞能告诉我们什么？</h2>
                      <p>
                        发掘图记录了五处柱洞。拉动滑杆，从地面的柱脚看到上方木架，找出每根柱子与柱洞的对应位置。
                      </p>
                      <p>
                        发掘队员描述，当地有由木椽承托草泥屋顶的房屋。F3
                        的柱高、梁架和屋顶外形是根据遗迹提出的教学推测。
                      </p>
                    </section>
                    <details
                      className="f3-practice"
                      open={practice}
                      onToggle={(e) => {
                        const opened = e.currentTarget.open
                        if (opened !== practice) {
                          setPractice(opened)
                          if (opened) setRestore(0)
                        }
                      }}
                    >
                      <summary>图版练习 · 对照边界与陶罐</summary>
                      <p>
                        沿深浅土交界点选四段边缘。选择教学罐登记图号，点罐身可近看。当前陶罐对应的练习位置为图上{' '}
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
                      <button className="dz-text" onClick={() => observeJar()}>
                        靠近观察这只罐 <Icon name="chevron" size={15} />
                      </button>
                    </details>
                  </aside>
                </div>
              )}
              <Background open={() => setDialog('sources')} />
              {survey.samples.length > 0 && (
                <details className="f3-interpretation">
                  <summary>回顾这组图版练习的判断</summary>{' '}
                  <section>
                    <h2>解释 F3 的用途</h2>
                    <p>
                      先写下你在什么位置看到了什么，再写这条观察能支持哪种解释。从一只罐推到整间房，还需要考虑同屋的其他器物。
                    </p>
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
                </details>
              )}
            </>
          )}
          {page === 'archive' && (
            <section className="survey-archive">
              <div className="dz-heading">
                <div>
                  <div className="eyebrow">{label}　/　调查案卷</div>
                  <h1>大嘴子调查案卷</h1>
                </div>
                <Button kind="secondary" icon="book" onClick={() => setDialog('sources')}>
                  研究出处
                </Button>
              </div>
              {guide}
              {survey.dig?.hypotheses.F3?.citations.includes('F3/grain') && (
                <EvidenceQuestion
                  question="F3 的破罐里发现了炭化谷物，能据此认定它是专用粮仓吗？"
                  options={[
                    {
                      label: '能。屋内有谷物，就可以排除其他用途。',
                      reason: '居住或加工食物的房屋里也可能存放谷物。还要找其他活动的痕迹，并和邻屋比较。',
                    },
                    {
                      label: '可以推测存放过谷物，还需比较灶具等活动痕迹。',
                      correct: true,
                      reason: '容器里的谷物支持储存的推测。“专用”还要排除其他用途。入卷保留你的判断，发现新证据后仍可修订。',
                    },
                    {
                      label: '先按六只教学罐的位置，把每种谷物分到各罐。',
                      reason: '教学摆位只用于练习。要将某种谷物对应到某一只罐，必须有能追到该罐的样品记录。',
                    },
                  ]}
                />
              )}
              <EvidenceLog survey={survey} />
              {!!survey.dig?.discoveries.length && <DigNotes
                key={place === 'F3' ? 'F3' : 'archive'}
                book={survey.dig} save={act}
                noteDrafts={noteDrafts}
                initialScope={place === 'F3' || (firstSurvey && survey.dig.discoveries.includes('F3/grain')) ? 'F3' : undefined}
                focusTarget={place === 'F3' && (panel === 'entry' || panel === 'write') ? panel : undefined}
              />}
              <PreviousNotes survey={survey} focusStudy={place === 'study' ? panel : undefined} />
            </section>
          )}
        </main>
      )}
      {dialog && (
        <Modal
          wide
          title={dialog === 'sources' ? '大嘴子遗址资料与教学复原' : '大嘴子聚落调查手册'}
          onClose={() => setDialog(null)}
        >
          {dialog === 'sources' ? (
            <Sources />
          ) : (
            <div className="dz-sources">
              <h3>在鸟瞰中选点</h3>
              <p>
                点地表痕迹或地点索引进入现场。拖动旋转，滚轮或双指缩放，按住 Shift
                拖动平移。两片发掘区可以分别查看。
              </p>
              <h3>清土与原位记录</h3>
              <p>
                按住土面沿痕迹轻刷，或选择线索后按空格逐笔清理。痕迹清楚后可以登记、查出处，在调查手记里引用发现并修订判断。遇到叠压，先登记上层边界再向下清理。
              </p>
              <h3>从现场到文物台</h3>
              <p>
                登记可移动的文物后，点「拿到文物台观察」。转动模型、翻面或与另一件按相同比例对照。先描述能看见的形状，再展开出土记载检查解释。参考标本可以随时查阅。
              </p>
              <h3>写下判断，再回现场</h3>
              <p>
                调查案卷汇集自己的原位发现与器物观察。选好解释范围，勾选证据并写下用途推测。换范围时各自保留草稿，点「保存用途推测」才入卷。
                在 F3 实测图上，点菱形、圆圈或旁边的编号都能查到对应位置。
              </p>
              <h3>对读四项聚落专题</h3>
              <p>
                从「遗址全景」点「聚落专题」，比较房址叠压、渔获、石墙和邻址。引用两项已归档的记录就能写聚落小结，也可选用已保存的 F3 谷粒观察。
              </p>
            </div>
          )}
        </Modal>
      )}
    </CaseLayout>
  )
}
