import { useState, type ReactNode } from 'react'
import { caseCards, useCaseLabel, type ArtifactId, type CaseId } from './caseCatalog'
import { Icon, type IconName } from './icons'

type OverviewProps = {
  context: string
  introduction: ReactNode
  facts: readonly (readonly [string, string])[]
  children: ReactNode
} & (
  | { variant: 'artifact'; id: ArtifactId; actionText: string; icon?: IconName }
  | { variant?: 'plate'; id: CaseId; title: string; gallery: ReactNode; icon: IconName; href: string; actionText?: string }
)

function ArtifactPlate({ id }: { id: ArtifactId }) {
  const [failed, setFailed] = useState(false)
  const { cover, alt, caption } = caseCards[id]
  return (
    <figure className="lz-plate">
      <div className="lz-hero-art">
        {failed ? <span>图片暂不可用</span> : <img src={cover} alt={alt} onError={() => setFailed(true)} />}
      </div>
      <figcaption>{caption}</figcaption>
    </figure>
  )
}

export function CaseOverview(props: OverviewProps) {
  const { id, context, introduction, facts, actionText, children } = props
  const label = useCaseLabel(id)
  const artifact = props.variant === 'artifact'
  return (
    <main className="wrap case-overview" data-case={id}>
      <section className={artifact ? 'overview-cover lz-hero' : 'overview-cover'} aria-labelledby="overview-title">
        <div className="overview-copy">
          <span className={artifact ? 'overview-kicker lz-kicker' : 'overview-kicker'}>{label} / {context}</span>
          <h1 id="overview-title">{artifact ? caseCards[id].headline : props.title}</h1>
          {introduction}
          <div className="overview-actions">
            <a className="btn primary" href={artifact ? '#lab' : props.href}>
              <Icon name={props.icon ?? 'brush'} />
              {actionText ?? '进入' + label}
            </a>
            {artifact && <a href="#knowledge" className="overview-link">文物知识</a>}
            <a href="#archive" className="overview-link">
              查看案卷 <Icon name="chevron" size={15} />
            </a>
          </div>
        </div>
        {artifact ? <ArtifactPlate id={props.id} /> : props.gallery}
      </section>
      <div className={artifact ? 'overview-facts lz-facts' : 'overview-facts'}>
        {facts.map(([key, value]) => (
          <div key={key}>
            <small>{key}</small>
            <b>{value}</b>
          </div>
        ))}
      </div>
      {children}
    </main>
  )
}

type PlateProps = {
  heading: string
  src: string
  alt: string
  note: string
  credit: string
  source: { url: string; title: string }
}

export function OverviewPlate({ heading, src, alt, note, credit, source }: PlateProps) {
  const [failed, setFailed] = useState(false)
  return (
    <div className="overview-plate">
      <h2>{heading}</h2>
      <figure>
        <div className="overview-image">
          {failed ? <span>图片暂不可用</span> : <img src={src} alt={alt} onError={() => setFailed(true)} />}
        </div>
        <figcaption>
          <p>{note}</p>
          <small>{credit}</small>
        </figcaption>
      </figure>
      <a className="overview-link" href={source.url} target="_blank" rel="noreferrer">
        {source.title} ↗
      </a>
    </div>
  )
}
