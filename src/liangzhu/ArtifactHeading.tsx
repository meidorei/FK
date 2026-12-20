import type { ReactNode } from 'react'
import { caseCards, useCaseLabel, type ArtifactId } from '../caseCatalog'
import { Icon } from '../icons'

type Props = {
  id: ArtifactId
  title: string
  records?: number
  children?: ReactNode
}

export function ArtifactHeading({ id, title, records, children }: Props) {
  const label = useCaseLabel(id)
  return (
    <header className="work-heading lz-heading">
      <div>
        <span className="work-context">{label}　/　{caseCards[id].headline}</span>
        <h1>{title}</h1>
      </div>
      <div className="work-links no-print">
        {children}
        {records !== undefined && <a href="#archive"><Icon name="book" size={17} />我的案卷 · {records}</a>}
      </div>
    </header>
  )
}
