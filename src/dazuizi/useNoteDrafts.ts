import { useEffect, useRef, useState } from 'react'
import type { Hypothesis } from './digRecord'
import { byId, evidenceFor } from './landscape'
import { notebook } from './record'

type Drafts = Partial<Record<string, Hypothesis>>
const draftKey = 'tanfang-dazuizi-hypothesis-drafts'

function readDrafts(): Drafts {
  const drafts: Drafts = {}
  try {
    const entries = JSON.parse(notebook.session.getItem(draftKey) ?? '{}')
    for (const [scope, entry] of Object.entries<Hypothesis>(entries)) {
      if (scope !== 'site' && !byId.has(scope)) continue
      if (typeof entry?.text !== 'string' || !Array.isArray(entry.citations)) continue
      drafts[scope] = {
        text: entry.text.slice(0, 600),
        citations: entry.citations.filter((id) => typeof id === 'string' && evidenceFor(id)),
      }
    }
  } catch {
    // 不允许使用会话存储时，现场手记与案卷仍共用本页草稿。
  }
  return drafts
}

export function useNoteDrafts() {
  const [drafts, setDrafts] = useState(readDrafts)
  const [pageOnly, setPageOnly] = useState(notebook.isTemporary)
  const initial = useRef(drafts)
  useEffect(() => {
    if (drafts === initial.current) return
    try {
      if (Object.keys(drafts).length) notebook.session.setItem(draftKey, JSON.stringify(drafts))
      else notebook.session.removeItem(draftKey)
      setPageOnly(notebook.isTemporary())
    } catch {
      setPageOnly(true)
    }
  }, [drafts])
  function edit(scope: string, value: Hypothesis) {
    setDrafts((current) => ({ ...current, [scope]: value }))
  }
  function saved(scope: string, submitted?: Hypothesis) {
    setDrafts((current) => {
      // 事务提交期间仍可换范围、继续输入，不能清掉之后的新编辑。
      if (!submitted || current[scope] !== submitted) return current
      const next = { ...current }
      delete next[scope]
      return next
    })
  }
  return { drafts, edit, saved, pageOnly }
}
