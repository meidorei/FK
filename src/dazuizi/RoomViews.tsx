export function RoomViews({
  active,
  onPlan,
}: {
  active: 'field' | 'plan' | 'structure'
  onPlan?: () => void
}) {
  return (
    <nav className="room-views" aria-label="F3 房址视图">
      {(
        [
          ['field', '原位清理', '#settlement/F3'],
          ['plan', '发掘图点位', '#settlement/F3/plan'],
          ['structure', '观察建筑复原', '#settlement/F3/structure'],
        ] as const
      ).map(([view, label, url]) => (
        <a
          key={view}
          aria-current={active === view ? 'page' : undefined}
          href={url}
          onClick={view === 'plan' ? onPlan : undefined}
        >
          {label}
        </a>
      ))}
    </nav>
  )
}
