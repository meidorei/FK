import { Icon, type IconName } from './icons'
import { Button, type GameProps, type Page } from './ui'
import { PotteryViewer } from './model/PotteryViewer'

const stats: { icon: IconName; name: string; value: string }[] = [
  { icon: 'pin', name: '遗址位置', value: '山东 · 济南大辛庄' },
  { icon: 'layers', name: '考古单位', value: 'H690 灰坑' },
  { icon: 'box', name: '案内标本', value: '15 件陶片' },
  { icon: 'clock', name: '调查时长', value: '约 10 分钟' },
]
const stops: { to: Page; name: string; sub: string; icon: IconName }[] = [
  { to: 'field', name: '发掘现场', sub: '逐层刷土，记录陶片露出的那一刻。', icon: 'trowel' },
  { to: 'lab', name: '拼合实验台', sub: '翻看原始照片，比对断缘与表面纹理。', icon: 'compare' },
  { to: 'archive', name: '调查案卷', sub: '回看出土位置，把判断写进田野记录。', icon: 'file' },
]
export function Home({
  run,
  go,
  details,
  closed,
}: {
  run: GameProps['run']
  go: GameProps['go']
  details: () => void
  closed: boolean
}) {
  return (
    <main className="home">
      <section className="cover" aria-labelledby="case-title">
        <div className="cover-art" role="img" aria-label="侧光照亮一片赭色绳纹陶片的纹理与断缘，教学重建" />
        <div className="cover-shade" />
        <div className="wrap cover-inner">
          <div className="cover-copy">
            <div className="case-kicker">
              <span />
              首案调查 <i /> CASE 001
            </div>
            <h1 id="case-title">
              两层土，
              <br />
              一件陶器<span>？</span>
            </h1>
            <p>
              同一座灰坑，两处出土点。亲手发掘陶片，
              <br className="desktop-break" />
              沿着断缘与纹理，寻找它们之间的联系。
            </p>
            <div className="hero-actions">
              <Button icon={closed ? 'file' : 'trowel'} onClick={() => go(closed ? 'archive' : 'field')}>
                {closed ? '查看已结案卷' : run.entries.length ? '继续调查' : '进入发掘现场'}
              </Button>
              <button className="brief-link" onClick={details}>
                <Icon name="book" size={17} />
                阅读案情
              </button>
            </div>
          </div>
          <PotteryViewer />
          <div className="specimen-caption">
            <span className="leader" />
            <span>
              绳纹陶片 <small>教学重建</small>
            </span>
          </div>
        </div>
      </section>
      <section className="stats" aria-label="案件资料">
        <div className="wrap stat-grid">
          {stats.map((s) => (
            <div className="stat" key={s.name}>
              <Icon name={s.icon} size={24} />
              <div>
                <small>{s.name}</small>
                <b>{s.value}</b>
              </div>
            </div>
          ))}
        </div>
      </section>
      <section className="wrap workflow">
        <div className="section-heading">
          <div>
            <span className="eyebrow">FIELDWORK</span>
            <h2>调查流程</h2>
          </div>
          <span className="section-side">从探方到案卷</span>
        </div>
        <div className="stage-grid">
          {stops.map((s, i) => (
            <button key={s.to} className="stage-card" onClick={() => go(s.to)}>
              <div aria-hidden="true" className={'stage-photo stage-' + i} />
              <div className="stage-copy">
                <div className="stage-title">
                  <Icon name={s.icon} size={19} />
                  <h3>{s.name}</h3>
                  <Icon name="chevron" size={16} />
                </div>
                <p>{s.sub}</p>
              </div>
            </button>
          ))}
        </div>
      </section>
    </main>
  )
}
