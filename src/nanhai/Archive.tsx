import { DivePlan } from './DivePlan'
import { SectionReview } from './SectionReview'
import { ViewRecord } from './FieldTools'
import { degrees, water, type SiteId } from './dive'
import { loose, readingFor, type Work } from './fieldwork'
import { sourceFor } from './catalog'
import type { Survey } from './journal'
import { bearingOf, lineLength, onLine } from './baseline'

function Section({ w }: { w: Work }) {
  return (
    <svg className="nh-section-record" viewBox="0 0 300 105" role="img" aria-label="实描的层界和泥样取样点">
      <rect x="12" y="12" width="276" height="77" fill="#d4c7a6" />
      {[0, 5, 10, 15, 20].map((n) => (
        <g key={n}>
          <path
            d={'M12 ' + (12 + (n * 77) / 21.7) + 'h276'}
            stroke="#a89e82"
            strokeDasharray="2 5"
            strokeWidth=".65"
          />
          <text x="14" y={20 + (n * 77) / 21.7} fontSize="7" fill="#514b38">
            {n} cm
          </text>
        </g>
      ))}
      {w.trace.map((l, i) => (
        <polyline
          key={i}
          points={l.points.map((q) => 12 + 276 * q.u + ',' + (12 + 77 * q.v)).join(' ')}
          fill="none"
          stroke="#455d49"
          strokeWidth="2"
          strokeDasharray={l.uncertain ? '5 4' : undefined}
        />
      ))}
      {w.tubes.map((t, i) => (
        <g key={i}>
          <circle cx={12 + 276 * t.point.u} cy={12 + 77 * t.point.v} r="3.5" fill="#8e4f32" />
          {t.mark && (
            <circle cx={12 + 276 * t.mark.u} cy={12 + 77 * t.mark.v} r="6.5" fill="none" stroke="#8e4f32" />
          )}
        </g>
      ))}
      <text x="12" y="102" fontSize="8" fill="#465849">
        深度以保留泥壁顶面为零
      </text>
    </svg>
  )
}
const recoveryText: Record<Work['recovery'], string> = {
  bed: '散片仍在泥面',
  supported: '承托盘已就位',
  lifted: '散片已连盘托起',
  packed: '已装入带签容器',
  inBasket: '容器已入回收篮',
  sent: '水下交接已完成',
}
export function Archive({ state }: { state: Survey }) {
  const w = state.work,
    old = state.dive,
    early = Object.entries(old.sheets),
    line = w.baseline,
    loosePoint = onLine(line, loose)
  return (
    <main className="wrap nh-main nh-archive-page">
      <header className="nh-heading">
        <div>
          <p className="nh-overline">南海Ⅰ号 · 水下记录</p>
          <h1>潜水案卷</h1>
        </div>
        <div className="nh-actions">
          <a className="nh-primary" href="#dive">
            回到海床
          </a>
          <button className="nh-small" onClick={() => window.print()}>
            打印案卷
          </button>
        </div>
      </header>
      {w.handover && <SectionReview />}
      <div className="nh-log-grid">
        <section className="nh-log-sheet">
          <h2>原位测绘</h2>
          <DivePlan log={old} work={w} />
          {line && (
            <p>
              <b>调查基线</b>　
              {line.b
                ? (line.inherited ? '早期调查沿用的基线' : '本潜手动布设') +
                  '，长 ' +
                  lineLength.toFixed(2) +
                  ' m，方位 ' +
                  degrees(bearingOf(line.a, line.b)) +
                  '°。'
                : '零端已固定，四米端待放。'}
              {line.refitted && '本潜已沿原测点重新布线。'}
            </p>
          )}
          {water.sites.map((s) => {
            const r = readingFor(w, old, s.id as SiteId)
            return (
              <p key={s.id}>
                <b>{s.id === 'rim' ? '瓷沿断口' : '断木'}</b>　
                {r
                  ? '零点起 ' + r.chainage.toFixed(1) + ' m · ' + r.side + '侧 ' + r.offset.toFixed(1) + ' m'
                  : '等候现场量测'}
              </p>
            )
          })}
          {w.pin && (
            <p>
              <b>左舷钢钎</b>
              　已标注钢钎与船板的接触点。钢钎留在原位。研究者于后来船板暴露时记录了打捞前的作业钢钎，现场姿态据此教学复原。{' '}
              <a href={sourceFor('formation').url} target="_blank" rel="noreferrer">
                发掘记录 · 第 8 页 ↗
              </a>
            </p>
          )}
          {w.loose && (
            <p>
              <b>散落瓷片</b>　
              {line?.b
                ? '零点起 ' +
                  loosePoint.along.toFixed(2) +
                  ' m · ' +
                  (loosePoint.across < 0 ? '西' : '东') +
                  '侧 ' +
                  Math.abs(loosePoint.across).toFixed(2) +
                  ' m。'
                : '已在方格旁标记，基线待布设。'}
              此标点保留提取前的位置。
            </p>
          )}
          <h3>复测原始读数</h3>
          {w.repeats.length ? (
            w.repeats.map((r, i) => (
              <p key={i}>
                第 {i + 1} 次 · {r.end === 'rim' ? '近黄尺断端' : '远侧断端'} · 末端起 {r.b.toFixed(1)}{' '}
                m，换算 {r.a.toFixed(1)} m，垂距 {r.offset.toFixed(1)} m，差 {r.delta.toFixed(2)} m。
              </p>
            ))
          ) : (
            <p>尚未复测。</p>
          )}
        </section>
        <section className="nh-log-sheet">
          <h2>试掘前后</h2>
          <div className="nh-record-pair">
            {(['before', 'after'] as const).map((m, i) => (
              <figure key={m}>
                <figcaption>{i ? '清理后 · 取样前' : '清理前 · 原状'}</figcaption>
                {w.records[m] ? (
                  <>
                    <ViewRecord item={w.records[m]} />
                    <small>
                      {w.records[m].method === 'photo' ? '现场照片' : '手绘草图'} · 朝向{' '}
                      {degrees(w.records[m].pose.yaw)}°
                    </small>
                  </>
                ) : (
                  <p>等候原位记录</p>
                )}
              </figure>
            ))}
          </div>
          <h3>清泥范围与层界</h3>
          <div
            className="nh-clear-grid"
            role="img"
            aria-label={'已清理 ' + w.cells.length + ' 格，北侧原状对照保留'}
          >
            {Array.from({ length: 40 }, (_, i) => (
              <i key={i} className={w.cells.includes(i) ? ' cleared' : i >= 32 ? ' retained' : ''} />
            ))}
          </div>
          <small>浅色为已清理范围，末行是留下的对照泥壁。</small>
          {w.trace.length > 0 && <Section w={w} />}
          <p>
            {w.evidence || '层界依据待记录。'}
            {w.trace.some((l) => l.uncertain) && ' 虚线部分待查。'}
          </p>
        </section>
        <section className="nh-log-sheet">
          <h2>样管与文物交接</h2>
          {!w.tubes.length && <p>等待取样。</p>}
          {w.tubes.map((t, i) => (
            <p key={i}>
              <b>{t.label ?? '待封签的泥样'}</b>　泥壁左端起 {(t.point.u * 60).toFixed(1)} cm，相对深度{' '}
              {t.depth.toFixed(1)} cm。{t.mark ? '管签与剖面标点已对应。' : '取样孔待标。'}
            </p>
          ))}
          <p>
            <b>散片容器</b>　{recoveryText[w.recovery]}。{w.checked && '已与清理前的原位记录核对。'}
          </p>
          <h3>交接手记</h3>
          {w.handover ? (
            <>
              <p>
                <b>能确认</b>　{w.handover.known}
              </p>
              <p>
                <b>待查</b>　{w.handover.open}
              </p>
            </>
          ) : (
            <p>本潜仍可继续。</p>
          )}
        </section>
        <section className="nh-log-sheet">
          <h2>调查依据</h2>
          <p>
            馆方记载了前期原址试掘时的瓷器提取和沉船海域淤泥取样。方格、断口位置、上下泥层和单件托取合成一次教学潜水。2007
            年的整体打捞以沉箱托起了船体、船货和周围泥沙。
          </p>
          <div className="nh-source-list">
            {['survey', 'sampling', 'recovery', 'water'].map((id) => {
              const s = sourceFor(id)
              return (
                <a key={id} href={s.url} target="_blank" rel="noreferrer">
                  {s.title} ↗
                </a>
              )
            })}
          </div>
        </section>
        {early.length > 0 && (
          <section className="nh-log-sheet">
            <h2>早期调查</h2>
            {early.map(([s, entry]) => (
              <figure key={s}>
                <figcaption>
                  {s === 'timber' ? '断木' : '瓷沿'} · 早期
                  {entry.method === 'photo' ? '照片' : '原位草图'}
                </figcaption>
                {entry.image && <img className="nh-record-img" src={entry.image} alt="早期水下现场照片" />}
                <p>
                  朝向 {entry.bearing}° · 水深 {entry.depth} m
                </p>
              </figure>
            ))}
          </section>
        )}
      </div>
    </main>
  )
}
