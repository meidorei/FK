import { useMemo, useState } from 'react'
import { craftSteps } from './craft'
import { loadCraft, saveCraft, resetCraft } from './store'

function shuffle<T>(arr: T[]): T[] {
  const a = arr.slice()
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

export default function CraftGame({ onViewProduct }: { onViewProduct?: () => void }) {
  const [state, setState] = useState(() => loadCraft())
  const [msg, setMsg] = useState<{ kind: 'ok' | 'bad'; text: string } | null>(null)

  const step = craftSteps[Math.min(state.stepIndex, craftSteps.length - 1)]
  // 每道工序的选项顺序随机（按 step.id 稳定，进入下一步会重新打乱）
  const options = useMemo(() => shuffle(step.options), [step.id]) // eslint-disable-line react-hooks/exhaustive-deps

  function choose(id: string) {
    const opt = step.options.find((o) => o.id === id)
    if (!opt) return
    if (!opt.correct) {
      setMsg({ kind: 'bad', text: opt.wrong ?? '这一步不对，再想想。' })
      return
    }
    const done = state.done.slice()
    done[state.stepIndex] = true
    const allDone = done.every(Boolean)
    const nextIndex = allDone ? state.stepIndex : Math.min(state.stepIndex + 1, craftSteps.length - 1)
    setState({ stepIndex: nextIndex, done, completed: allDone })
    saveCraft(nextIndex, done)
    setMsg({ kind: 'ok', text: step.success })
  }

  function restart() {
    resetCraft()
    const s = loadCraft()
    setState(s)
    setMsg(null)
  }

  return (
    <section className="lz-craft" aria-label="磨制玉璧玩法" data-testid="craft-game">
      <div className="lz-craft-head">
        <div>
          <span className="lz-kicker">玩法 A</span>
          <h2>磨制玉璧</h2>
          <p className="lz-sub">每道工序选一种做法，选错后可以按提示重试。</p>
        </div>
        {state.completed && (
          <button className="lz-outline" onClick={restart}>
            重新磨一件
          </button>
        )}
      </div>

      <ol className="lz-craft-steps">
        {craftSteps.map((s, i) => (
          <li
            key={s.id}
            aria-current={i === state.stepIndex && !state.completed ? 'step' : undefined}
            className={
              'lz-craft-step' + (i === state.stepIndex && !state.completed ? ' active' : '') + (state.done[i] ? ' done' : '')
            }
          >
            <b>{state.done[i] ? '✓' : s.id}</b>
            {s.name}
          </li>
        ))}
      </ol>

      {state.completed ? (
        <div className="lz-craft-done" data-testid="craft-done">
          <h3>器成 · 玉璧磨成</h3>
          <p>四道工序已完成。拖动玉璧，对照观察它的好肉、中孔与厚缘。</p>
          {onViewProduct && (
            <button className="lz-primary" onClick={onViewProduct}>
              去看成品玉璧
            </button>
          )}
        </div>
      ) : (
        <div className="lz-craft-card">
          <h3>
            第 {step.id} 步 · {step.name}
          </h3>
          <p className="lz-craft-prompt">{step.prompt}</p>
          <div className="lz-opts">
            {options.map((o) => (
              <button key={o.id} className="lz-opt" onClick={() => choose(o.id)}>
                {o.label}
              </button>
            ))}
          </div>
          {msg && (
            <p className={'lz-craft-msg ' + msg.kind} role="status">
              {msg.text}
            </p>
          )}
        </div>
      )}
    </section>
  )
}