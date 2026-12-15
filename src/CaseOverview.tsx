import { useState, type ReactNode } from 'react'
import { useCaseLabel, type CaseId } from './caseCatalog'
import { Icon, type IconName } from './icons'

type OverviewProps = {
  id: CaseId
  title: string
  context: string
  introduction: ReactNode
  gallery: ReactNode
  facts: readonly (readonly [string, string])[]
  icon: IconName
  href: string
  actionText?: string
  children: ReactNode
}

export function CaseOverview({
  id, title, context, introduction, gallery, facts, icon, href, actionText, children,
}: OverviewProps) {
  const label = useCaseLabel(id)
  return (
    <main className="wrap case-overview" data-case={id}>
      <section className="overview-cover" aria-labelledby="overview-title">
        <div className="overview-copy">
          <span className="overview-kicker">{label} / {context}</span>
          <h1 id="overview-title">{title}</h1>
          {introduction}
          <div className="overview-actions">
            <a className="btn primary" href={href}>
              <Icon name={icon} />
              {actionText ?? '进入' + label}
            </a>
            <a href="#archive" className="overview-link">
              查看案卷 <Icon name="chevron" size={15} />
            </a>
          </div>
        </div>
        {gallery}
      </section>
      <div className="overview-facts">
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
