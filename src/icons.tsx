import type { CSSProperties } from 'react'

const paths = {
  layers: 'm3 8 9-5 9 5-9 5-9-5Zm0 5 9 5 9-5M3 17l9 5 9-5',
  book: 'M3 5c3-1 6-1 9 1 3-2 6-2 9-1v14c-3-1-6-1-9 1-3-2-6-2-9-1V5Zm9 1v14',
  pin: 'M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1 1 14 0Zm-5 0a2 2 0 1 1-4 0 2 2 0 1 1 4 0Z',
  clock: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Zm-9-5v5l4 2',
  box: 'm3 7 9-5 9 5v10l-9 5-9-5V7Zm0 0 9 5 9-5m-9 5v10',
  trowel: 'm3 20 3-9 6-4 5 5-4 6-10 2Zm3-3 7-7m1-3 4-4 3 3-4 4',
  chevron: 'm9 5 7 7-7 7',
  down: 'm6 9 6 6 6-6',
  play: 'm8 4 12 8-12 8V4Z',
  pause: 'M8 5v14M16 5v14',
  arrow: 'M3 12h17m-6-6 6 6-6 6',
  file: 'M5 3h10l4 4v14H5V3Zm9 0v5h5M8 12h8m-8 4h6',
  close: 'm5 5 14 14M19 5 5 19',
  brush: 'm9 14 7-10a2 2 0 0 1 3 3L11 16m-1-4c-4-2-6 2-6 4 0 2-1 3-2 4 5 1 10 0 10-4 0-2-1-3-2-4Z',
  camera: 'M3 8h4l2-3h6l2 3h4v12H3V8Zm13 5a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z',
  check: 'm3 12 6 6L21 6',
  rotate: 'M3 5v6h6m-6 0a9 9 0 1 1 3 8',
  flip: 'M12 2v20M3 7v10l5-5-5-5Zm18 0v10l-5-5 5-5Z',
  compare: 'M4 5h6v14H4zM14 5h6v14h-6z',
  print: 'M6 8V3h12v5M5 17H3V9h18v8h-2M6 14h12v7H6z',
  info: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0Zm-9-1v6m0-10v.5',
  compass: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Zm-6-3-2 5-5 2 2-5 5-2Z',
  menu: 'M3 6h18M3 12h18M3 18h18',
  save: 'M4 3h13l3 3v15H4V3Zm3 0v6h9V3M7 21v-8h10v8',
  target: 'M3 8V3h5m8 0h5v5m0 8v5h-5m-8 0H3v-5m10-4a1 1 0 1 1-2 0 1 1 0 1 1 2 0Z',
} as const
export type IconName = keyof typeof paths
export function Icon({ name, size = 19, style }: { name: IconName; size?: number; style?: CSSProperties }) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      style={style}
    >
      <path d={paths[name]} />
    </svg>
  )
}
