import { useState } from 'react'
import { Icon } from '../icons'
import { assetRoot, cargoFinds, dating, findFor, sourceFor, stages, type Find } from './catalog'
import { correctCargo, correctDates, onCrack, type Act, type Hold, type Survey } from './journal'
import { FindArt } from './Field'
import { SectionStudy } from './SectionStudy'
import type { Point } from './sediment'

export const studies = { time: '疑物断代', cargo: '配货复原', ct: '凝结物透视' } as const
export type Study = keyof typeof studies
type Props = { state: Survey; act: Act }
function Source({ id }: { id: string }) {
  const source = sourceFor(id)
  return (
    <a className="nh-source" href={source.url} target="_blank" rel="noreferrer">
      {source.title} ↗
    </a>
  )
}
function Timeline({ state, act }: Props) {
  const [id, setId] = useState<string>(
    () =>
      dating.find((d) => state.records.includes(d.find) && state.dates[d.find] !== d.stage)?.find ??
      'pin',
  )
  const find = findFor(id)!,
    entry = dating.find((d) => d.find === id)!,
    recorded = state.records.includes(id),
    choice = state.dates[id]
  return (
    <section className="nh-two">
      <div className="nh-panel">
        <h2>这件发现何时来到这里？</h2>
        <p>选一件已登记的遗物，查看出土环境和档案，再把它放到对应的阶段。</p>
        <div className="nh-evidence-row">
          {dating.map((d) => {
            const f = findFor(d.find)!
            return (
              <button key={f.id} aria-pressed={id === f.id} onClick={() => setId(f.id)}>
                <FindArt find={f} />
                <b>{f.title}</b>
                <small>{state.records.includes(f.id) ? f.code : '待原位登记'}</small>
              </button>
            )
          })}
        </div>
        <div className="nh-stage-list" aria-label="形成阶段">
          {stages.map((stage) => (
            <button
              key={stage.id}
              disabled={!recorded}
              aria-pressed={choice === stage.id}
              onClick={() => void act({ type: 'date', find: id, stage: stage.id })}
            >
              <i />
              <b>{stage.title}</b>
              <small>{stage.detail}</small>
            </button>
          ))}
        </div>
        <p className="nh-feedback" role="status">
          {!recorded
            ? '这件遗物还缺原位手记。'
            : !choice
              ? '等待你的判断。'
              : choice === entry.stage
                ? entry.note
                : '这个判断与记录有出入。展开右侧资料，看看它是在什么环境中被发现的。'}
        </p>
      </div>
      <div className="nh-column">
        <aside className="nh-panel nh-paper">
          <span className="nh-overline">证据对读</span>
          <h2>{find.title}</h2>
          {recorded ? (
            <>
              <h3>原位手记 · {find.code}</h3>
              <p>{find.observation}</p>
              <details key={id}>
                <summary>翻开研究资料</summary>
                <p>{entry.note}</p>
                <Source id={find.source} />
              </details>
            </>
          ) : (
            <p>先到现场清出这件遗物，登记它与周围泥层或船板的关系。</p>
          )}
          <a className="nh-text-link" href={'#field/' + id}>
            {recorded ? '回看原位' : '前往清理'} <Icon name="arrow" size={16} />
          </a>
        </aside>
        <SectionStudy />
      </div>
    </section>
  )
}
function Cargo({ state, act }: Props) {
  const [selected, setSelected] = useState<string | null>(null),
    [over, setOver] = useState<Hold | null>(null)
  const chosen = selected && findFor(selected)
  const allPlaced = cargoFinds.every((f) => state.placements[f.id])
  const wrong = cargoFinds.filter((f) => state.placements[f.id] !== f.station)
  function place(id: string | null, hold: Hold | null) {
    if (!id || !state.records.includes(id)) return
    void act({ type: 'place', find: id, hold })
    setSelected(null)
    setOver(null)
  }
  function item(f: Find) {
    return (
      <button
        key={f.id}
        className="nh-cargo-item"
        draggable
        aria-pressed={selected === f.id}
        aria-label={'选择 ' + f.code + ' ' + f.title}
        onDragStart={(e) => {
          setSelected(f.id)
          e.dataTransfer.setData('text/plain', f.id)
          e.dataTransfer.effectAllowed = 'move'
        }}
        onDragEnd={() => setOver(null)}
        onClick={() => setSelected(f.id)}
      >
        <FindArt find={f} />
        <span>
          <b>{f.code}</b> {f.title}
        </span>
      </button>
    )
  }
  return (
    <section className="nh-two">
      <div className="nh-panel">
        <h2>复原两舱的装货图</h2>
        <p>把登记过的货组拖到原来的船舱。也可以先点货组，再点“放入此舱”。</p>
        <div className="nh-tray" aria-label="待归舱托盘">
          {cargoFinds
            .filter((f) => !state.placements[f.id])
            .map((f) =>
              state.records.includes(f.id) ? (
                item(f)
              ) : (
                <a key={f.id} className="nh-missing" href={'#field/' + f.id}>
                  <b>{f.code}</b>
                  <span>{f.lead}</span>
                  <small>去现场登记 ↗</small>
                </a>
              ),
            )}
          {allPlaced && <span className="nh-tray-empty">四组船货均已放入舱图，可再次移动。</span>}
        </div>
        <div className="nh-holds">
          {(['c8', 'c11'] as const).map((hold) => (
            <section
              key={hold}
              aria-label={hold === 'c8' ? '第 8 舱配货区' : '第 11 舱配货区'}
              className={'nh-hold' + (over === hold ? ' over' : '')}
              onDragOver={(e) => {
                e.preventDefault()
                setOver(hold)
              }}
              onDragLeave={(e) => {
                if (!(e.relatedTarget instanceof Node) || !e.currentTarget.contains(e.relatedTarget))
                  setOver(null)
              }}
              onDrop={(e) => {
                e.preventDefault()
                place(e.dataTransfer.getData('text/plain'), hold)
              }}
            >
              <h3>{hold === 'c8' ? '第 8 舱' : '第 11 舱'}</h3>
              <div>{cargoFinds.filter((f) => state.placements[f.id] === hold).map(item)}</div>
              <button
                className="nh-small"
                disabled={!selected}
                aria-label={hold === 'c8' ? '放入第 8 舱' : '放入第 11 舱'}
                onClick={() => place(selected, hold)}
              >
                放入此舱
              </button>
            </section>
          ))}
        </div>
        <div className="nh-actions">
          <button
            className="nh-primary"
            disabled={!allPlaced || state.cargoChecked}
            onClick={() => void act({ type: 'checkCargo' })}
          >
            <Icon name="check" size={16} />
            核对配货图
          </button>
          {selected && state.placements[selected] && (
            <button className="nh-small" onClick={() => place(selected, null)}>
              移回托盘
            </button>
          )}
        </div>
        <p role="status" className="nh-feedback">
          {state.cargoChecked
            ? correctCargo(state)
              ? '舱图与四项原位记录相符，已收入案卷。'
              : wrong.map((f) => f.code).join('、') + ' 的舱位与登记不符，可选中后重新放置。'
            : chosen
              ? '已拿起 ' + chosen.code + ' ' + chosen.title + '，请选择舱位。'
              : '核对范围为研究中比较的同一揭露层面。'}
        </p>
      </div>
      <aside className="nh-panel nh-paper">
        <span className="nh-overline">工作底稿</span>
        <h2>装载记录</h2>
        <p>先把每组船货归回原舱。第 8 舱与第 11 舱的器形组合有什么区别？</p>
        {cargoFinds.map((f) => (
          <details key={f.id}>
            <summary>
              {f.code} · {state.records.includes(f.id) ? f.title : '待登记'}
            </summary>
            {state.records.includes(f.id) ? (
              <p>{f.observation}</p>
            ) : (
              <a href={'#field/' + f.id}>去观察露头 ↗</a>
            )}
          </details>
        ))}
        <p className="nh-fine">卡片表示一组教学观察。同舱内的排列次序和件数均不计入核对。</p>
        <Source id="cargo" />
      </aside>
    </section>
  )
}
function Tomography({ state, act }: Props) {
  const [mode, setMode] = useState<'sample' | 'ct'>(state.mark ? 'ct' : 'sample')
  const [point, setPoint] = useState<Point | null>(state.mark),
    [hint, setHint] = useState('')
  const scan = mode === 'ct'
  function aim(p: Point) {
    setPoint(p)
    setHint('')
  }
  function save() {
    if (!point) return
    if (onCrack(point)) {
      void act({ type: 'mark', point })
      setHint('')
    } else setHint('标点离界面裂隙还有一段距离。观察左下纵切面，沿橙色箭头找到瓷胎和结壳之间的暗缝。')
  }
  return (
    <section className="nh-two">
      <div className="nh-panel nh-imaging">
        <div className="nh-row">
          <h2>凝结物观察台</h2>
          <div className="nh-switch">
            {(['sample', 'ct'] as const).map((m) => (
              <button
                key={m}
                aria-pressed={mode === m}
                onClick={() => {
                  setMode(m)
                  setHint('')
                }}
              >
                {m === 'sample' ? '样品实物' : 'CT 切面'}
              </button>
            ))}
          </div>
        </div>
        <div className={'nh-plate' + (scan ? ' scan' : '')}>
          {scan ? (
            <button
              className="nh-scan-target"
              aria-label="在 CT 切面标点，方向键移动，回车核对"
              onClick={(e) => {
                if (!e.detail) return
                const r = e.currentTarget.getBoundingClientRect()
                aim({ x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height })
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault()
                  save()
                  return
                }
                if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) return
                e.preventDefault()
                const p = point ?? { x: 0.24, y: 0.8 },
                  step = e.shiftKey ? 0.075 : 0.013
                aim({
                  x: Math.min(
                    1,
                    Math.max(
                      0,
                      p.x + (e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0),
                    ),
                  ),
                  y: Math.min(
                    1,
                    Math.max(0, p.y + (e.key === 'ArrowUp' ? -step : e.key === 'ArrowDown' ? step : 0)),
                  ),
                })
              }}
            >
              <img
                src={assetRoot + 'ct.webp'}
                alt="研究图 4，横切面、两幅纵切面和三维重建。左下纵切面显示瓷胎与凝结物交界。"
              />
              {point && (
                <i
                  className="nh-reticle"
                  style={{ left: point.x * 100 + '%', top: point.y * 100 + '%' }}
                />
              )}
            </button>
          ) : (
            <img
              src={assetRoot + 'sample.webp'}
              alt="研究图 3，结壳包覆的陶瓷样品。原图标有五处取样点和厘米尺。"
            />
          )}
        </div>
        <div className="nh-plate-caption">
          <span>{scan ? '图 4 · 显微 CT' : '图 3 · 凝结物与瓷胎实物'}</span>
          <span>Wang 等 · CC BY 4.0</span>
        </div>
      </div>
      <aside className="nh-panel nh-paper">
        <span className="nh-overline">已发表研究样品</span>
        <h2>壳下有什么？</h2>
        <p>
          先看实物照上的结壳，再切到
          CT。左下纵切面里有一条沿瓷胎和结壳交界延伸的暗缝。把标点落在橙色箭头所指的裂隙上。
        </p>
        {scan ? (
          <>
            <button className="nh-primary" disabled={!point} onClick={save}>
              <Icon name="target" size={16} />
              保存裂隙标点
            </button>
            <p className="nh-fine">键盘可在图上用方向键移动标点，按回车核对。</p>
          </>
        ) : (
          <button className="nh-primary" onClick={() => setMode('ct')}>
            查看 CT 切面 <Icon name="arrow" size={16} />
          </button>
        )}
        <p role="status" className="nh-feedback">
          {hint ||
            (state.mark ? '已将界面裂隙的图上位置收入案卷。' : '研究样品可随时查阅，标点单独收入案卷。')}
        </p>
        <Source id="imaging" />
      </aside>
    </section>
  )
}
export function Workbench({ study, ...props }: Props & { study: Study }) {
  const { state } = props
  const checked = {
    time: correctDates(state),
    cargo: state.cargoChecked && correctCargo(state),
    ct: !!state.mark,
  }
  return (
    <main className="wrap nh-main">
      <header className="nh-heading">
        <div>
          <p className="nh-overline">南海Ⅰ号 / 证据研究</p>
          <h1>沉船研究台</h1>
        </div>
        <a className="nh-text-link" href="#archive">
          查看案卷 <Icon name="arrow" size={16} />
        </a>
      </header>
      <nav className="nh-tabs" aria-label="研究项目">
        {(Object.keys(studies) as Study[]).map((k) => (
          <a key={k} aria-current={study === k ? 'page' : undefined} href={'#lab/' + k}>
            {studies[k]}
            {checked[k] && <Icon name="check" size={14} />}
          </a>
        ))}
      </nav>
      {study === 'time' ? (
        <Timeline {...props} />
      ) : study === 'cargo' ? (
        <Cargo {...props} />
      ) : (
        <Tomography {...props} />
      )}
    </main>
  )
}
