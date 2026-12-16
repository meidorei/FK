import { useState, type ComponentType } from 'react'

type Notebook = { isTemporary(): boolean; startTemporary(): void }
export type Session = { temporary: boolean; startTemporary(): void }

// 切入试玩时重新打开案例，卸载原来的同步监听，重新读取隔离后的草稿和视角。
export function withNotebook(book: Notebook, Case: ComponentType<Session>) {
  return function NotebookSession() {
    const [temporary, setTemporary] = useState(book.isTemporary)
    function startTemporary() {
      book.startTemporary()
      setTemporary(true)
    }
    return <Case key={String(temporary)} temporary={temporary} startTemporary={startTemporary} />
  }
}

export function NotebookStatus({ session, error, ready }: { session: Session; error: string; ready: boolean }) {
  if (session.temporary && !error) {
    return <div className="trial-notice" role="note">临时试玩 · 进度仅在当前页面保留，刷新或离开本案后会丢失。</div>
  }
  if (!error) return null
  if (ready) {
    return (
      <div className="error-bar" role="alert">
        {error} <button onClick={() => location.reload()}>重新读取</button>
      </div>
    )
  }
  return (
    <main className="wrap notebook-unavailable">
      <h1><span role="alert">无法打开本机案卷</span></h1>
      <p>请在浏览器的站点设置中允许本站存储数据，检查设备可用空间，再重新读取。无需清空已有记录。</p>
      <p>也可以从空白案卷临时试玩。试玩不会覆盖原档，刷新或离开本案后会丢失试玩进度。</p>
      <div>
        <button className="btn primary" onClick={() => location.reload()}>重新读取</button>
        <button className="btn secondary" onClick={session.startTemporary}>临时试玩</button>
      </div>
    </main>
  )
}
