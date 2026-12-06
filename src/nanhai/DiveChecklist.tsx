import { useId, useRef, useState } from 'react'
import { Icon } from '../icons'
import { degrees, type DiveLog } from './dive'
import { bearingOf, lineLength } from './baseline'
import { readingFor, tasks, taskStep, type TaskId, type Work } from './fieldwork'

const choiceKey = 'tanfang-nanhai-slate-choice'
type Selection = { task: TaskId | null; resume: TaskId | null }
export function readChoice(): Selection {
  try {
    const saved = JSON.parse(sessionStorage.getItem(choiceKey) ?? '{}')
    const task = tasks.find((t) => t.id === saved?.task)?.id ?? null
    const resume = task ? tasks.find((t) => t.id === saved?.resume)?.id ?? null : null
    return { task, resume }
  } catch {
    return { task: null, resume: null }
  }
}
export function saveChoice(selection: Selection) {
  try {
    sessionStorage.setItem(choiceKey, JSON.stringify(selection))
  } catch {
    /* The slate also works in memory. */
  }
}

// The location is a landmark the diver can see. The brief describes what the diver will actually do there.
export const taskNotes: Record<TaskId, { spot: string; brief: string; result: string }> = {
  base: {
    spot: '导向绳脚至北侧净空带',
    brief: '在绳脚旁选零点，游向北侧放尺，把四米端固定在净空泥面。',
    result: '两端的位置和尺身朝向将记入测绘图。',
  },
  wood: {
    spot: '绳脚以北 · 黄尺东侧的断木',
    brief: '一端搭住断口，另一端沿黄尺移动，找到尺带最短的位置。',
    result: '登记沿尺里程、断木在哪一侧，以及断口到黄尺的垂距。',
  },
  steel: {
    spot: '断木外侧 · 左舷船板',
    brief: '游近斜插在木板里的钢钎，点杆身或入木处，用侧光看清接触点。',
    result: '在测绘图上标出钢钎接触船板的位置。此项选做。',
  },
  finds: {
    spot: '净空带西侧 · 弧形瓷沿旁',
    brief: '给半埋瓷沿的断口搭尺，再指出附近已经松脱的小片。两处都要登记。',
    result: '测绘图分别记录留在泥里的瓷沿和准备托取的散片。',
  },
  original: {
    spot: '瓷沿与散片旁的原状泥面',
    brief: '选点摆方格框和黑白比例尺，把泥面、瓷沿和散片一起拍下或画出。',
    result: '收录一份清理前的带尺照片或方格草图。',
  },
  section: {
    spot: '方格内 · 北边保留的泥壁',
    brief: '从边缘轻拨浮泥，露出连续交界就停手。侧照泥壁、描层界，再复拍或补画。',
    result: '留下清理范围、层界依据和取样之前的剖面记录。',
  },
  samples: {
    spot: '泥壁正面 · 从比例尺一侧靠近',
    brief: '在所选泥层内部取一管泥，给管签写明出处，再在图上点回采样孔。',
    result: '管签、层位与取样深度逐一对应。一管即可交接。',
  },
  measure: {
    spot: '黄尺四米端与瓷沿断口之间',
    brief: '换到黄尺末端起算，重新选断口搭尺，把换算结果与初测对照。',
    result: '每次复测的断端、读数和偏差都会留在案卷。',
  },
  recover: {
    spot: '方格旁 · 已登记的散落瓷片',
    brief: '对照原状影像核实散片，把承托盘送到片下，平托装入带签容器。',
    result: '容器签与散片原位对应，手板记录它已经托起还是已经封装。',
  },
  basket: {
    spot: '导向绳脚 · 回收篮旁',
    brief: '带容器和已标识的样管回到篮旁，示意收篮，再记下已确认与待查的事。',
    result: '留下样品、文物的水下交接记录和两条交接手记。',
  },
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
      if (w.handover) return '交接手记已收录。你确认了「' + w.handover.known + '」'
      if (w.recovery === 'sent') return '回收篮已离底，等候交接手记。'
      if (w.recovery === 'inBasket') return '样管和文物已入篮。'
      break
  }
  return taskNotes[id].result
}

export function DiveChecklist({
  work,
  log,
  current,
  onPick,
}: {
  work: Work
  log: DiveLog
  current: (typeof tasks)[number]
  onPick: (id: TaskId) => void
}) {
  const [open, setOpen] = useState(false)
  const listId = useId()
  const toggle = useRef<HTMLButtonElement>(null)
  const completed = tasks.filter((t) => !taskStep(t.id, work, log))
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
        <div>
          <small>潜水手板</small>
          <h2>{current.name}</h2>
        </div>
        <button
          type="button"
          ref={toggle}
          aria-expanded={open}
          aria-controls={listId}
          className="nh-check-toggle"
          onClick={() => setOpen(!open)}
        >
          任务清单{completed.includes(current) && !work.handover ? ' · 另选任务' : ''} <Icon name="down" size={15} />
          <small>主项 {completed.filter((t) => t.id !== 'steel').length} / {tasks.length - 1}</small>
        </button>
      </header>
      {open && <p className="nh-task-scroll-hint">滚动查看全部 {tasks.length} 项任务</p>}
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
              <small>{completed.includes(t) ? '已完成' : t.id === 'steel' ? '选记' : '待完成'}</small>
              <span className="nh-choice-brief">{taskNotes[t.id].brief}</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}
