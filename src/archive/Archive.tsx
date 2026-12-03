import { useState } from 'react'
import { hasMainLink, type Comparison, type Entry, type Run } from '../investigation'
import { Credit, Button, Modal, type GameProps } from '../ui'
import { Icon } from '../icons'
import { Replay } from './Replay'

function actionLabel(e: Entry) {
  const a = e.action
  if (a.type === 'pair') return '提交比对 ' + a.a + ' / ' + a.b
  if (a.type === 'close') return '签署调查案卷'
  const names = {
    brush: '清理探点',
    sweep: '清扫土面',
    photo: '拍摄现场',
    record: '添加层位记录',
    take: '取出标本',
  }
  return names[a.type] + ' · ' + a.id
}
const date = (t: number) =>
  new Date(t).toLocaleString('zh-CN', {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  })
interface Extra {
  runs: Run[]
  selectRun: (id: string) => Promise<void>
  newRun: () => Promise<void>
}
export function Archive({ data, result, run, act, go, runs, selectRun, newRun }: GameProps & Extra) {
  const [replay, setReplay] = useState<Comparison | null>(null),
    [photo, setPhoto] = useState(''),
    [form, setForm] = useState(false)
  const [history, setHistory] = useState(false),
    [fresh, setFresh] = useState(false),
    [busy, setBusy] = useState(false)
  const [choice, setChoice] = useState<'linked' | 'insufficient'>(() =>
      hasMainLink(data, result) ? 'linked' : 'insufficient',
    ),
    [note, setNote] = useState('')
  const items = data.specimens.filter(
    (s) => result.finds[s.id].taken || result.finds[s.id].record || result.finds[s.id].photo,
  )
  const taken = items.filter((s) => result.finds[s.id].taken).length
  const records = items.filter((s) => result.finds[s.id].record?.spot).length
  const linked = hasMainLink(data, result),
    signed = result.conclusion
  const timeline = run.entries.filter((e) => e.action.type !== 'brush' && e.action.type !== 'sweep')
  async function closeCase() {
    setBusy(true)
    try {
      await act({ type: 'close', conclusion: choice, note: note.trim() })
      setForm(false)
    } catch {
      /* Keep the editable conclusion on a save error. */
    } finally {
      setBusy(false)
    }
  }
  return (
    <main className="work-page wrap archive-page">
      <div className="workspace-heading">
        <div>
          <div className="eyebrow">FIELD ARCHIVE</div>
          <h1>调查案卷</h1>
          <p>把出土现场、拼合依据和你的解释放在同一份记录里。</p>
        </div>
        <div className="archive-actions">
          <Button kind="secondary" icon="book" onClick={() => setHistory(true)}>
            历次调查
          </Button>
          <Button kind="secondary" icon="print" onClick={() => window.print()}>
            打印 / PDF
          </Button>
        </div>
      </div>
      <article className="paper">
        <header className="paper-head">
          <div>
            <span className="paper-kicker">大辛庄遗址 / H690 灰坑</span>
            <h2>两层土，一件陶器？</h2>
            <p>单人田野调查记录 · {date(run.started)}</p>
          </div>
          <span className={'seal ' + (signed ? 'signed' : '')}>{signed ? '已结案' : '调查中'}</span>
        </header>
        <div className="paper-stats">
          <div>
            <b>{taken}</b>
            <span>已提取标本</span>
          </div>
          <div>
            <b>{records}</b>
            <span>现场定位</span>
          </div>
          <div>
            <b>{result.comparisons.filter((p) => p.verified).length}</b>
            <span>已核验拼合</span>
          </div>
        </div>
        <section>
          <h3>标本与出土记录</h3>
          {items.length ? (
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>标本编号</th>
                    <th>原档层位</th>
                    <th>模拟现场记录</th>
                    <th>现场照片</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((s) => {
                    const f = result.finds[s.id],
                      r = f.record
                    return (
                      <tr key={s.id}>
                        <td className="mono">{s.id}</td>
                        <td>H690 第 {s.archiveLayer} 层</td>
                        <td>
                          {r ? (
                            r.late ? (
                              <span className="late">补记 · 第 {r.layer} 层（坐标缺失）</span>
                            ) : (
                              '第 ' + r.layer + ' 层 · ' + r.spot?.grid
                            )
                          ) : (
                            '现场位置缺失'
                          )}
                          {r?.note && <small className="table-note">{r.note}</small>}
                        </td>
                        <td>
                          {f.photo ? (
                            <button className="link" onClick={() => setPhoto(f.photo!)}>
                              查看照片
                            </button>
                          ) : (
                            '未拍摄'
                          )}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="paper-empty">当前尚无田野记录。进入探方，刷出并登记第一片陶片。</p>
          )}
        </section>
        <section>
          <h3>拼合证据</h3>
          {result.comparisons.length ? (
            result.comparisons.map((p) => (
              <div className="pair-row" key={p.a + p.b}>
                <div>
                  <b className="mono">
                    {p.a} + {p.b}
                  </b>
                  <small>{p.verified ? '已核验拼合 · 专家表第 ' + p.row + ' 行' : '尚无核验记录'}</small>
                    {p.marks && <small>学生标记疑似断缘 · {Object.keys(p.marks).join('、')}</small>}
                </div>
                {p.verified && (
                  <button className="link" onClick={() => setReplay(p)}>
                    回放出土位置
                  </button>
                )}
              </div>
            ))
          ) : (
            <p className="paper-empty">尚未提交标本比对。</p>
          )}
        </section>
        <section>
          <h3>调查结论</h3>
          {signed ? (
            <>
              <p className="signed-text">
                {signed.conclusion === 'linked'
                  ? '本次记录支持同一件陶器的碎片出现在不同模拟土层。'
                  : '本次调查证据不足，保留结论。'}
              </p>
              {signed.note && <blockquote>{signed.note}</blockquote>}
              <p>跨层形成的过程仍需其他地层和遗物证据。</p>
            </>
          ) : (
            <>
              <p>
                {linked
                  ? '两件主线标本已核验拼合，且都有取出前的现场定位。'
                  : '可以继续收集证据，也可以如实记录现有证据的限度。'}
              </p>
              <div className="dialog-actions no-print">
                <Button
                  icon="file"
                  disabled={!taken}
                  onClick={() => {
                    setChoice(linked ? 'linked' : 'insufficient')
                    setForm(true)
                  }}
                >
                  填写结论并结案
                </Button>
                {!taken && (
                  <Button kind="secondary" onClick={() => go('field')}>
                    进入发掘现场
                  </Button>
                )}
              </div>
            </>
          )}
        </section>
        {timeline.length > 0 && (
          <details className="journal">
            <summary>查看操作时间线（{timeline.length} 条）</summary>
            <ol>
              {timeline.map((e) => (
                <li key={e.uid}>
                  <time>{date(e.time)}</time>
                  {actionLabel(e)}
                </li>
              ))}
            </ol>
          </details>
        )}
        <Credit data={data} />
      </article>
      <div className="below-paper">
        <span>
          <Icon name="save" size={16} />
          本机自动存档
        </span>
        <button className="link" onClick={() => setFresh(true)}>
          新开一次调查
        </button>
      </div>
      {form && (
        <Modal title="签署调查结论" onClose={() => setForm(false)}>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              void closeCase()
            }}
          >
            <fieldset>
              <legend>你的判断</legend>
              <label className="radio">
                <input
                  type="radio"
                  name="conclusion"
                  disabled={!linked}
                  checked={choice === 'linked'}
                  onChange={() => setChoice('linked')}
                />
                现场记录支持同器碎片跨层出土
              </label>
              <label className="radio">
                <input
                  type="radio"
                  name="conclusion"
                  checked={choice === 'insufficient'}
                  onChange={() => setChoice('insufficient')}
                />
                本次调查证据不足
              </label>
            </fieldset>
            <label>
              结论说明 <small>选填</small>
              <textarea
                value={note}
                maxLength={800}
                onChange={(e) => setNote(e.target.value)}
                placeholder="引用标本编号，写下观察以及尚需验证的假说。"
              />
            </label>
            <p>签署后此份案卷归档，仍可回放、打印或开启另一份调查。</p>
            <Button type="submit" icon="check" disabled={busy}>
              签署并归档
            </Button>
          </form>
        </Modal>
      )}
      {fresh && (
        <Modal title="开启新的调查？" onClose={() => setFresh(false)}>
          <p>本次调查将保留在“历次调查”中。新探方从首次刷土开始。</p>
          <Button onClick={() => void newRun()}>保留本案并重新入场</Button>
        </Modal>
      )}
      {history && (
        <Modal title="历次调查" onClose={() => setHistory(false)}>
          <div className="run-list">
            {runs.map((r, i) => (
              <button
                key={r.id}
                onClick={async () => {
                  await selectRun(r.id)
                  setHistory(false)
                }}
              >
                <b>田野调查 {String(runs.length - i).padStart(2, '0')}</b>
                <span>
                  {date(r.started)} · {r.entries.some((e) => e.action.type === 'close') ? '已结案' : '进行中'}
                  {r.id === run.id ? ' · 当前' : ''}
                </span>
              </button>
            ))}
          </div>
        </Modal>
      )}
      {photo && (
        <Modal title="现场照片" onClose={() => setPhoto('')}>
          <img className="capture" src={photo} alt="调查时保存的现场照片" />
        </Modal>
      )}
      {replay && <Replay pair={replay} result={result} data={data} onClose={() => setReplay(null)} />}
    </main>
  )
}
