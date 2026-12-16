import { useId, useRef, type ReactNode } from 'react'
import { Icon } from '../icons'
import { degrees, type DiveLog } from './dive'
import { bearingOf, lineLength } from './baseline'
import { readingFor, taskComplete, tasks, type TaskId, type Work } from './fieldwork'
import { notebook } from './journal'

const choiceKey = 'tanfang-nanhai-slate-choice'
type Selection = { task: TaskId | null; resume: TaskId | null }
export function readChoice(): Selection {
  try {
    const saved = JSON.parse(notebook.session.getItem(choiceKey) ?? '{}')
    const task = tasks.find((t) => t.id === saved?.task)?.id ?? null
    const resume = task ? tasks.find((t) => t.id === saved?.resume)?.id ?? null : null
    return { task, resume }
  } catch {
    return { task: null, resume: null }
  }
}
export function saveChoice(selection: Selection) {
  try {
    notebook.session.setItem(choiceKey, JSON.stringify(selection))
  } catch {
    /* The slate also works in memory. */
  }
}

const phases: Record<TaskId, string> = {
  base: '下潜布线',
  finds: '瓷片调查',
  original: '瓷片调查',
  section: '清理取样',
  samples: '清理取样',
  measure: '清理取样',
  recover: '托取返航',
  wood: '托取返航',
  basket: '托取返航',
  steel: '选做观察',
}

const taskBriefs: Record<TaskId, string> = {
  base: '在绳脚固定零端，向北放出四米黄尺。',
  wood: '回程在黄尺东侧给断木搭尺，量垂距。',
  steel: '侧照左舷船板，标出钢钎入木的位置。',
  finds: '量瓷沿，再标出散片，两处都要登记。',
  original: '摆好方格框和比例尺，拍照或画草图。',
  section: '轻拨浮泥，描出层界，再复拍或补画。',
  samples: '在层内取泥，核对管签并标出取样孔。',
  measure: '从四米端重新量到同一处瓷沿断口。',
  recover: '对照原状，连盘托起散片并单独装签。',
  basket: '送样管和容器入篮，收篮后写交接手记。',
}

export function taskEvidence(id: TaskId, w: Work, old: DiveLog): string {
  const r = (site: 'timber' | 'rim') => {
    const m = readingFor(w, old, site)
    return m
      ? '零点起 ' + m.chainage.toFixed(1) + ' m，' + m.side + '侧垂距 ' + m.offset.toFixed(1) + ' m。'
      : ''
  }
  switch (id) {
    case 'base':
      if (w.relaying)
        return w.relaying === 'zero' ? '原测点已保留，等待重新系住零端。' : '已重新系住原零端，四米端待固定。'
      if (w.baseline)
        return w.baseline.b
          ? (w.baseline.refitted
              ? '已沿原测点重新布线'
              : w.baseline.inherited
                ? '沿用早期基线'
                : '两端已固定') +
              '，长 ' +
              lineLength.toFixed(2) +
              ' m，方位 ' +
              degrees(bearingOf(w.baseline.a, w.baseline.b)) +
              '°。'
          : '零端已固定。尺盘可以继续向北放线。'
      break
    case 'wood':
      if (r('timber')) return r('timber')
      if (w.tape?.site === 'timber') return '尺端已搭在断木上，等候垂距读数。'
      break
    case 'steel':
      if (w.pin) return '侧光确认的入木点已标在测绘图上。'
      break
    case 'finds':
      if (r('rim') || w.loose)
        return (r('rim') || '瓷沿断口等候量测。') + (w.loose ? '散片原位已登记。' : '散片仍待登记。')
      break
    case 'original':
      if (w.records.before)
        return '已收录清理前的' + (w.records.before.method === 'photo' ? '现场照片。' : '方格草图。')
      if (w.frame) return w.scale ? '框和比例尺已放好，等候原状记录。' : '方格框已落位，比例尺待放。'
      break
    case 'section':
      if (w.records.after)
        return w.evidence + '。已收录清理后的' + (w.records.after.method === 'photo' ? '照片。' : '草图。')
      if (w.cells.length)
        return (
          '已清理 ' +
          w.cells.length +
          ' 格。' +
          (w.evidence || (w.stopped ? '已停手保留泥壁。' : '北侧仍留有原状泥壁。'))
        )
      break
    case 'samples':
      if (w.tubes.length)
        return w.tubes
          .map(
            (t, i) =>
              '第 ' +
              (i + 1) +
              ' 管 · ' +
              (t.label || t.layer + '，待核签') +
              '，距壁顶 ' +
              t.depth.toFixed(1) +
              ' cm。',
          )
          .join(' ')
      break
    case 'measure':
      if (w.repeats.length) {
        const last = w.repeats[w.repeats.length - 1]
        return '已复测 ' + w.repeats.length + ' 次，最近一次与初测相差 ' + last.delta.toFixed(2) + ' m。'
      }
      if (w.atB) return '已核对四米端，等候复测读数。'
      break
    case 'recover':
      if (w.checked)
        return {
          bed: '已核对原位，等待承托。',
          supported: '承托盘已就位。',
          lifted: '散片已托起，等待装签。',
          packed: '散片已装入带签容器。',
          inBasket: '带签容器已入篮。',
          sent: '带签容器已交接。',
        }[w.recovery]
      break
    case 'basket':
      if (w.handover) return '回收篮已离底，交接手记已收录。'
      if (w.recovery === 'sent') return '回收篮已离底，等候交接手记。'
      if (w.recovery === 'inBasket') return '样管和文物已入篮。'
      break
  }
  return ''
}

export function DiveChecklist({
  work,
  log,
  current,
  open,
  setOpen,
  onPick,
  children,
}: {
  work: Work
  log: DiveLog
  current: (typeof tasks)[number]
  open: boolean
  setOpen: (open: boolean) => void
  onPick: (id: TaskId) => void
  children: ReactNode
}) {
  const listId = useId()
  const toggle = useRef<HTMLButtonElement>(null)
  const completed = tasks.filter((t) => taskComplete(t.id, work, log))
  const secondTube = work.compare || (work.tubes.length === 2 && !work.tubes[1].label)
  function close() {
    setOpen(false)
    toggle.current?.focus({ preventScroll: true })
  }
  return (
    <section
      className="nh-task-sheet"
      aria-label="调查任务清单"
      onKeyDown={(e) => {
        if (!open) return
        // Browsing the checklist with the keyboard should not steer the diver.
        e.stopPropagation()
        if (e.key === 'Escape') {
          e.preventDefault()
          close()
        }
      }}
    >
      <header className="nh-check-heading">
        <span><Icon name="book" size={18} />{work.handover ? '调查完成' : phases[current.id]}</span>
        <button
          type="button"
          ref={toggle}
          aria-expanded={open}
          aria-controls={listId}
          className="nh-check-toggle"
          onClick={() => setOpen(!open)}
        >
          任务清单{completed.includes(current) && !(current.id === 'samples' && secondTube) && !work.handover ? ' · 另选任务' : ''}
          <small>主项 {completed.filter((t) => t.id !== 'steel').length} / {tasks.length - 1}</small>
          <Icon name="down" size={15} />
        </button>
      </header>
      {children}
      <ul id={listId} hidden={!open} aria-label="本潜任务" className="nh-checklist">
        {tasks.map((t) => (
          <li key={t.id}>
            <button
              type="button"
              data-complete={completed.includes(t)}
              aria-current={current.id === t.id ? 'true' : undefined}
              onClick={() => {
                onPick(t.id)
                close()
              }}
            >
              <span className="nh-choice-name">{t.name}</span>
              <small>
                {t.id === 'samples' && secondTube
                  ? work.compare ? '对照样选做' : '对照样待签'
                  : completed.includes(t) ? '已完成' : t.id === 'steel' ? '选做' : '待完成'}
              </small>
              <span className="nh-choice-brief">{taskBriefs[t.id]}</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}
